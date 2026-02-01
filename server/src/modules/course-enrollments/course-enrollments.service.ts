import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { MinioService } from '../../infra/minio/minio.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { CourseType, BatchStatus } from '@prisma/client';
import { CreditCheckerService } from '../../shared/services/credit-checker.service';
import * as XLSX from 'xlsx';

const BUCKETS = {
  ENROLLMENT_FILES: 'enrollment-files',
};

@Injectable()
export class CourseEnrollmentsService {
  private readonly logger = new Logger(CourseEnrollmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly minioService: MinioService,
    private readonly creditChecker: CreditCheckerService,
    @InjectQueue('enrollment-queue') private readonly enrollmentQueue: Queue,
  ) {}

  async uploadExcel(
    file: Express.Multer.File,
    periodId: string,
    courseType: CourseType,
    uploadedBy: string,
  ) {
    // Check if there's already a PROCESSING batch for this period/courseType
    const processingBatch = await this.prisma.enrollmentBatch.findFirst({
      where: {
        periodId,
        courseType,
        status: BatchStatus.PROCESSING,
      },
    });

    if (processingBatch) {
      throw new BadRequestException(
        'Another Excel file is currently being processed. Please wait.',
      );
    }

    // Upload to MinIO
    const timestamp = Date.now();
    const objectName = `${periodId}/${courseType}/${timestamp}_${file.originalname}`;

    await this.minioService.uploadFile(
      BUCKETS.ENROLLMENT_FILES,
      objectName,
      file.buffer,
      { 'Content-Type': file.mimetype },
    );

    // Create EnrollmentBatch
    const batch = await this.prisma.enrollmentBatch.create({
      data: {
        periodId,
        courseType,
        fileName: file.originalname,
        fileUrl: objectName,
        uploadedBy,
        totalStudents: 0, // Will be updated after processing
        status: BatchStatus.PENDING,
      },
    });

    // Queue processing job
    await this.enrollmentQueue.add('process-enrollment-excel', {
      batchId: batch.id,
      fileUrl: objectName,
    });

    return {
      batchId: batch.id,
      message: 'Excel file uploaded successfully. Processing started.',
    };
  }

  async processEnrollmentExcel(
    batchId: string,
    fileUrl: string,
  ): Promise<void> {
    // Update batch status to PROCESSING
    await this.prisma.enrollmentBatch.update({
      where: { id: batchId },
      data: { status: BatchStatus.PROCESSING },
    });

    try {
      const batch = await this.prisma.enrollmentBatch.findUnique({
        where: { id: batchId },
      });

      if (!batch) {
        throw new Error(`Batch ${batchId} not found`);
      }

      // Download from MinIO
      this.logger.log(`Downloading Excel from MinIO: ${fileUrl}`);
      const fileBuffer = await this.minioService.downloadFile(
        BUCKETS.ENROLLMENT_FILES,
        fileUrl,
      );

      // Parse Excel
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows: any[] = XLSX.utils.sheet_to_json(worksheet);

      this.logger.log(`Parsed ${rows.length} rows from Excel`);

      // Validate and create CourseEnrollment records
      const enrollments = [];
      for (const row of rows) {
        // Validate required fields
        if (!row['Student ID'] || !row['Student Name'] || !row['Credits']) {
          this.logger.warn(`Skipping invalid row: ${JSON.stringify(row)}`);
          continue;
        }

        const enrollment = {
          periodId: batch.periodId,
          courseType: batch.courseType,
          studentId: String(row['Student ID']).trim().toUpperCase(),
          studentName: String(row['Student Name']).trim(),
          credits: parseInt(row['Credits']),
          major: String(row['Major'] || '').trim(),
          program: String(row['Program'] || '').trim(),
          batchId,
        };

        enrollments.push(enrollment);
      }

      this.logger.log(`Creating ${enrollments.length} enrollment records`);

      // Bulk create (delete existing for this batch first)
      await this.prisma.$transaction([
        this.prisma.courseEnrollment.deleteMany({ where: { batchId } }),
        this.prisma.courseEnrollment.createMany({ data: enrollments }),
      ]);

      // Update batch with total students and mark COMPLETED
      await this.prisma.enrollmentBatch.update({
        where: { id: batchId },
        data: {
          totalStudents: enrollments.length,
          processedAt: new Date(),
          status: BatchStatus.COMPLETED,
        },
      });

      this.logger.log(`Batch ${batchId} processed successfully`);

      // Perform verification based on course type
      if (batch.courseType === CourseType.PRE_THESIS) {
        await this.verifyPreThesisApplications(batch.periodId, enrollments);
      } else if (batch.courseType === CourseType.THESIS) {
        await this.verifyThesisEnrollments(batch.periodId, enrollments);
      }

      // Trigger verification discrepancy detection
      const { VerificationDiscrepanciesService } = await import(
        '../verification-discrepancies/verification-discrepancies.service'
      );
      const verificationService = new VerificationDiscrepanciesService(
        this.prisma,
      );
      await verificationService.detectDiscrepancies(batchId);
    } catch (error) {
      this.logger.error(`Failed to process batch ${batchId}:`, error);

      // Mark batch as FAILED
      await this.prisma.enrollmentBatch.update({
        where: { id: batchId },
        data: { status: BatchStatus.FAILED },
      });

      throw error;
    }
  }

