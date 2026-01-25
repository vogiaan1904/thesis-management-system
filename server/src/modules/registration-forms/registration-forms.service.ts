import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RegistrationStatus } from '@prisma/client';
import Docxtemplater from 'docxtemplater';
import * as fs from 'fs';
import PizZip from 'pizzip';
import { MinioService } from '../../infra/minio/minio.service';
import { PrismaService } from '../../infra/prisma/prisma.service';

// CommonJS import for docxtemplater-image-module-free
const ImageModule = require('docxtemplater-image-module-free');

@Injectable()
export class RegistrationFormsService {
  private readonly templatePath = 'templates/documents/topic-registration.docx';
  private templateBuffer: Buffer; // Cached template in memory

  constructor(
    private prisma: PrismaService,
    private minioService: MinioService,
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
   * Upload student signature (PNG from canvas)
   */
  async uploadStudentSignature(
    registrationId: string,
    file: Express.Multer.File,
    studentId: string,
  ): Promise<any> {
    // Validate registration ownership
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
      include: { registrationForm: true },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    if (registration.studentId !== studentId) {
      throw new ForbiddenException('Not authorized to sign this form');
    }

    // Validate file type
    if (!file.mimetype.startsWith('image/png')) {
      throw new BadRequestException('Only PNG images are allowed');
    }

    // Upload signature to MinIO (only signatures are stored)
    const objectName = `${registrationId}/signatures/student-signature.png`;
    await this.minioService.uploadFile(
      this.minioService.BUCKETS.REGISTRATION_FORMS,
      objectName,
      file.buffer,
      {
        'Content-Type': 'image/png',
        'signature-type': 'student',
        'student-id': studentId,
      },
    );

    // Update or create RegistrationForm record
    const registrationForm = await this.prisma.registrationForm.upsert({
      where: { registrationId },
      create: {
        registrationId,
        studentSignaturePath: objectName,
        studentSignedAt: new Date(),
      },
      update: {
        studentSignaturePath: objectName,
        studentSignedAt: new Date(),
      },
    });

    return registrationForm;
  }

  /**
   * Upload instructor signature (PNG from canvas)
   */
  async uploadInstructorSignature(
    registrationId: string,
    file: Express.Multer.File,
    instructorId: string,
  ): Promise<any> {
    // Validate instructor ownership
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        topic: true,
        registrationForm: true,
      },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    if (registration.topic.instructorId !== instructorId) {
      throw new ForbiddenException('Not authorized to sign this form');
    }

    // Validate file type
    if (!file.mimetype.startsWith('image/png')) {
      throw new BadRequestException('Only PNG images are allowed');
    }

    // Upload signature to MinIO
    const objectName = `${registrationId}/signatures/instructor-signature.png`;
    await this.minioService.uploadFile(
      this.minioService.BUCKETS.REGISTRATION_FORMS,
      objectName,
      file.buffer,
      {
        'Content-Type': 'image/png',
        'signature-type': 'instructor',
        'instructor-id': instructorId,
      },
    );

    // Update or create RegistrationForm record
    const registrationForm = await this.prisma.registrationForm.upsert({
      where: { registrationId },
      create: {
        registrationId,
        instructorSignaturePath: objectName,
        instructorSignedAt: new Date(),
      },
      update: {
        instructorSignaturePath: objectName,
        instructorSignedAt: new Date(),
      },
    });

    return registrationForm;
  }

