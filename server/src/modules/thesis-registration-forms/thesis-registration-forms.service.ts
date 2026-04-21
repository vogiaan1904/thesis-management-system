import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Express } from 'express';
import Docxtemplater from 'docxtemplater';
import * as fs from 'fs';
import PizZip from 'pizzip';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { StorageService } from '../../infra/storage/storage.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type {
  SignatureUploadedEvent,
  AllSignaturesCompleteEvent,
  SignatureDeletedEvent,
} from '../notifications/notification-events';

// CommonJS import for docxtemplater-image-module-free
// eslint-disable-next-line @typescript-eslint/no-require-imports, no-undef
const ImageModule = require('docxtemplater-image-module-free');

interface ThesisDocxData {
  studentUserId: string;
  studentName: string;
  studentPersonalEmail?: string | null;
  studentPhone?: string | null;
  studentId: string;
  student?: {
    email?: string;
    major?: string | null;
    program?: string | null;
  } | null;
  thesisTitle: string;
  goals: string;
  agreedRequirements?: string | null;
  notes?: string | null;
  instructor?: { fullName?: string; email?: string } | null;
  period?: { code?: string; name?: string; academicYear?: string } | null;
}

@Injectable()
export class ThesisTopicRegistrationFormsService {
  private readonly templatePath =
    'templates/documents/thesis-topic-registration.docx';
  private templateBuffer: Buffer; // Cached template in memory

  constructor(
    private prisma: PrismaService,
    private storageService: StorageService,
    private eventEmitter: EventEmitter2,
  ) {
    // Load template into memory on startup (saves 5ms per request)
    this.loadTemplate();
  }

  /**
   * Load template into memory
   */
  private loadTemplate() {
    try {
      this.templateBuffer = fs.readFileSync(this.templatePath);
    } catch (error) {
      console.error('Failed to load DOCX template:', error);
    }
  }

  /**
   * Upload student signature (PNG from canvas)
   */
  async uploadStudentSignature(
    thesisId: string,
    file: Express.Multer.File,
    userId: string,
  ): Promise<any> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { thesisTopicRegistrationForm: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.studentId !== userId) {
      throw new ForbiddenException('Not authorized to sign this form');
    }

    // Validate file type
    if (!file.mimetype.startsWith('image/png')) {
      throw new BadRequestException('Only PNG images are allowed');
    }

    // Upload signature to MinIO
    const objectName = `${thesisId}/signatures/student-signature.png`;
    await this.storageService.uploadFile(
      this.storageService.BUCKETS.THESIS_REGISTRATION_FORMS,
      objectName,
      file.buffer,
      {
        'Content-Type': 'image/png',
        'signature-type': 'student',
        'student-id': userId,
      },
    );

    // Update or create ThesisTopicRegistrationForm record
    const form = await this.prisma.thesisTopicRegistrationForm.upsert({
      where: { thesisId },
      create: {
        thesisId,
        studentSignaturePath: objectName,
        studentSignedAt: new Date(),
      },
      update: {
        studentSignaturePath: objectName,
        studentSignedAt: new Date(),
      },
    });

    // Check if all required signatures are complete
    const allSigned = await this.updateAllSignedStatus(thesisId);

    // Emit signature notification
    this.eventEmitter.emit(NOTIFICATION_EVENTS.SIGNATURE_UPLOADED, {
      thesisId,
      thesisTitle: thesis.thesisTitle,
      signerId: userId,
      signerRole: 'student',
      signerName: thesis.studentName,
      studentId: thesis.studentId,
      instructorId: thesis.instructorId,
      allSigned,
    } as SignatureUploadedEvent);

