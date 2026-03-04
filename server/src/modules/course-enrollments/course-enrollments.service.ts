import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { MinioService } from '../../infra/minio/minio.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { CourseType, BatchStatus } from '@prisma/client';
import { CreditCheckerService } from '../../shared/services/credit-checker.service';
import {
  getPaginationParams,
  createPaginationMeta,
} from '../../common/utils/pagination.util';
import { PaginationDto } from '../../common/dto/pagination.dto';
import * as XLSX from 'xlsx';
import { CourseEnrollmentsGateway } from './course-enrollments.gateway';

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
    private readonly gateway: CourseEnrollmentsGateway,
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

      // Parse Excel using raw arrays to handle merged cells and irregular headers
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawRows: any[][] = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: '',
      });

      this.logger.log(`Parsed ${rawRows.length} raw rows from Excel`);

      // Find the header row by locating the row containing "Student ID"
      let headerRowIndex = -1;
      let studentIdColIndex = -1;
      let creditsColIndex = -1;
      let nameStartColIndex = -1;
      let nameEndColIndex = -1;

      for (let i = 0; i < rawRows.length; i++) {
        const row = rawRows[i];
        const studentIdIdx = row.findIndex(
          (cell) =>
            typeof cell === 'string' &&
            cell.trim().toLowerCase().includes('student id'),
        );
        if (studentIdIdx !== -1) {
          headerRowIndex = i;
          studentIdColIndex = studentIdIdx;

          // Find Credits column
          creditsColIndex = row.findIndex(
            (cell) =>
              typeof cell === 'string' &&
              cell.trim().toLowerCase() === 'credits',
          );

          // Find Full name column(s) — may span merged cells
          nameStartColIndex = row.findIndex(
            (cell) =>
              typeof cell === 'string' &&
              cell.trim().toLowerCase().includes('full name'),
          );

          // Name ends at the column before the next non-empty header after name
          if (nameStartColIndex !== -1) {
            nameEndColIndex = nameStartColIndex;
            for (let j = nameStartColIndex + 1; j < row.length; j++) {
              if (
                row[j] !== '' &&
                j !== creditsColIndex &&
                j !== studentIdColIndex
              ) {
                break;
              }
              if (row[j] === '') {
                nameEndColIndex = j;
              }
            }
          }

          break;
        }
      }

      if (headerRowIndex === -1 || studentIdColIndex === -1) {
        throw new Error(
          'Could not find "Student ID" header row in Excel file. Please ensure the file has a column named "Student ID".',
        );
      }

      this.logger.log(
        `Header row at index ${headerRowIndex}: studentId col=${studentIdColIndex}, credits col=${creditsColIndex}, name cols=${nameStartColIndex}-${nameEndColIndex}`,
      );

      // Validate and create CourseEnrollment records
      const enrollments = [];
      for (let i = headerRowIndex + 1; i < rawRows.length; i++) {
        const row = rawRows[i];

        const studentId =
          studentIdColIndex !== -1
            ? String(row[studentIdColIndex] ?? '').trim().toUpperCase()
            : '';

        const credits =
          creditsColIndex !== -1 ? row[creditsColIndex] : undefined;

        // Collect name from merged columns
        const nameParts: string[] = [];
        if (nameStartColIndex !== -1) {
          for (let j = nameStartColIndex; j <= nameEndColIndex; j++) {
            const part = String(row[j] ?? '').trim();
            if (part) nameParts.push(part);
          }
        }
        const studentName = nameParts.join(' ').trim();

        // Skip rows without a valid student ID
        if (!studentId || !/^[A-Z]{2,}[0-9]+/.test(studentId)) {
          this.logger.warn(
            `Skipping row ${i} — invalid student ID: "${studentId}"`,
          );
          continue;
        }

        if (credits === undefined || credits === '') {
          this.logger.warn(
            `Skipping row ${i} — missing credits for student ${studentId}`,
          );
          continue;
        }

        const enrollment = {
          periodId: batch.periodId,
          courseType: batch.courseType,
          studentId,
          studentName,
          credits: parseInt(String(credits)),
          major: '',
          program: '',
          batchId,
        };

        enrollments.push(enrollment);
      }

      this.logger.log(`Creating ${enrollments.length} enrollment records`);

      // Bulk create (delete all existing enrollments for this period+courseType first)
      await this.prisma.$transaction([
        this.prisma.courseEnrollment.deleteMany({
          where: { periodId: batch.periodId, courseType: batch.courseType },
        }),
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
      this.gateway.notifyBatchCompleted(
        batchId,
        BatchStatus.COMPLETED,
        batch.courseType,
        enrollments.length,
      );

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
      const failedBatch = await this.prisma.enrollmentBatch.update({
        where: { id: batchId },
        data: { status: BatchStatus.FAILED },
      });

      this.gateway.notifyBatchCompleted(
        batchId,
        BatchStatus.FAILED,
        failedBatch.courseType,
        0,
      );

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

    // Get all verifiable pre-thesis applications (including re-runs of prior uploads)
    const applications = await this.prisma.preThesisApplication.findMany({
      where: {
        periodId,
        status: { in: ['INSTRUCTOR_ACCEPTED', 'NOT_ENROLLED_EDUSOFT', 'INVALID_CREDITS'] as any[] },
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

    // Get all verifiable thesis enrollments (including re-runs of prior uploads)
    const thesisEnrollments = await this.prisma.thesisEnrollment.findMany({
      where: {
        periodId,
        status: { in: ['PENDING_VERIFICATION', 'NOT_ENROLLED_EDUSOFT', 'INVALID_CREDITS'] as any[] },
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

  async findAllEnrollments(
    filters: {
      periodId?: string;
      courseType?: string;
      batchId?: string;
    },
    pagination?: PaginationDto,
  ) {
    const where = {
      periodId: filters.periodId,
      courseType: filters.courseType as CourseType,
      batchId: filters.batchId,
    };

    const { skip, take } = getPaginationParams(pagination);

    const [data, total] = await Promise.all([
      this.prisma.courseEnrollment.findMany({
        where,
        orderBy: { studentId: 'asc' },
        skip,
        take,
      }),
      this.prisma.courseEnrollment.count({ where }),
    ]);

    return {
      data,
      meta: createPaginationMeta(total, pagination),
    };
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