  /**
   * Download form WITHOUT signatures (base form)
   */
  async downloadFormWithoutSignatures(
    registrationId: string,
  ): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    // Fetch registration data
    console.debug('Fetching registration:', registrationId);
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        student: true,
        topic: {
          include: { instructor: true },
        },
      },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    // Verify registration is in valid state
    const validStatuses: RegistrationStatus[] = [
      RegistrationStatus.INSTRUCTOR_ACCEPTED,
      RegistrationStatus.VERIFIED,
    ];
    if (!validStatuses.includes(registration.status)) {
      throw new BadRequestException(
        'Form can only be generated for accepted or verified registrations',
      );
    }

    // Generate DOCX without signatures
    const buffer = await this.generateDocx(registration, null, null);

    const fileName = `DangKyDeTai_${registration.student.userId}_${registration.topic.topicCode}_base.docx`;
    const mimeType =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    return { buffer, fileName, mimeType };
  }

  /**
   * Download form WITH signatures (if available)
   * Generates fresh with whatever signatures exist:
   * - No signatures: Same as base form
   * - Student only: Form with student signature
   * - Instructor only: Form with instructor signature
   * - Both: Form with both signatures
   */
  async downloadFormWithSignatures(
    registrationId: string,
  ): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    // Fetch registration data
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        student: true,
        topic: {
          include: { instructor: true },
        },
        registrationForm: true, // Check for signatures
      },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    // Verify registration is in valid state
    const validStatuses: RegistrationStatus[] = [
      RegistrationStatus.INSTRUCTOR_ACCEPTED,
      RegistrationStatus.VERIFIED,
    ];
    if (!validStatuses.includes(registration.status)) {
      throw new BadRequestException(
        'Form can only be generated for accepted or verified registrations',
      );
    }

    // Try to fetch signatures from MinIO (if they exist)
    let studentSignatureBuffer: Buffer | null = null;
    let instructorSignatureBuffer: Buffer | null = null;

    if (registration.registrationForm?.studentSignaturePath) {
      try {
        studentSignatureBuffer = await this.minioService.downloadFile(
          this.minioService.BUCKETS.REGISTRATION_FORMS,
          registration.registrationForm.studentSignaturePath,
        );
      } catch (error) {
        console.warn('Student signature not found in MinIO:', error.message);
      }
    }

    if (registration.registrationForm?.instructorSignaturePath) {
      try {
        instructorSignatureBuffer = await this.minioService.downloadFile(
          this.minioService.BUCKETS.REGISTRATION_FORMS,
          registration.registrationForm.instructorSignaturePath,
        );
      } catch (error) {
        console.warn('Instructor signature not found in MinIO:', error.message);
      }
    }

    // Generate DOCX with available signatures
    const buffer = await this.generateDocx(
      registration,
      studentSignatureBuffer,
      instructorSignatureBuffer,
      registration.registrationForm?.studentSignedAt,
      registration.registrationForm?.instructorSignedAt,
    );

    // Determine filename suffix based on signatures
    let suffix = 'unsigned';
    if (studentSignatureBuffer && instructorSignatureBuffer) {
      suffix = 'signed_both';
    } else if (studentSignatureBuffer) {
      suffix = 'signed_student';
    } else if (instructorSignatureBuffer) {
      suffix = 'signed_instructor';
    }

    const fileName = `DangKyDeTai_${registration.student.userId}_${registration.topic.topicCode}_${suffix}.docx`;
    const mimeType =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    return { buffer, fileName, mimeType };
  }

  /**
   * Get signature status
   */
  async getSignatureStatus(registrationId: string): Promise<{
    studentSigned: boolean;
    instructorSigned: boolean;
    studentSignedAt: Date | null;
    instructorSignedAt: Date | null;
    bothSigned: boolean;
  }> {
    const form = await this.prisma.registrationForm.findUnique({
      where: { registrationId },
    });

    if (!form) {
      return {
        studentSigned: false,
        instructorSigned: false,
        studentSignedAt: null,
        instructorSignedAt: null,
        bothSigned: false,
      };
    }

    return {
      studentSigned: !!form.studentSignaturePath,
      instructorSigned: !!form.instructorSignaturePath,
      studentSignedAt: form.studentSignedAt,
      instructorSignedAt: form.instructorSignedAt,
      bothSigned: !!form.studentSignaturePath && !!form.instructorSignaturePath,
    };
  }

  /**
   * Delete signatures (for re-signing)
   */
  async deleteStudentSignature(
    registrationId: string,
    studentId: string,
  ): Promise<void> {
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
      include: { registrationForm: true },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    if (registration.studentId !== studentId) {
      throw new ForbiddenException('Not authorized');
    }

    if (registration.registrationForm?.studentSignaturePath) {
      // Delete from MinIO
      await this.minioService.deleteFile(
        this.minioService.BUCKETS.REGISTRATION_FORMS,
        registration.registrationForm.studentSignaturePath,
      );

      // Update database
      await this.prisma.registrationForm.update({
        where: { registrationId },
        data: {
          studentSignaturePath: null,
          studentSignedAt: null,
        },
      });
    }
  }

  async deleteInstructorSignature(
    registrationId: string,
    instructorId: string,
  ): Promise<void> {
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
      include: {
        topic: true,
        registrationForm: true,
      },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    if (registration.topic.instructorId !== instructorId) {
      throw new ForbiddenException('Not authorized');
    }

    if (registration.registrationForm?.instructorSignaturePath) {
      // Delete from MinIO
      await this.minioService.deleteFile(
        this.minioService.BUCKETS.REGISTRATION_FORMS,
        registration.registrationForm.instructorSignaturePath,
      );

      // Update database
      await this.prisma.registrationForm.update({
        where: { registrationId },
        data: {
          instructorSignaturePath: null,
          instructorSignedAt: null,
        },
      });
    }
  }

  /**
   * Core: Generate DOCX with optional signatures
   */
  private async generateDocx(
    registration: any,
    studentSignatureBuffer: Buffer | null,
    instructorSignatureBuffer: Buffer | null,
    studentSignedAt?: Date,
    instructorSignedAt?: Date,
  ): Promise<Buffer> {
    // Use cached template or load from disk
    const templateContent =
      this.templateBuffer || fs.readFileSync(this.templatePath);

    // Prepare data for template
    const templateData: any = {
      studentId: registration.student.userId,
      studentName: registration.student.fullName,
      studentEmail: registration.student.email,
      major: registration.student.major || 'N/A',
      program: registration.student.program || 'N/A',
      topicCode: registration.topic.topicCode,
      topicTitle: registration.topic.titleVn,
      thesisTitle: registration.thesisTitle || registration.topic.titleVn,
      thesisGoals: registration.thesisGoals || '',
      thesisRequirements: registration.thesisRequirements || '',
      instructorName: registration.topic.instructor.fullName,
      instructorEmail: registration.topic.instructor.email,
      teamMember: registration.teamMember2Name || 'N/A',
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
        if (tagValue === 'studentSignature' && studentSignatureBuffer) {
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
      templateData.studentSignature = 'studentSignature';
      templateData.studentSignedDate =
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