    return form;
  }

  /**
   * Upload instructor signature (PNG from canvas)
   */
  async uploadInstructorSignature(
    thesisId: string,
    file: Express.Multer.File,
    instructorId: string,
  ): Promise<any> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { thesisTopicRegistrationForm: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.instructorId !== instructorId) {
      throw new ForbiddenException('Not authorized to sign this form');
    }

    // Validate file type
    if (!file.mimetype.startsWith('image/png')) {
      throw new BadRequestException('Only PNG images are allowed');
    }

    // Upload signature to MinIO
    const objectName = `${thesisId}/signatures/instructor-signature.png`;
    await this.storageService.uploadFile(
      this.storageService.BUCKETS.THESIS_REGISTRATION_FORMS,
      objectName,
      file.buffer,
      {
        'Content-Type': 'image/png',
        'signature-type': 'instructor',
        'instructor-id': instructorId,
      },
    );

    // Update or create ThesisTopicRegistrationForm record
    const form = await this.prisma.thesisTopicRegistrationForm.upsert({
      where: { thesisId },
      create: {
        thesisId,
        instructorSignaturePath: objectName,
        instructorSignedAt: new Date(),
      },
      update: {
        instructorSignaturePath: objectName,
        instructorSignedAt: new Date(),
      },
    });

    // Check if all required signatures are complete
    const allSigned = await this.updateAllSignedStatus(thesisId);

    // Emit signature notification
    const instructor = await this.prisma.user.findUnique({
      where: { id: instructorId },
      select: { fullName: true },
    });
    this.eventEmitter.emit(NOTIFICATION_EVENTS.SIGNATURE_UPLOADED, {
      thesisId,
      thesisTitle: thesis.thesisTitle,
      signerId: instructorId,
      signerRole: 'instructor',
      signerName: instructor?.fullName || 'Instructor',
      studentId: thesis.studentId,
      instructorId: thesis.instructorId,
      allSigned,
    } as SignatureUploadedEvent);

    return form;
  }

  /**
   * Update allSigned status based on required signatures
   * Single student: student + instructor required
   */
  private async updateAllSignedStatus(thesisId: string): Promise<boolean> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { thesisTopicRegistrationForm: true },
    });

    if (!thesis?.thesisTopicRegistrationForm) return false;

    const form = thesis.thesisTopicRegistrationForm;
    const allSigned =
      !!form.studentSignaturePath && !!form.instructorSignaturePath;

    await this.prisma.thesisTopicRegistrationForm.update({
      where: { thesisId },
      data: { allSigned },
    });

    // Emit ALL_SIGNATURES_COMPLETE if just became all signed
    if (allSigned) {
      this.eventEmitter.emit(NOTIFICATION_EVENTS.ALL_SIGNATURES_COMPLETE, {
        thesisId,
        thesisTitle: thesis.thesisTitle,
        studentId: thesis.studentId,
        instructorId: thesis.instructorId,
      } as AllSignaturesCompleteEvent);
    }

    return allSigned;
  }

  /**
   * Download form WITHOUT signatures (base form)
   */
  async downloadFormWithoutSignatures(
    thesisId: string,
  ): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        student: true,
        instructor: true,
        period: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Generate DOCX without signatures
    const buffer = await this.generateDocx(thesis, null, null);

    const fileName = `DangKyDeTai_${thesis.studentUserId}_unsigned.docx`;
    const mimeType =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    return { buffer, fileName, mimeType };
  }

  /**
   * Download form WITH signatures (if available)
   * Generates fresh with whatever signatures exist
   */
  async downloadFormWithSignatures(
    thesisId: string,
  ): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        student: true,
        instructor: true,
        period: true,
        thesisTopicRegistrationForm: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    const form = thesis.thesisTopicRegistrationForm;

    // Try to fetch signatures from MinIO (if they exist)
    let studentSignatureBuffer: Buffer | null = null;
    let instructorSignatureBuffer: Buffer | null = null;

    if (form?.studentSignaturePath) {
      try {
        studentSignatureBuffer = await this.storageService.downloadFile(
          this.storageService.BUCKETS.THESIS_REGISTRATION_FORMS,
          form.studentSignaturePath,
        );
      } catch (error) {
        console.warn('Student signature not found in MinIO:', error.message);
      }
    }

    if (form?.instructorSignaturePath) {
      try {
        instructorSignatureBuffer = await this.storageService.downloadFile(
          this.storageService.BUCKETS.THESIS_REGISTRATION_FORMS,
          form.instructorSignaturePath,
        );
      } catch (error) {
        console.warn('Instructor signature not found in MinIO:', error.message);
      }
    }

    // Generate DOCX with available signatures
    const buffer = await this.generateDocx(
      thesis,
      studentSignatureBuffer,
      instructorSignatureBuffer,
      form?.studentSignedAt,
      form?.instructorSignedAt,
    );

    // Determine filename suffix based on signatures
    const signedParts: string[] = [];
    if (studentSignatureBuffer) signedParts.push('stu');
    if (instructorSignatureBuffer) signedParts.push('inst');

    const suffix =
      signedParts.length === 0 ? 'unsigned' : `signed_${signedParts.join('_')}`;

    const fileName = `DangKyDeTai_${thesis.studentUserId}_${suffix}.docx`;
    const mimeType =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    return { buffer, fileName, mimeType };
  }

  /**
   * Get signature status
   */
  async getSignatureStatus(thesisId: string): Promise<{
    studentSigned: boolean;
    instructorSigned: boolean;
    studentSignedAt: Date | null;
    instructorSignedAt: Date | null;
    allSigned: boolean;
  }> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { thesisTopicRegistrationForm: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    const form = thesis.thesisTopicRegistrationForm;

    if (!form) {
      return {
        studentSigned: false,
        instructorSigned: false,
        studentSignedAt: null,
        instructorSignedAt: null,
        allSigned: false,
      };
    }

    return {
      studentSigned: !!form.studentSignaturePath,
      instructorSigned: !!form.instructorSignaturePath,
      studentSignedAt: form.studentSignedAt,
      instructorSignedAt: form.instructorSignedAt,
      allSigned: form.allSigned,
    };
  }

  /**
   * Delete student signature (for re-signing)
   */
  async deleteStudentSignature(
    thesisId: string,
    userId: string,
  ): Promise<void> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { thesisTopicRegistrationForm: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.studentId !== userId) {
      throw new ForbiddenException('Not authorized');
    }

    if (thesis.thesisTopicRegistrationForm?.studentSignaturePath) {
      // Delete from MinIO (best-effort)
      try {
        await this.storageService.deleteFile(
          this.storageService.BUCKETS.THESIS_REGISTRATION_FORMS,
          thesis.thesisTopicRegistrationForm.studentSignaturePath,
        );
      } catch (error) {
        console.warn(
          'Failed to delete student signature from MinIO:',
          error.message,
        );
      }

      // Update database
      await this.prisma.thesisTopicRegistrationForm.update({
        where: { thesisId },
        data: {
          studentSignaturePath: null,
          studentSignedAt: null,
          allSigned: false,
        },
      });

      this.eventEmitter.emit(NOTIFICATION_EVENTS.SIGNATURE_DELETED, {
        thesisId,
        thesisTitle: thesis.thesisTitle,
        deletedByName: thesis.studentName,
        deletedRole: 'student',
        studentId: thesis.studentId,
        instructorId: thesis.instructorId,
      } as SignatureDeletedEvent);
    }
  }

  /**
   * Delete instructor signature (for re-signing)
   */
  async deleteInstructorSignature(
    thesisId: string,
    instructorId: string,
  ): Promise<void> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { thesisTopicRegistrationForm: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.instructorId !== instructorId) {
      throw new ForbiddenException('Not authorized');
    }

    if (thesis.thesisTopicRegistrationForm?.instructorSignaturePath) {
      // Delete from MinIO (best-effort)
      try {
        await this.storageService.deleteFile(
          this.storageService.BUCKETS.THESIS_REGISTRATION_FORMS,
          thesis.thesisTopicRegistrationForm.instructorSignaturePath,
        );
      } catch (error) {
        console.warn(
          'Failed to delete instructor signature from MinIO:',
          error.message,
        );
      }

      // Update database
      await this.prisma.thesisTopicRegistrationForm.update({
        where: { thesisId },
        data: {
          instructorSignaturePath: null,
          instructorSignedAt: null,
          allSigned: false,
        },
      });

      const instructor = await this.prisma.user.findUnique({
        where: { id: instructorId },
        select: { fullName: true },
      });
      this.eventEmitter.emit(NOTIFICATION_EVENTS.SIGNATURE_DELETED, {
        thesisId,
        thesisTitle: thesis.thesisTitle,
        deletedByName: instructor?.fullName || 'Instructor',
        deletedRole: 'instructor',
        studentId: thesis.studentId,
        instructorId: thesis.instructorId,
      } as SignatureDeletedEvent);
    }
  }

  /**
   * Core: Generate DOCX with optional signatures
   */
  private async generateDocx(
    thesis: ThesisDocxData,
    studentSignatureBuffer: Buffer | null,
    instructorSignatureBuffer: Buffer | null,
    studentSignedAt?: Date,
    instructorSignedAt?: Date,
  ): Promise<Buffer> {
    // Use cached template or load from disk
    const templateContent =
      this.templateBuffer || fs.readFileSync(this.templatePath);

    // Prepare data for template
    const templateData: Record<string, string | boolean> = {
      // Student info
      student1Id: thesis.studentUserId,
      student1Name: thesis.studentName,
      student1Email: thesis.student?.email || '',
      student1PersonalEmail: thesis.studentPersonalEmail || '',
      student1Phone: thesis.studentPhone || '',
      student1Major: thesis.student?.major || 'N/A',
      student1Program: thesis.student?.program || 'N/A',

      // No second student
      hasStudent2: false,
      student2Id: '',
      student2Name: '',
      student2Email: '',
      student2PersonalEmail: '',
      student2Phone: '',
      student2Major: '',
      student2Program: '',

      // Thesis info
      thesisTitle: thesis.thesisTitle,
      goals: thesis.goals,
      agreedRequirements: thesis.agreedRequirements || '',
      notes: thesis.notes || '',

      // Instructor info
      instructorName: thesis.instructor?.fullName || '',
      instructorEmail: thesis.instructor?.email || '',

      // Period info
      periodCode: thesis.period?.code || '',
      periodName: thesis.period?.name || '',
      academicYear: thesis.period?.academicYear || '',

      // Metadata
      currentDate: new Date().toLocaleDateString('vi-VN'),
    };

    // If no signatures, generate simple DOCX
    if (!studentSignatureBuffer && !instructorSignatureBuffer) {
      const zip = new PizZip(templateContent);
      const doc = new Docxtemplater(zip, { paragraphLoop: true });
      doc.render(templateData);
      return doc.getZip().generate({ type: 'nodebuffer' });
    }

    // Generate DOCX with signatures using ImageModule
    const imageModule = new ImageModule({
      centered: false,
      getImage: (tagValue: string) => {
        if (tagValue === 'student1Signature' && studentSignatureBuffer) {
          return studentSignatureBuffer;
        }
        if (tagValue === 'instructorSignature' && instructorSignatureBuffer) {
          return instructorSignatureBuffer;
        }
        return null;
      },
      getSize: () => [150, 50], // Width x Height in pixels
    });

    const zip = new PizZip(templateContent);
    const doc = new Docxtemplater(zip, {
      modules: [imageModule],
      paragraphLoop: true,
    });

    // Add signature-specific data
    if (studentSignatureBuffer) {
      templateData.student1Signature = 'student1Signature';
      templateData.student1SignedDate =
        studentSignedAt?.toLocaleDateString('vi-VN') || '';
    }

    if (instructorSignatureBuffer) {
      templateData.instructorSignature = 'instructorSignature';
      templateData.instructorSignedDate =
        instructorSignedAt?.toLocaleDateString('vi-VN') || '';
    }

    doc.render(templateData);
    return doc.getZip().generate({ type: 'nodebuffer' });
  }
}
