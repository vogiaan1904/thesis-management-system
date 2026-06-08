import {
  Injectable,
  BadRequestException,
  Logger,
  Inject,
  forwardRef,
} from '@nestjs/common';
import type { Express } from 'express';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import {
  CourseType,
  BatchStatus,
  PreThesisApplicationStatus,
  ThesisEnrollmentStatus,
} from '@prisma/client';
import { CreditCheckerService } from '../../shared/services/credit-checker.service';
import {
  getPaginationParams,
  createPaginationMeta,
  getSortParams,
} from '../../common/utils/pagination.util';
import { PaginationDto } from '../../common/dto/pagination.dto';
import * as XLSX from 'xlsx';
import { CourseEnrollmentsGateway } from './course-enrollments.gateway';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  NOTIFICATION_EVENTS,
  ManualCreditUpdateEvent,
} from '../notifications/notification-events';
import { VerificationDiscrepanciesService } from '../verification-discrepancies/verification-discrepancies.service';
import { assertPeriodStatus } from '../../common/utils/period-status.util';

const ALLOWED_ENROLLMENT_STATUSES = ['REGISTRATION', 'REVIEW', 'VERIFICATION'];

@Injectable()
export class CourseEnrollmentsService {
  private readonly logger = new Logger(CourseEnrollmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly creditChecker: CreditCheckerService,
    @InjectQueue('enrollment-queue') private readonly enrollmentQueue: Queue,
    private readonly gateway: CourseEnrollmentsGateway,
    private readonly eventEmitter: EventEmitter2,
    @Inject(forwardRef(() => VerificationDiscrepanciesService))
    private readonly verificationDiscrepanciesService: VerificationDiscrepanciesService,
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

    // Validate period status
    const period = await this.prisma.period.findUnique({
      where: { id: periodId },
    });
    if (!period) {
      throw new BadRequestException(`Period ${periodId} not found`);
    }
    assertPeriodStatus(
      period,
      ALLOWED_ENROLLMENT_STATUSES,
      'upload EDUSoft Excel',
    );

    // Upload to MinIO
    const timestamp = Date.now();
    const ext =
      extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '') || '.xlsx';
    const objectName = `${periodId}/${courseType}/${timestamp}-${randomUUID()}${ext}`;

