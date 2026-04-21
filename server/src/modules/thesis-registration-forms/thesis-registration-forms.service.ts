import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Docxtemplater from 'docxtemplater';
import * as fs from 'fs';
import PizZip from 'pizzip';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MinioService } from '../../infra/minio/minio.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type {
  SignatureUploadedEvent,
  AllSignaturesCompleteEvent,
  SignatureDeletedEvent,
} from '../notifications/notification-events';

// CommonJS import for docxtemplater-image-module-free
const ImageModule = require('docxtemplater-image-module-free');

interface ThesisDocxData {
  student1UserId: string;
  student1Name: string;
  student1PersonalEmail?: string | null;
  student1Phone?: string | null;
  student1Id: string;
  student1?: { email?: string; major?: string | null; program?: string | null } | null;
  student2Id?: string | null;
  student2UserId?: string | null;
  student2Name?: string | null;
  student2PersonalEmail?: string | null;
  student2Phone?: string | null;
  student2?: { email?: string; major?: string | null; program?: string | null } | null;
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
    private minioService: MinioService,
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
      // Template will be loaded on-demand if this fails
    }
  }

  /**
   * Upload student 1 signature (PNG from canvas)
   */
  async uploadStudent1Signature(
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

    if (thesis.student1Id !== userId) {
      throw new ForbiddenException(
        'Not authorized to sign this form as student 1',
      );
    }

    // Validate file type
    if (!file.mimetype.startsWith('image/png')) {
      throw new BadRequestException('Only PNG images are allowed');
    }

    // Upload signature to MinIO
    const objectName = `${thesisId}/signatures/student1-signature.png`;
    await this.minioService.uploadFile(
      this.minioService.BUCKETS.THESIS_REGISTRATION_FORMS,
      objectName,
      file.buffer,
      {
        'Content-Type': 'image/png',
        'signature-type': 'student1',
        'student-id': userId,
      },
    );

    // Update or create ThesisTopicRegistrationForm record
    const form = await this.prisma.thesisTopicRegistrationForm.upsert({
      where: { thesisId },
      create: {
        thesisId,
        student1SignaturePath: objectName,
        student1SignedAt: new Date(),
      },
      update: {
        student1SignaturePath: objectName,
        student1SignedAt: new Date(),
      },
    });

    // Check if all required signatures are complete
    const allSigned = await this.updateAllSignedStatus(thesisId);

    // Emit signature notification
    this.eventEmitter.emit(NOTIFICATION_EVENTS.SIGNATURE_UPLOADED, {
      thesisId,
      thesisTitle: thesis.thesisTitle,
      signerId: userId,
      signerRole: 'student1',
      signerName: thesis.student1Name,
      student1Id: thesis.student1Id,
      student2Id: thesis.student2Id,
      instructorId: thesis.instructorId,
      allSigned,
    } as SignatureUploadedEvent);

    return form;
  }

  /**
   * Upload student 2 signature (PNG from canvas)
   */
  async uploadStudent2Signature(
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

    if (!thesis.student2Id) {
      throw new BadRequestException(
        'This thesis does not have a second student',
      );
    }

    if (thesis.student2Id !== userId) {
      throw new ForbiddenException(
        'Not authorized to sign this form as student 2',
      );
    }

    // Validate file type
    if (!file.mimetype.startsWith('image/png')) {
      throw new BadRequestException('Only PNG images are allowed');
    }

    // Upload signature to MinIO
    const objectName = `${thesisId}/signatures/student2-signature.png`;
    await this.minioService.uploadFile(
      this.minioService.BUCKETS.THESIS_REGISTRATION_FORMS,
      objectName,
      file.buffer,
      {
        'Content-Type': 'image/png',
        'signature-type': 'student2',
        'student-id': userId,
      },
    );

    // Update or create ThesisTopicRegistrationForm record
    const form = await this.prisma.thesisTopicRegistrationForm.upsert({
      where: { thesisId },
      create: {
        thesisId,
        student2SignaturePath: objectName,
        student2SignedAt: new Date(),
      },
      update: {
        student2SignaturePath: objectName,
        student2SignedAt: new Date(),
      },
    });

    // Check if all required signatures are complete
    const allSigned = await this.updateAllSignedStatus(thesisId);

    // Emit signature notification
    this.eventEmitter.emit(NOTIFICATION_EVENTS.SIGNATURE_UPLOADED, {
      thesisId,
      thesisTitle: thesis.thesisTitle,
      signerId: userId,
      signerRole: 'student2',
      signerName: thesis.student2Name,
      student1Id: thesis.student1Id,
      student2Id: thesis.student2Id,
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
    await this.minioService.uploadFile(
      this.minioService.BUCKETS.THESIS_REGISTRATION_FORMS,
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
    // Need instructor name — fetch it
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
      student1Id: thesis.student1Id,
      student2Id: thesis.student2Id,
      instructorId: thesis.instructorId,
      allSigned,
    } as SignatureUploadedEvent);

    return form;
  }

  /**
   * Update allSigned status based on required signatures
   * - If thesis has 2 students: all 3 signatures required
   * - If thesis has 1 student: student1 + instructor required
   */
  private async updateAllSignedStatus(thesisId: string): Promise<boolean> {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { thesisTopicRegistrationForm: true },
    });

    if (!thesis?.thesisTopicRegistrationForm) return false;

    const form = thesis.thesisTopicRegistrationForm;
    const hasStudent1Signature = !!form.student1SignaturePath;
    const hasInstructorSignature = !!form.instructorSignaturePath;

    let allSigned: boolean;

    if (thesis.student2Id) {
      // Team project: all 3 signatures required
      const hasStudent2Signature = !!form.student2SignaturePath;
      allSigned =
        hasStudent1Signature && hasStudent2Signature && hasInstructorSignature;
    } else {
      // Solo project: student1 + instructor required
      allSigned = hasStudent1Signature && hasInstructorSignature;
    }

    await this.prisma.thesisTopicRegistrationForm.update({
      where: { thesisId },
      data: { allSigned },
    });

    // Emit ALL_SIGNATURES_COMPLETE if just became all signed
    if (allSigned) {
      this.eventEmitter.emit(NOTIFICATION_EVENTS.ALL_SIGNATURES_COMPLETE, {
        thesisId,
        thesisTitle: thesis.thesisTitle,
        student1Id: thesis.student1Id,
        student2Id: thesis.student2Id,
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
        student1: true,
        student2: true,
        instructor: true,
        period: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Generate DOCX without signatures
    const buffer = await this.generateDocx(thesis, null, null, null);

    const fileName = `DangKyDeTai_${thesis.student1UserId}_unsigned.docx`;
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
        student1: true,
        student2: true,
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
    let student1SignatureBuffer: Buffer | null = null;
    let student2SignatureBuffer: Buffer | null = null;
    let instructorSignatureBuffer: Buffer | null = null;

    if (form?.student1SignaturePath) {
      try {
        student1SignatureBuffer = await this.minioService.downloadFile(
          this.minioService.BUCKETS.THESIS_REGISTRATION_FORMS,
          form.student1SignaturePath,
        );
      } catch (error) {
        console.warn('Student 1 signature not found in MinIO:', error.message);
      }
    }

    if (form?.student2SignaturePath) {
      try {
        student2SignatureBuffer = await this.minioService.downloadFile(
          this.minioService.BUCKETS.THESIS_REGISTRATION_FORMS,
          form.student2SignaturePath,
        );
      } catch (error) {
        console.warn('Student 2 signature not found in MinIO:', error.message);
      }
    }

    if (form?.instructorSignaturePath) {
      try {
        instructorSignatureBuffer = await this.minioService.downloadFile(
          this.minioService.BUCKETS.THESIS_REGISTRATION_FORMS,
          form.instructorSignaturePath,
        );
      } catch (error) {
        console.warn('Instructor signature not found in MinIO:', error.message);
      }
    }

    // Generate DOCX with available signatures
    const buffer = await this.generateDocx(
      thesis,
      student1SignatureBuffer,
      student2SignatureBuffer,
      instructorSignatureBuffer,
      form?.student1SignedAt,
      form?.student2SignedAt,
      form?.instructorSignedAt,
    );

    // Determine filename suffix based on signatures
    const signedParts: string[] = [];
    if (student1SignatureBuffer) signedParts.push('s1');
    if (student2SignatureBuffer) signedParts.push('s2');
    if (instructorSignatureBuffer) signedParts.push('inst');

    const suffix =
      signedParts.length === 0 ? 'unsigned' : `signed_${signedParts.join('_')}`;

    const fileName = `DangKyDeTai_${thesis.student1UserId}_${suffix}.docx`;
    const mimeType =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    return { buffer, fileName, mimeType };
  }

  /**
   * Get signature status
   */
  async getSignatureStatus(thesisId: string): Promise<{
    student1Signed: boolean;
    student2Signed: boolean;
    instructorSigned: boolean;
    student1SignedAt: Date | null;
    student2SignedAt: Date | null;
    instructorSignedAt: Date | null;
    hasSecondStudent: boolean;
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
        student1Signed: false,
        student2Signed: false,
        instructorSigned: false,
        student1SignedAt: null,
        student2SignedAt: null,
        instructorSignedAt: null,
        hasSecondStudent: !!thesis.student2Id,
        allSigned: false,
      };
    }

    return {
      student1Signed: !!form.student1SignaturePath,
      student2Signed: !!form.student2SignaturePath,
      instructorSigned: !!form.instructorSignaturePath,
      student1SignedAt: form.student1SignedAt,
      student2SignedAt: form.student2SignedAt,
      instructorSignedAt: form.instructorSignedAt,
      hasSecondStudent: !!thesis.student2Id,
      allSigned: form.allSigned,
    };
  }

  /**
   * Delete student 1 signature (for re-signing)
   */
  async deleteStudent1Signature(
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

    if (thesis.student1Id !== userId) {
      throw new ForbiddenException('Not authorized');
    }

    if (thesis.thesisTopicRegistrationForm?.student1SignaturePath) {
      // Delete from MinIO (best-effort — don't block DB update if MinIO is down)
      try {
        await this.minioService.deleteFile(
          this.minioService.BUCKETS.THESIS_REGISTRATION_FORMS,
          thesis.thesisTopicRegistrationForm.student1SignaturePath,
        );
      } catch (error) {
        console.warn('Failed to delete student1 signature from MinIO:', error.message);
      }

      // Update database
      await this.prisma.thesisTopicRegistrationForm.update({
        where: { thesisId },
        data: {
          student1SignaturePath: null,
          student1SignedAt: null,
          allSigned: false,
        },
      });

      this.eventEmitter.emit(NOTIFICATION_EVENTS.SIGNATURE_DELETED, {
        thesisId,
        thesisTitle: thesis.thesisTitle,
        deletedByName: thesis.student1Name,
        deletedRole: 'student1',
        student1Id: thesis.student1Id,
        student2Id: thesis.student2Id,
        instructorId: thesis.instructorId,
      } as SignatureDeletedEvent);
    }
  }

  /**
   * Delete student 2 signature (for re-signing)
   */
  async deleteStudent2Signature(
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

    if (thesis.student2Id !== userId) {
      throw new ForbiddenException('Not authorized');
    }

    if (thesis.thesisTopicRegistrationForm?.student2SignaturePath) {
      // Delete from MinIO (best-effort — don't block DB update if MinIO is down)
      try {
        await this.minioService.deleteFile(
          this.minioService.BUCKETS.THESIS_REGISTRATION_FORMS,
          thesis.thesisTopicRegistrationForm.student2SignaturePath,
        );
      } catch (error) {
        console.warn('Failed to delete student2 signature from MinIO:', error.message);
      }

      // Update database
      await this.prisma.thesisTopicRegistrationForm.update({
        where: { thesisId },
        data: {
          student2SignaturePath: null,
          student2SignedAt: null,
          allSigned: false,
        },
      });

      this.eventEmitter.emit(NOTIFICATION_EVENTS.SIGNATURE_DELETED, {
        thesisId,
        thesisTitle: thesis.thesisTitle,
        deletedByName: thesis.student2Name,
        deletedRole: 'student2',
        student1Id: thesis.student1Id,
        student2Id: thesis.student2Id,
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
      // Delete from MinIO (best-effort — don't block DB update if MinIO is down)
      try {
        await this.minioService.deleteFile(
          this.minioService.BUCKETS.THESIS_REGISTRATION_FORMS,
          thesis.thesisTopicRegistrationForm.instructorSignaturePath,
        );
      } catch (error) {
        console.warn('Failed to delete instructor signature from MinIO:', error.message);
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
        student1Id: thesis.student1Id,
        student2Id: thesis.student2Id,
        instructorId: thesis.instructorId,
      } as SignatureDeletedEvent);
    }
  }

  /**
   * Core: Generate DOCX with optional signatures
   */
  private async generateDocx(
    thesis: ThesisDocxData,
    student1SignatureBuffer: Buffer | null,
    student2SignatureBuffer: Buffer | null,
    instructorSignatureBuffer: Buffer | null,
    student1SignedAt?: Date,
    student2SignedAt?: Date,
    instructorSignedAt?: Date,
  ): Promise<Buffer> {
    // Use cached template or load from disk
    const templateContent =
      this.templateBuffer || fs.readFileSync(this.templatePath);

    // Prepare data for template
    const templateData: Record<string, string | boolean> = {
      // Student 1 info
      student1Id: thesis.student1UserId,
      student1Name: thesis.student1Name,
      student1Email: thesis.student1?.email || '',
      student1PersonalEmail: thesis.student1PersonalEmail || '',
      student1Phone: thesis.student1Phone || '',
      student1Major: thesis.student1?.major || 'N/A',
      student1Program: thesis.student1?.program || 'N/A',

      // Student 2 info (if exists)
      hasStudent2: !!thesis.student2Id,
      student2Id: thesis.student2UserId || '',
      student2Name: thesis.student2Name || '',
      student2Email: thesis.student2?.email || '',
      student2PersonalEmail: thesis.student2PersonalEmail || '',
      student2Phone: thesis.student2Phone || '',
      student2Major: thesis.student2?.major || '',
      student2Program: thesis.student2?.program || '',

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
    if (
      !student1SignatureBuffer &&
      !student2SignatureBuffer &&
      !instructorSignatureBuffer
    ) {
      const zip = new PizZip(templateContent);
      const doc = new Docxtemplater(zip, { paragraphLoop: true });
      doc.render(templateData);
      return doc.getZip().generate({ type: 'nodebuffer' });
    }

    // Generate DOCX with signatures using ImageModule
    const imageModule = new ImageModule({
      centered: false,
      getImage: (tagValue: string) => {
        if (tagValue === 'student1Signature' && student1SignatureBuffer) {
          return student1SignatureBuffer;
        }
        if (tagValue === 'student2Signature' && student2SignatureBuffer) {
          return student2SignatureBuffer;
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
    if (student1SignatureBuffer) {
      templateData.student1Signature = 'student1Signature';
      templateData.student1SignedDate =
        student1SignedAt?.toLocaleDateString('vi-VN') || '';
    }

    if (student2SignatureBuffer) {
      templateData.student2Signature = 'student2Signature';
      templateData.student2SignedDate =
        student2SignedAt?.toLocaleDateString('vi-VN') || '';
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