  /**
   * Verify PreThesisApplications against EDUSoft enrollment data
   */
  private async verifyPreThesisApplications(
    periodId: string,
    enrollments: Array<{
      studentId: string;
      studentName: string;
      credits: number;
      major: string;
      program: string;
    }>,
  ): Promise<void> {
    this.logger.log(`Verifying PRE_THESIS applications for period ${periodId}`);

    // Create a Map for O(1) lookups
    const enrollmentMap = new Map(enrollments.map((e) => [e.studentId, e]));

    // Get all INSTRUCTOR_ACCEPTED pre-thesis applications
    const applications = await this.prisma.preThesisApplication.findMany({
      where: {
        periodId,
        status: 'INSTRUCTOR_ACCEPTED' as any,
      },
      include: {
        student: true,
      },
    });

    this.logger.log(
      `Found ${applications.length} INSTRUCTOR_ACCEPTED applications to verify`,
    );

    let verified = 0;
    let notEnrolled = 0;
    let invalidCredits = 0;

    // Verify each application
    for (const application of applications) {
      const enrollment = enrollmentMap.get(application.student.userId);

      if (!enrollment) {
        // Student not found in EDUSoft
        await this.prisma.preThesisApplication.update({
          where: { id: application.id },
          data: {
            status: 'NOT_ENROLLED_EDUSOFT' as any,
            adminComment: 'Student not found in EDUSoft enrollment data',
            verifiedAt: new Date(),
          },
        });
        notEnrolled++;
        this.logger.log(
          `Student ${application.student.userId} NOT_ENROLLED_EDUSOFT`,
        );
      } else {
        // Student found in EDUSoft - verify credits
        const creditsVerified = enrollment.credits;

        // Use CreditCheckerService to validate
        try {
          const validation = await this.creditChecker.verifyStudentCredits(
            application.student.userId,
            creditsVerified,
          );

          if (validation.success) {
            await this.prisma.preThesisApplication.update({
              where: { id: application.id },
              data: {
                status: 'VERIFIED' as any,
                creditsVerified,
                verifiedAt: new Date(),
              },
            });
            verified++;
            this.logger.log(
              `Student ${application.student.userId} VERIFIED (${creditsVerified} credits)`,
            );
            // Note: Pre-thesis and Thesis are SEPARATE workflows
            // NO thesis creation here - pre-thesis verification is complete
          } else {
            await this.prisma.preThesisApplication.update({
              where: { id: application.id },
              data: {
                status: 'INVALID_CREDITS' as any,
                creditsVerified,
                adminComment: validation.reason,
                verifiedAt: new Date(),
              },
            });
            invalidCredits++;
            this.logger.warn(
              `Student ${application.student.userId} INVALID_CREDITS: ${validation.reason}`,
            );
          }
        } catch (error) {
          this.logger.error(
            `Credit validation error for ${application.student.userId}:`,
            error,
          );
          await this.prisma.preThesisApplication.update({
            where: { id: application.id },
            data: {
              status: 'INVALID_CREDITS' as any,
              creditsVerified,
              adminComment: `Credit validation error: ${error.message}`,
              verifiedAt: new Date(),
            },
          });
          invalidCredits++;
        }
      }
    }

    this.logger.log(
      `PRE_THESIS verification complete: ${verified} verified, ${invalidCredits} invalid credits, ${notEnrolled} not enrolled`,
    );
  }