    await this.storageService.uploadFile(
      this.storageService.BUCKETS.ENROLLMENT_FILES,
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
      const fileBuffer = await this.storageService.downloadFile(
        this.storageService.BUCKETS.ENROLLMENT_FILES,
        fileUrl,
      );

      // Parse Excel — auto-detect the sheet containing student data
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });

      let worksheet: XLSX.WorkSheet | null = null;
      let usedSheetName = '';

      // Try each sheet until we find one with a "Student ID" / "MSSV" header
      for (const sheetName of workbook.SheetNames) {
        const ws = workbook.Sheets[sheetName];
        const sampleRows: (string | number | boolean)[][] =
          XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        const hasStudentIdHeader = sampleRows.some((row) =>
          row.some(
            (cell) =>
              typeof cell === 'string' &&
              /student\s*id|mssv|mã\s*số\s*sinh\s*viên/i.test(cell.trim()),
          ),
        );
        if (hasStudentIdHeader) {
          worksheet = ws;
          usedSheetName = sheetName;
          break;
        }
      }

      if (!worksheet) {
        throw new Error(
          `No sheet found containing a "Student ID" (or "MSSV") header. Sheets in file: ${workbook.SheetNames.join(', ')}`,
        );
      }

      this.logger.log(
        `Using sheet "${usedSheetName}" (file has ${workbook.SheetNames.length} sheet(s))`,
      );

      const rawRows: (string | number | boolean)[][] = XLSX.utils.sheet_to_json(
        worksheet,
        {
          header: 1,
          defval: '',
        },
      );

      this.logger.log(`Parsed ${rawRows.length} raw rows from Excel`);

      // Header matching helpers (supports both English and Vietnamese)
      const isStudentIdHeader = (cell: string | number | boolean): boolean =>
        typeof cell === 'string' &&
        /student\s*id|mssv|mã\s*số\s*sinh\s*viên/i.test(cell.trim());

      const isCreditsHeader = (cell: string | number | boolean): boolean =>
        typeof cell === 'string' &&
        /^credits$|^số\s*tín\s*chỉ$|^tín\s*chỉ$|^sotctl$|^so\s*tctl$|^stctl$/i.test(
          cell.trim(),
        );

      const isFullNameHeader = (cell: string | number | boolean): boolean =>
        typeof cell === 'string' &&
        /full\s*name|họ\s*(và\s*)?tên|^hoten$|^ho\s*ten$/i.test(cell.trim());

      // Find the header row by locating the row containing "Student ID" / "MSSV"
      let headerRowIndex = -1;
      let studentIdColIndex = -1;
      let creditsColIndex = -1;
      let nameStartColIndex = -1;
      let nameEndColIndex = -1;

      for (let i = 0; i < rawRows.length; i++) {
        const row = rawRows[i];
        const studentIdIdx = row.findIndex((cell) => isStudentIdHeader(cell));
        if (studentIdIdx !== -1) {
          headerRowIndex = i;
          studentIdColIndex = studentIdIdx;

          // Find Credits column
          creditsColIndex = row.findIndex((cell) => isCreditsHeader(cell));

          // Find Full name column(s) — may span merged cells
          nameStartColIndex = row.findIndex((cell) => isFullNameHeader(cell));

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
          'Could not find "Student ID" (or "MSSV") header row in Excel file. Please ensure the file has a column named "Student ID" or "MSSV".',
        );
      }

      this.logger.log(
        `Header row at index ${headerRowIndex}: studentId col=${studentIdColIndex}, credits col=${creditsColIndex}, name cols=${nameStartColIndex}-${nameEndColIndex}`,
      );

      // Reject files missing required columns
      if (nameStartColIndex === -1) {
        const headerRow = rawRows[headerRowIndex]
          .filter((cell) => cell !== '')
          .join(', ');
        throw new Error(
          `Could not find "Full Name" (or "HoTen" / "Họ Tên") column in header row. Found columns: [${headerRow}]. Please ensure the file has a recognizable name column.`,
        );
      }

      // Validate and create CourseEnrollment records
      // EDUSoft files often have multiple groups stacked vertically in one sheet,
      // separated by empty rows and repeated headers. We handle this by:
      // 1. Re-calibrating column indices when a repeated header row is detected
      // 2. Skipping non-student rows (metadata, headers, empty rows)
      // 3. Stopping after MAX_CONSECUTIVE_EMPTY empty rows (trailing formatted cells)
      const MAX_CONSECUTIVE_EMPTY = 20;
      let consecutiveEmpty = 0;
      let skippedRows = 0;
      let nullCreditsCount = 0;
      let sectionsFound = 1;

      const enrollments = [];
      for (let i = headerRowIndex + 1; i < rawRows.length; i++) {
        const row = rawRows[i];

        // Check if this row is a repeated header (new section)
        const repeatedStudentIdIdx = row.findIndex((cell) =>
          isStudentIdHeader(cell),
        );
        if (repeatedStudentIdIdx !== -1) {
          // Re-calibrate column indices for this section
          sectionsFound++;
          studentIdColIndex = repeatedStudentIdIdx;
          creditsColIndex = row.findIndex((cell) => isCreditsHeader(cell));
          nameStartColIndex = row.findIndex((cell) => isFullNameHeader(cell));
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
          consecutiveEmpty = 0;
          this.logger.log(
            `Found section ${sectionsFound} header at row ${i}: studentId col=${studentIdColIndex}, credits col=${creditsColIndex}`,
          );
          continue;
        }

        const studentId =
          studentIdColIndex !== -1
            ? String(row[studentIdColIndex] ?? '')
                .trim()
                .toUpperCase()
            : '';

        // Skip rows without a valid student ID (empty rows, metadata, etc.)
        if (!studentId || !/^[A-Z]{2,}[0-9]+/.test(studentId)) {
          consecutiveEmpty++;
          if (consecutiveEmpty >= MAX_CONSECUTIVE_EMPTY) {
            this.logger.log(
              `Stopping at row ${i} — ${MAX_CONSECUTIVE_EMPTY} consecutive non-student rows (likely end of data). Remaining ${rawRows.length - i - 1} rows skipped.`,
            );
            break;
          }
          skippedRows++;
          continue;
        }

        // Valid student row — reset consecutive empty counter
        consecutiveEmpty = 0;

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

        const parsedCredits: number | null =
          creditsColIndex === -1 || credits === undefined || credits === ''
            ? null
            : parseInt(String(credits), 10);

        if (parsedCredits === null) {
          nullCreditsCount++;
        }

        const enrollment = {
          periodId: batch.periodId,
          courseType: batch.courseType,
          studentId,
          studentName,
          credits: parsedCredits,
          major: '',
          program: '',
          batchId,
        };

        enrollments.push(enrollment);
      }

      this.logger.log(
        `Parsed ${sectionsFound} section(s), ${enrollments.length} students, ${skippedRows} non-student rows skipped` +
          (nullCreditsCount > 0
            ? `, ${nullCreditsCount} student(s) with no credits`
            : ''),
      );

      this.logger.log(
        `Upserting ${enrollments.length} enrollment records (preserving manually-set credits)`,
      );

      // Upsert enrollments in batches to preserve manually-updated credits
      const UPSERT_BATCH_SIZE = 100;
      for (let i = 0; i < enrollments.length; i += UPSERT_BATCH_SIZE) {
        const chunk = enrollments.slice(i, i + UPSERT_BATCH_SIZE);
        await this.prisma.$transaction(
          chunk.map((enrollment) =>
            this.prisma.courseEnrollment.upsert({
              where: {
                periodId_courseType_studentId: {
                  periodId: enrollment.periodId,
                  courseType: enrollment.courseType,
                  studentId: enrollment.studentId,
                },
              },
              create: enrollment,
              update: {
                studentName: enrollment.studentName,
                batchId: enrollment.batchId,
                // Only overwrite credits if the new file has a non-null value
                ...(enrollment.credits !== null
                  ? { credits: enrollment.credits }
                  : {}),
              },
            }),
          ),
        );
      }

      // Update batch with total students and mark COMPLETED
      await this.prisma.enrollmentBatch.update({
        where: { id: batchId },
        data: {
          totalStudents: enrollments.length,
          processedAt: new Date(),
          status: BatchStatus.COMPLETED,
        },
      });

      // Remove the raw Excel from object storage — the DB records are the
      // authoritative audit trail; no download endpoint serves this file.
      await this.storageService.deleteFile(
        this.storageService.BUCKETS.ENROLLMENT_FILES,
        fileUrl,
      );

      this.logger.log(`Batch ${batchId} processed successfully`);
      this.gateway.notifyBatchCompleted(
        batchId,
        BatchStatus.COMPLETED,
        batch.courseType,
        enrollments.length,
      );
      this.eventEmitter.emit(NOTIFICATION_EVENTS.BATCH_PROCESSING_COMPLETE, {
        batchId,
        courseType: batch.courseType,
        totalStudents: enrollments.length,
        status: BatchStatus.COMPLETED,
      });

      // Skip application/enrollment verification during REGISTRATION so that
      // uploads in the open phase act as a preview: discrepancies are detected
      // but no app status transitions or PreThesis records are created until
      // the period advances to REVIEW.
      const period = await this.prisma.period.findUnique({
        where: { id: batch.periodId },
        select: { status: true },
      });
      const isPreviewMode = period?.status === 'REGISTRATION';

      if (isPreviewMode) {
        this.logger.log(
          `Period ${batch.periodId} is in REGISTRATION — running in preview mode (discrepancy detection only, no verification)`,
        );
      } else if (batch.courseType === CourseType.PRE_THESIS) {
        await this.verifyPreThesisApplications(batch.periodId, enrollments);
      } else if (batch.courseType === CourseType.THESIS) {
        await this.verifyThesisEnrollments(batch.periodId, enrollments);
      }

      // Discrepancy detection always runs — it's a pure set-difference report.
      await this.verificationDiscrepanciesService.detectDiscrepancies(batchId);
    } catch (error) {
      this.logger.error(`Failed to process batch ${batchId}:`, error);

      // Mark batch as FAILED
      const failedBatch = await this.prisma.enrollmentBatch.update({
        where: { id: batchId },
        data: { status: BatchStatus.FAILED },
      });

      // Best-effort cleanup — processing failed so the file is no longer useful
      try {
        await this.storageService.deleteFile(
          this.storageService.BUCKETS.ENROLLMENT_FILES,
          fileUrl,
        );
      } catch {
        // Ignore; DB record remains as audit trail
      }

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
      credits: number | null;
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
        status: {
          in: [
            PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
            PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
            PreThesisApplicationStatus.INVALID_CREDITS,
            PreThesisApplicationStatus.PENDING_CREDIT_UPDATE,
          ],
        },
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
    let pendingCreditUpdate = 0;

    // Verify each application
    for (const application of applications) {
      const enrollment = enrollmentMap.get(application.student.userId);

      if (!enrollment) {
        // Student not found in EDUSoft
        await this.prisma.preThesisApplication.update({
          where: { id: application.id },
          data: {
            status: PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
            adminComment: 'Student not found in EDUSoft enrollment data',
            verifiedAt: new Date(),
          },
        });
        notEnrolled++;
        this.logger.log(
          `Student ${application.student.userId} NOT_ENROLLED_EDUSOFT`,
        );
        this.eventEmitter.emit(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE, {
          applicationId: application.id,
          studentId: application.student.id,
          status: 'NOT_ENROLLED_EDUSOFT',
          courseType: 'PRE_THESIS',
        });
      } else {
        // Student found in EDUSoft — check if credits are available
        const creditsVerified = enrollment.credits;

        if (creditsVerified === null) {
          // Student is enrolled but credit data is missing — admin must update manually
          await this.prisma.preThesisApplication.update({
            where: { id: application.id },
            data: {
              status: PreThesisApplicationStatus.PENDING_CREDIT_UPDATE,
              adminComment:
                'Student found in EDUSoft but credit data is not available yet. Please update credits manually.',
              verifiedAt: new Date(),
            },
          });
          pendingCreditUpdate++;
          this.logger.warn(
            `Student ${application.student.userId} PENDING_CREDIT_UPDATE — no credit data in EDUSoft file`,
          );
          this.eventEmitter.emit(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE, {
            applicationId: application.id,
            studentId: application.student.id,
            status: 'PENDING_CREDIT_UPDATE',
            courseType: 'PRE_THESIS',
          });
        } else {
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
                  status: PreThesisApplicationStatus.VERIFIED,
                  creditsVerified,
                  verifiedAt: new Date(),
                },
              });

              // Auto-create PreThesis record on verification
              await this.prisma.preThesis.upsert({
                where: {
                  periodId_studentId: {
                    periodId,
                    studentId: application.studentId,
                  },
                },
                update: {},
                create: {
                  periodId,
                  studentId: application.studentId,
                  topicId: application.topicId,
                  applicationId: application.id,
                },
              });

              verified++;
              this.logger.log(
                `Student ${application.student.userId} VERIFIED (${creditsVerified} credits) — PreThesis auto-created`,
              );
              this.eventEmitter.emit(
                NOTIFICATION_EVENTS.VERIFICATION_COMPLETE,
                {
                  applicationId: application.id,
                  studentId: application.student.id,
                  status: 'VERIFIED',
                  courseType: 'PRE_THESIS',
                },
              );
            } else {
              await this.prisma.preThesisApplication.update({
                where: { id: application.id },
                data: {
                  status: PreThesisApplicationStatus.INVALID_CREDITS,
                  creditsVerified,
                  adminComment: validation.reason,
                  verifiedAt: new Date(),
                },
              });
              invalidCredits++;
              this.logger.warn(
                `Student ${application.student.userId} INVALID_CREDITS: ${validation.reason}`,
              );
              this.eventEmitter.emit(
                NOTIFICATION_EVENTS.VERIFICATION_COMPLETE,
                {
                  applicationId: application.id,
                  studentId: application.student.id,
                  status: 'INVALID_CREDITS',
                  courseType: 'PRE_THESIS',
                },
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
                status: PreThesisApplicationStatus.INVALID_CREDITS,
                creditsVerified,
                adminComment: `Credit validation error: ${error.message}`,
                verifiedAt: new Date(),
              },
            });
            invalidCredits++;
            this.eventEmitter.emit(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE, {
              applicationId: application.id,
              studentId: application.student.id,
              status: 'INVALID_CREDITS',
              courseType: 'PRE_THESIS',
            });
          }
        }
      }
    }

    this.logger.log(
      `PRE_THESIS verification complete: ${verified} verified, ${invalidCredits} invalid credits, ${notEnrolled} not enrolled, ${pendingCreditUpdate} pending credit update`,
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
      credits: number | null;
      major: string;
      program: string;
    }>,
  ): Promise<void> {
    this.logger.log(`Verifying THESIS enrollments for period ${periodId}`);

    // Create a Map for O(1) lookups
    const enrollmentMap = new Map(enrollments.map((e) => [e.studentId, e]));

    // Get all verifiable theses (including re-runs of prior uploads)
    const theses = await this.prisma.thesis.findMany({
      where: {
        periodId,
        enrollmentStatus: {
          in: [
            ThesisEnrollmentStatus.PENDING_VERIFICATION,
            ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
            ThesisEnrollmentStatus.INVALID_CREDITS,
            ThesisEnrollmentStatus.PENDING_CREDIT_UPDATE,
          ],
        },
      },
    });

    this.logger.log(
      `Found ${theses.length} PENDING_VERIFICATION theses to verify`,
    );

    let verified = 0;
    let notEnrolled = 0;
    let invalidCredits = 0;
    let pendingCreditUpdate = 0;

    // Verify each thesis
    for (const thesis of theses) {
      const enrollment = enrollmentMap.get(thesis.studentUserId);

      if (!enrollment) {
        // Student not found in EDUSoft
        await this.prisma.thesis.update({
          where: { id: thesis.id },
          data: {
            enrollmentStatus: ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
            enrollmentAdminComment:
              'Student not found in EDUSoft enrollment data',
            enrollmentVerifiedAt: new Date(),
          },
        });
        notEnrolled++;
        this.logger.log(`Student ${thesis.studentUserId} NOT_ENROLLED_EDUSOFT`);
        this.eventEmitter.emit(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE, {
          enrollmentId: thesis.id,
          studentId: thesis.studentId,
          status: 'NOT_ENROLLED_EDUSOFT',
          courseType: 'THESIS',
        });
      } else {
        // Student found in EDUSoft — check if credits are available
        const creditsVerified = enrollment.credits;

        if (creditsVerified === null) {
          // Student is enrolled but credit data is missing — admin must update manually
          await this.prisma.thesis.update({
            where: { id: thesis.id },
            data: {
              enrollmentStatus: ThesisEnrollmentStatus.PENDING_CREDIT_UPDATE,
              enrollmentAdminComment:
                'Student found in EDUSoft but credit data is not available yet. Please update credits manually.',
              enrollmentVerifiedAt: new Date(),
            },
          });
          pendingCreditUpdate++;
          this.logger.warn(
            `Student ${thesis.studentUserId} PENDING_CREDIT_UPDATE — no credit data in EDUSoft file`,
          );
          this.eventEmitter.emit(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE, {
            enrollmentId: thesis.id,
            studentId: thesis.studentId,
            status: 'PENDING_CREDIT_UPDATE',
            courseType: 'THESIS',
          });
        } else {
          // Use CreditCheckerService to validate
          try {
            const validation = await this.creditChecker.verifyStudentCredits(
              thesis.studentUserId,
              creditsVerified,
            );

            if (validation.success) {
              await this.prisma.thesis.update({
                where: { id: thesis.id },
                data: {
                  enrollmentStatus: ThesisEnrollmentStatus.VERIFIED,
                  creditsVerified,
                  enrollmentVerifiedAt: new Date(),
                },
              });
              verified++;
              this.logger.log(
                `Student ${thesis.studentUserId} VERIFIED (${creditsVerified} credits)`,
              );
              this.eventEmitter.emit(
                NOTIFICATION_EVENTS.VERIFICATION_COMPLETE,
                {
                  enrollmentId: thesis.id,
                  studentId: thesis.studentId,
                  status: 'VERIFIED',
                  courseType: 'THESIS',
                },
              );
            } else {
              await this.prisma.thesis.update({
                where: { id: thesis.id },
                data: {
                  enrollmentStatus: ThesisEnrollmentStatus.INVALID_CREDITS,
                  creditsVerified,
                  enrollmentAdminComment: validation.reason,
                  enrollmentVerifiedAt: new Date(),
                },
              });
              invalidCredits++;
              this.logger.warn(
                `Student ${thesis.studentUserId} INVALID_CREDITS: ${validation.reason}`,
              );
              this.eventEmitter.emit(
                NOTIFICATION_EVENTS.VERIFICATION_COMPLETE,
                {
                  enrollmentId: thesis.id,
                  studentId: thesis.studentId,
                  status: 'INVALID_CREDITS',
                  courseType: 'THESIS',
                },
              );
            }
          } catch (error) {
            this.logger.error(
              `Credit validation error for ${thesis.studentUserId}:`,
              error,
            );
            await this.prisma.thesis.update({
              where: { id: thesis.id },
              data: {
                enrollmentStatus: ThesisEnrollmentStatus.INVALID_CREDITS,
                creditsVerified,
                enrollmentAdminComment: `Credit validation error: ${error.message}`,
                enrollmentVerifiedAt: new Date(),
              },
            });
            invalidCredits++;
            this.eventEmitter.emit(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE, {
              enrollmentId: thesis.id,
              studentId: thesis.studentId,
              status: 'INVALID_CREDITS',
              courseType: 'THESIS',
            });
          }
        }
      }
    }

    this.logger.log(
      `THESIS verification complete: ${verified} verified, ${invalidCredits} invalid credits, ${notEnrolled} not enrolled, ${pendingCreditUpdate} pending credit update`,
    );
  }

  /**
   * Update credits for a single CourseEnrollment and re-trigger verification
   * for the linked PreThesisApplication or ThesisEnrollment.
   */
  async updateCreditsAndReverify(
    enrollmentId: string,
    credits: number,
    adminId: string,
  ) {
    const courseEnrollment = await this.prisma.courseEnrollment.findUnique({
      where: { id: enrollmentId },
    });

    if (!courseEnrollment) {
      throw new BadRequestException(
        `Course enrollment ${enrollmentId} not found`,
      );
    }

    // Validate period status
    const period = await this.prisma.period.findUnique({
      where: { id: courseEnrollment.periodId },
    });
    if (!period) {
      throw new BadRequestException(
        `Period ${courseEnrollment.periodId} not found`,
      );
    }
    assertPeriodStatus(period, ALLOWED_ENROLLMENT_STATUSES, 'update credits');

    // Update the credit value
    const updated = await this.prisma.courseEnrollment.update({
      where: { id: enrollmentId },
      data: { credits },
    });

    this.logger.log(
      `Admin ${adminId} updated credits for enrollment ${enrollmentId} (student: ${courseEnrollment.studentId}) to ${credits}`,
    );

    const summary = { updatedEnrollments: 0, status: '' };

    // Re-verify the linked TMS record(s)
    if (courseEnrollment.courseType === CourseType.PRE_THESIS) {
      const applications = await this.prisma.preThesisApplication.findMany({
        where: {
          periodId: courseEnrollment.periodId,
          student: { userId: courseEnrollment.studentId },
          status: {
            in: [
              PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
              PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
              PreThesisApplicationStatus.INVALID_CREDITS,
              PreThesisApplicationStatus.PENDING_CREDIT_UPDATE,
            ],
          },
        },
        include: { student: true },
      });

      for (const application of applications) {
        try {
          const validation = await this.creditChecker.verifyStudentCredits(
            application.student.userId,
            credits,
          );

          await this.prisma.preThesisApplication.update({
            where: { id: application.id },
            data: {
              status: validation.success
                ? PreThesisApplicationStatus.VERIFIED
                : PreThesisApplicationStatus.INVALID_CREDITS,
              creditsVerified: credits,
              adminComment: validation.success ? null : validation.reason,
              verifiedAt: new Date(),
            },
          });

          // Auto-create PreThesis on successful verification
          if (validation.success) {
            await this.prisma.preThesis.upsert({
              where: {
                periodId_studentId: {
                  periodId: application.periodId,
                  studentId: application.studentId,
                },
              },
              update: {},
              create: {
                periodId: application.periodId,
                studentId: application.studentId,
                topicId: application.topicId,
                applicationId: application.id,
              },
            });
          }

          summary.updatedEnrollments++;
          summary.status = validation.success ? 'VERIFIED' : 'INVALID_CREDITS';
          this.logger.log(
            `Re-verified pre-thesis application ${application.id}: ${summary.status}`,
          );

          this.eventEmitter.emit(NOTIFICATION_EVENTS.MANUAL_CREDIT_UPDATE, {
            applicationId: application.id,
            studentId: application.student.id,
            credits,
            resultStatus: summary.status,
            courseType: 'PRE_THESIS',
          } as ManualCreditUpdateEvent);
        } catch (error) {
          this.logger.error(
            `Re-verification error for application ${application.id}:`,
            error,
          );
        }
      }
    } else if (courseEnrollment.courseType === CourseType.THESIS) {
      const theses = await this.prisma.thesis.findMany({
        where: {
          periodId: courseEnrollment.periodId,
          studentUserId: courseEnrollment.studentId,
          enrollmentStatus: {
            in: [
              ThesisEnrollmentStatus.PENDING_VERIFICATION,
              ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
              ThesisEnrollmentStatus.INVALID_CREDITS,
              ThesisEnrollmentStatus.PENDING_CREDIT_UPDATE,
            ],
          },
        },
      });

      for (const thesis of theses) {
        try {
          const validation = await this.creditChecker.verifyStudentCredits(
            thesis.studentUserId,
            credits,
          );

          await this.prisma.thesis.update({
            where: { id: thesis.id },
            data: {
              enrollmentStatus: validation.success
                ? ThesisEnrollmentStatus.VERIFIED
                : ThesisEnrollmentStatus.INVALID_CREDITS,
              creditsVerified: credits,
              enrollmentAdminComment: validation.success
                ? null
                : validation.reason,
              enrollmentVerifiedBy: adminId,
              enrollmentVerifiedAt: new Date(),
            },
          });

          summary.updatedEnrollments++;
          summary.status = validation.success ? 'VERIFIED' : 'INVALID_CREDITS';
          this.logger.log(`Re-verified thesis ${thesis.id}: ${summary.status}`);

          this.eventEmitter.emit(NOTIFICATION_EVENTS.MANUAL_CREDIT_UPDATE, {
            enrollmentId: thesis.id,
            studentId: thesis.studentId,
            credits,
            resultStatus: summary.status,
            courseType: 'THESIS',
          } as ManualCreditUpdateEvent);
        } catch (error) {
          this.logger.error(
            `Re-verification error for thesis ${thesis.id}:`,
            error,
          );
        }
      }
    }

    return {
      courseEnrollment: updated,
      summary,
    };
  }

  async findAllBatches(
    filters: { periodId?: string; courseType?: string },
    pagination?: PaginationDto,
  ) {
    const where = {
      periodId: filters.periodId,
      courseType: filters.courseType as CourseType,
    };

    const { skip, take } = getPaginationParams(pagination);

    const [data, total] = await Promise.all([
      this.prisma.enrollmentBatch.findMany({
        where,
        orderBy: { uploadedAt: 'desc' },
        skip,
        take,
        include: {
          uploader: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.enrollmentBatch.count({ where }),
    ]);

    return {
      data,
      meta: createPaginationMeta(total, pagination),
    };
  }

  async findAllEnrollments(
    filters: {
      periodId?: string;
      courseType?: string;
      batchId?: string;
      search?: string;
      creditsFilter?: 'all' | 'no_credits' | 'has_credits';
    },
    pagination?: PaginationDto,
  ) {
    const where = {
      periodId: filters.periodId,
      courseType: filters.courseType as CourseType,
      batchId: filters.batchId,
      ...(filters.search
        ? {
            OR: [
              {
                studentId: {
                  contains: filters.search,
                  mode: 'insensitive' as const,
                },
              },
              {
                studentName: {
                  contains: filters.search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
      ...(filters.creditsFilter === 'no_credits'
        ? { credits: null }
        : filters.creditsFilter === 'has_credits'
          ? { credits: { not: null } }
          : {}),
    };

    const { skip, take } = getPaginationParams(pagination);
    const orderBy = getSortParams(
      pagination,
      ['studentId', 'studentName', 'credits', 'createdAt'],
      'studentId',
      'asc',
    );

    const [data, total] = await Promise.all([
      this.prisma.courseEnrollment.findMany({
        where,
        orderBy,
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

  async bulkDelete(ids: string[]) {
    const result = await this.prisma.courseEnrollment.deleteMany({
      where: { id: { in: ids } },
    });
    return { deleted: result.count };
  }

  async bulkUpdateCredits(ids: string[], credits: number, adminId: string) {
    // Get all enrollments first for re-verification
    const enrollments = await this.prisma.courseEnrollment.findMany({
      where: { id: { in: ids } },
    });

    // Update credits
    await this.prisma.courseEnrollment.updateMany({
      where: { id: { in: ids } },
      data: { credits },
    });

    // Re-verify each enrollment's linked records
    let reverifiedCount = 0;
    for (const enrollment of enrollments) {
      try {
        if (enrollment.courseType === CourseType.PRE_THESIS) {
          const applications = await this.prisma.preThesisApplication.findMany({
            where: {
              periodId: enrollment.periodId,
              student: { userId: enrollment.studentId },
              status: {
                in: [
                  PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
                  PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
                  PreThesisApplicationStatus.INVALID_CREDITS,
                  PreThesisApplicationStatus.PENDING_CREDIT_UPDATE,
                ],
              },
            },
            include: { student: true },
          });

          for (const application of applications) {
            const validation = await this.creditChecker.verifyStudentCredits(
              application.student.userId,
              credits,
            );
            await this.prisma.preThesisApplication.update({
              where: { id: application.id },
              data: {
                status: validation.success
                  ? PreThesisApplicationStatus.VERIFIED
                  : PreThesisApplicationStatus.INVALID_CREDITS,
                creditsVerified: credits,
                adminComment: validation.success ? null : validation.reason,
                verifiedAt: new Date(),
              },
            });

            // Auto-create PreThesis on successful verification
            if (validation.success) {
              await this.prisma.preThesis.upsert({
                where: {
                  periodId_studentId: {
                    periodId: application.periodId,
                    studentId: application.studentId,
                  },
                },
                update: {},
                create: {
                  periodId: application.periodId,
                  studentId: application.studentId,
                  topicId: application.topicId,
                  applicationId: application.id,
                },
              });
            }

            reverifiedCount++;
          }
        } else if (enrollment.courseType === CourseType.THESIS) {
          const theses = await this.prisma.thesis.findMany({
            where: {
              periodId: enrollment.periodId,
              studentUserId: enrollment.studentId,
              enrollmentStatus: {
                in: [
                  ThesisEnrollmentStatus.PENDING_VERIFICATION,
                  ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
                  ThesisEnrollmentStatus.INVALID_CREDITS,
                  ThesisEnrollmentStatus.PENDING_CREDIT_UPDATE,
                ],
              },
            },
          });

          for (const thesis of theses) {
            const validation = await this.creditChecker.verifyStudentCredits(
              thesis.studentUserId,
              credits,
            );
            await this.prisma.thesis.update({
              where: { id: thesis.id },
              data: {
                enrollmentStatus: validation.success
                  ? ThesisEnrollmentStatus.VERIFIED
                  : ThesisEnrollmentStatus.INVALID_CREDITS,
                creditsVerified: credits,
                enrollmentAdminComment: validation.success
                  ? null
                  : validation.reason,
                enrollmentVerifiedBy: adminId,
                enrollmentVerifiedAt: new Date(),
              },
            });
            reverifiedCount++;
          }
        }
      } catch (error) {
        this.logger.error(
          `Bulk credit re-verification error for enrollment ${enrollment.id}:`,
          error,
        );
      }
    }

    return { updated: enrollments.length, reverified: reverifiedCount };
  }

  async exportEnrollments(filters: {
    periodId?: string;
    courseType?: string;
    search?: string;
    creditsFilter?: 'all' | 'no_credits' | 'has_credits';
  }) {
    const where = {
      periodId: filters.periodId,
      courseType: filters.courseType as CourseType,
      ...(filters.search
        ? {
            OR: [
              {
                studentId: {
                  contains: filters.search,
                  mode: 'insensitive' as const,
                },
              },
              {
                studentName: {
                  contains: filters.search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
      ...(filters.creditsFilter === 'no_credits'
        ? { credits: null }
        : filters.creditsFilter === 'has_credits'
          ? { credits: { not: null } }
          : {}),
    };

    return this.prisma.courseEnrollment.findMany({
      where,
      orderBy: { studentId: 'asc' },
    });
  }
}
