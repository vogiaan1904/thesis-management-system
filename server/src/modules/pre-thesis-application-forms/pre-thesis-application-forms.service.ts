import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PreThesisApplicationStatus } from '@prisma/client';
import Docxtemplater from 'docxtemplater';
import * as fs from 'fs';
import PizZip from 'pizzip';
import { MinioService } from '../../infra/minio/minio.service';
import { PrismaService } from '../../infra/prisma/prisma.service';

// CommonJS import for docxtemplater-image-module-free
const ImageModule = require('docxtemplater-image-module-free');

@Injectable()
export class PreThesisApplicationFormsService {
  private readonly templatePath =
    'templates/documents/pre-thesis-application.docx';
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
    applicationId: string,
    file: Express.Multer.File,
    studentId: string,
  ): Promise<any> {
    // Validate application ownership
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: { applicationForm: true },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.studentId !== studentId) {
      throw new ForbiddenException('Not authorized to sign this form');
    }

    // Validate file type
    if (!file.mimetype.startsWith('image/png')) {
      throw new BadRequestException('Only PNG images are allowed');
    }

    // Upload signature to MinIO (only signatures are stored)
    const objectName = `${applicationId}/signatures/student-signature.png`;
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

    // Update or create PreThesisApplicationForm record
    const applicationForm =
      await this.prisma.preThesisApplicationForm.upsert({
        where: { applicationId },
        create: {
          applicationId,
          studentSignaturePath: objectName,
          studentSignedAt: new Date(),
        },
        update: {
          studentSignaturePath: objectName,
          studentSignedAt: new Date(),
        },
      });

    return applicationForm;
  }

  /**
   * Upload instructor signature (PNG from canvas)
   */
  async uploadInstructorSignature(
    applicationId: string,
    file: Express.Multer.File,
    instructorId: string,
  ): Promise<any> {
    // Validate instructor ownership
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        topic: true,
        applicationForm: true,
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.topic.instructorId !== instructorId) {
      throw new ForbiddenException('Not authorized to sign this form');
    }

    // Validate file type
    if (!file.mimetype.startsWith('image/png')) {
      throw new BadRequestException('Only PNG images are allowed');
    }

    // Upload signature to MinIO
    const objectName = `${applicationId}/signatures/instructor-signature.png`;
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

    // Update or create PreThesisApplicationForm record
    const applicationForm =
      await this.prisma.preThesisApplicationForm.upsert({
        where: { applicationId },
        create: {
          applicationId,
          instructorSignaturePath: objectName,
          instructorSignedAt: new Date(),
        },
        update: {
          instructorSignaturePath: objectName,
          instructorSignedAt: new Date(),
        },
      });

    return applicationForm;
  }

  /**
   * Download form WITHOUT signatures (base form)
   */
  async downloadFormWithoutSignatures(
    applicationId: string,
  ): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    // Fetch application data
    console.debug('Fetching application:', applicationId);
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        student: true,
        topic: {
          include: { instructor: true },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    // Verify application is in valid state
    const validStatuses: PreThesisApplicationStatus[] = [
      PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      PreThesisApplicationStatus.VERIFIED,
    ];
    if (!validStatuses.includes(application.status)) {
      throw new BadRequestException(
        'Form can only be generated for accepted or verified applications',
      );
    }

    // Generate DOCX without signatures
    const buffer = await this.generateDocx(application, null, null);

    const fileName = `PreThesisApplication_${application.student.userId}_${application.topic.topicCode}_base.docx`;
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
    applicationId: string,
  ): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    // Fetch application data
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        student: true,
        topic: {
          include: { instructor: true },
        },
        applicationForm: true, // Check for signatures
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    // Verify application is in valid state
    const validStatuses: PreThesisApplicationStatus[] = [
      PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      PreThesisApplicationStatus.VERIFIED,
    ];
    if (!validStatuses.includes(application.status)) {
      throw new BadRequestException(
        'Form can only be generated for accepted or verified applications',
      );
    }

    // Try to fetch signatures from MinIO (if they exist)
    let studentSignatureBuffer: Buffer | null = null;
    let instructorSignatureBuffer: Buffer | null = null;

    if (application.applicationForm?.studentSignaturePath) {
      try {
        studentSignatureBuffer = await this.minioService.downloadFile(
          this.minioService.BUCKETS.REGISTRATION_FORMS,
          application.applicationForm.studentSignaturePath,
        );
      } catch (error) {
        console.warn('Student signature not found in MinIO:', error.message);
      }
    }

    if (application.applicationForm?.instructorSignaturePath) {
      try {
        instructorSignatureBuffer = await this.minioService.downloadFile(
          this.minioService.BUCKETS.REGISTRATION_FORMS,
          application.applicationForm.instructorSignaturePath,
        );
      } catch (error) {
        console.warn('Instructor signature not found in MinIO:', error.message);
      }
    }

    // Generate DOCX with available signatures
    const buffer = await this.generateDocx(
      application,
      studentSignatureBuffer,
      instructorSignatureBuffer,
      application.applicationForm?.studentSignedAt,
      application.applicationForm?.instructorSignedAt,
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

    const fileName = `PreThesisApplication_${application.student.userId}_${application.topic.topicCode}_${suffix}.docx`;
    const mimeType =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    return { buffer, fileName, mimeType };
  }

  /**
   * Get signature status
   */
  async getSignatureStatus(applicationId: string): Promise<{
    studentSigned: boolean;
    instructorSigned: boolean;
    studentSignedAt: Date | null;
    instructorSignedAt: Date | null;
    bothSigned: boolean;
  }> {
    const form = await this.prisma.preThesisApplicationForm.findUnique({
      where: { applicationId },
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
    applicationId: string,
    studentId: string,
  ): Promise<void> {
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: { applicationForm: true },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.studentId !== studentId) {
      throw new ForbiddenException('Not authorized');
    }

    if (application.applicationForm?.studentSignaturePath) {
      // Delete from MinIO
      await this.minioService.deleteFile(
        this.minioService.BUCKETS.REGISTRATION_FORMS,
        application.applicationForm.studentSignaturePath,
      );

      // Update database
      await this.prisma.preThesisApplicationForm.update({
        where: { applicationId },
        data: {
          studentSignaturePath: null,
          studentSignedAt: null,
        },
      });
    }
  }

  async deleteInstructorSignature(
    applicationId: string,
    instructorId: string,
  ): Promise<void> {
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        topic: true,
        applicationForm: true,
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.topic.instructorId !== instructorId) {
      throw new ForbiddenException('Not authorized');
    }

    if (application.applicationForm?.instructorSignaturePath) {
      // Delete from MinIO
      await this.minioService.deleteFile(
        this.minioService.BUCKETS.REGISTRATION_FORMS,
        application.applicationForm.instructorSignaturePath,
      );

      // Update database
      await this.prisma.preThesisApplicationForm.update({
        where: { applicationId },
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
    application: any,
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
      studentId: application.student.userId,
      studentName: application.student.fullName,
      studentEmail: application.student.email,
      major: application.student.major || 'N/A',
      program: application.student.program || 'N/A',
      topicTitle: application.topic.titleVn,
      researchGoals: application.researchGoals || '',
      researchMethods: application.researchMethods || '',
      expectedOutcomes: application.expectedOutcomes || '',
      instructorName: application.topic.instructor.fullName,
      instructorEmail: application.topic.instructor.email,
      teamMember: application.teamMember2Name || 'N/A',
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