  /**
   * Verify ThesisEnrollments against EDUSoft enrollment data
   */
  private async verifyThesisEnrollments(
    periodId: string,
    enrollments: Array<{
      studentId: string;
      studentName: string;
      credits: number;
      major: string;
      program: string;
    }>,
  ): Promise<void> {
    this.logger.log(`Verifying THESIS enrollments for period ${periodId}`);

    // Create a Map for O(1) lookups
    const enrollmentMap = new Map(enrollments.map((e) => [e.studentId, e]));

    // Get all PENDING_VERIFICATION thesis enrollments
    const thesisEnrollments = await this.prisma.thesisEnrollment.findMany({
      where: {
        periodId,
        status: 'PENDING_VERIFICATION' as any,
      },
      include: {
        student: true,
      },
    });

    this.logger.log(
      `Found ${thesisEnrollments.length} PENDING_VERIFICATION thesis enrollments to verify`,
    );

    let verified = 0;
    let notEnrolled = 0;
    let invalidCredits = 0;

    // Verify each thesis enrollment
    for (const thesisEnrollment of thesisEnrollments) {
      const enrollment = enrollmentMap.get(thesisEnrollment.student.userId);

      if (!enrollment) {
        // Student not found in EDUSoft
        await this.prisma.thesisEnrollment.update({
          where: { id: thesisEnrollment.id },
          data: {
            status: 'NOT_ENROLLED_EDUSOFT' as any,
            adminComment: 'Student not found in EDUSoft enrollment data',
            verifiedAt: new Date(),
          },
        });
        notEnrolled++;
        this.logger.log(
          `Student ${thesisEnrollment.student.userId} NOT_ENROLLED_EDUSOFT`,
        );
      } else {
        // Student found in EDUSoft - verify credits
        const creditsVerified = enrollment.credits;

        // Use CreditCheckerService to validate
        try {
          const validation = await this.creditChecker.verifyStudentCredits(
            thesisEnrollment.student.userId,
            creditsVerified,
          );

          if (validation.success) {
            await this.prisma.thesisEnrollment.update({
              where: { id: thesisEnrollment.id },
              data: {
                status: 'VERIFIED' as any,
                creditsVerified,
                verifiedAt: new Date(),
              },
            });
            verified++;
            this.logger.log(
              `Student ${thesisEnrollment.student.userId} VERIFIED (${creditsVerified} credits)`,
            );
          } else {
            await this.prisma.thesisEnrollment.update({
              where: { id: thesisEnrollment.id },
              data: {
                status: 'INVALID_CREDITS' as any,
                creditsVerified,
                adminComment: validation.reason,
                verifiedAt: new Date(),
              },
            });
            invalidCredits++;
            this.logger.warn(
              `Student ${thesisEnrollment.student.userId} INVALID_CREDITS: ${validation.reason}`,
            );
          }
        } catch (error) {
          this.logger.error(
            `Credit validation error for ${thesisEnrollment.student.userId}:`,
            error,
          );
          await this.prisma.thesisEnrollment.update({
            where: { id: thesisEnrollment.id },
            data: {
              status: 'INVALID_CREDITS' as any,
              creditsVerified,
              adminComment: `Credit validation error: ${error.message}`,
              verifiedAt: new Date(),
            },
          });
          invalidCredits++;
        }
      }
    }

    this.logger.log(
      `THESIS verification complete: ${verified} verified, ${invalidCredits} invalid credits, ${notEnrolled} not enrolled`,
    );
  }

  async findAllBatches(filters: { periodId?: string; courseType?: string }) {
    return this.prisma.enrollmentBatch.findMany({
      where: {
        periodId: filters.periodId,
        courseType: filters.courseType as CourseType,
      },
      orderBy: { uploadedAt: 'desc' },
      include: {
        uploader: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  }

  async findAllEnrollments(filters: {
    periodId?: string;
    courseType?: string;
    batchId?: string;
  }) {
    return this.prisma.courseEnrollment.findMany({
      where: {
        periodId: filters.periodId,
        courseType: filters.courseType as CourseType,
        batchId: filters.batchId,
      },
      orderBy: { studentId: 'asc' },
    });
  }

  async reprocessBatch(batchId: string) {
    const batch = await this.prisma.enrollmentBatch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new BadRequestException('Batch not found');
    }

    if (batch.status === BatchStatus.PROCESSING) {
      throw new BadRequestException('Batch is already being processed');
    }

    // Queue reprocessing
    await this.enrollmentQueue.add('process-enrollment-excel', {
      batchId: batch.id,
      fileUrl: batch.fileUrl,
    });

    return {
      message: 'Batch reprocessing started',
    };
  }
}
