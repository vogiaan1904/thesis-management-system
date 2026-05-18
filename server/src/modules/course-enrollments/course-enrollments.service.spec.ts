import { Test, TestingModule } from '@nestjs/testing';
import type { Express } from 'express';
import { BadRequestException } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bull';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CourseEnrollmentsService } from './course-enrollments.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { CreditCheckerService } from '../../shared/services/credit-checker.service';
import { CourseEnrollmentsGateway } from './course-enrollments.gateway';
import { VerificationDiscrepanciesService } from '../verification-discrepancies/verification-discrepancies.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import { BatchStatus, CourseType } from '@prisma/client';

jest.mock('xlsx', () => ({
  read: jest.fn(),
  utils: {
    sheet_to_json: jest.fn(),
  },
}));

describe('CourseEnrollmentsService', () => {
  let service: CourseEnrollmentsService;
  let prisma: MockPrismaService;
  let minioService: { uploadFile: jest.Mock };
  let creditChecker: { verifyStudentCredits: jest.Mock };
  let enrollmentQueue: { add: jest.Mock };
  let gateway: {
    notifyBatchCompleted: jest.Mock;
  };
  let eventEmitter: { emit: jest.Mock };
  let verificationDiscrepanciesService: {
    detectDiscrepancies: jest.Mock;
  };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    minioService = {
      uploadFile: jest.fn().mockResolvedValue(undefined),
      BUCKETS: {
        ENROLLMENT_FILES: 'enrollment-files',
        THESIS_REGISTRATION_FORMS: 'thesis-registration-forms',
        TRANSCRIPTS: 'transcripts',
        REPORTS: 'reports',
        VERIFICATION_FILES: 'verification-files',
      },
    } as any;
    creditChecker = {
      verifyStudentCredits: jest.fn(),
    };
    enrollmentQueue = {
      add: jest.fn().mockResolvedValue(undefined),
    };
    gateway = {
      notifyBatchCompleted: jest.fn(),
    };
    eventEmitter = {
      emit: jest.fn(),
    };
    verificationDiscrepanciesService = {
      detectDiscrepancies: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CourseEnrollmentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: StorageService, useValue: minioService },
        { provide: CreditCheckerService, useValue: creditChecker },
        {
          provide: getQueueToken('enrollment-queue'),
          useValue: enrollmentQueue,
        },
        { provide: CourseEnrollmentsGateway, useValue: gateway },
        { provide: EventEmitter2, useValue: eventEmitter },
        {
          provide: VerificationDiscrepanciesService,
          useValue: verificationDiscrepanciesService,
        },
      ],
    }).compile();

    service = module.get<CourseEnrollmentsService>(CourseEnrollmentsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ─── Helper factories ──────────────────────────────────────────────

  const makeMockFile = (
    overrides?: Partial<Express.Multer.File>,
  ): Express.Multer.File =>
    ({
      originalname: 'enrollments.xlsx',
      mimetype:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from('fake-excel-data'),
      size: 1024,
      ...overrides,
    }) as Express.Multer.File;

  const makePeriod = (overrides?: Record<string, unknown>) => ({
    id: 'period-1',
    code: 'SEM2-2525',
    status: 'REVIEW',
    ...overrides,
  });

  const makeBatch = (overrides?: Record<string, unknown>) => ({
    id: 'batch-1',
    periodId: 'period-1',
    courseType: CourseType.PRE_THESIS,
    fileName: 'enrollments.xlsx',
    fileUrl: 'period-1/PRE_THESIS/123_enrollments.xlsx',
    uploadedBy: 'admin-1',
    totalStudents: 0,
    status: BatchStatus.PENDING,
    uploadedAt: new Date(),
    processedAt: null,
    ...overrides,
  });

  const makeCourseEnrollment = (overrides?: Record<string, unknown>) => ({
    id: 'enrollment-1',
    periodId: 'period-1',
    courseType: CourseType.PRE_THESIS,
    studentId: 'ITCSIU22001',
    studentName: 'Nguyen Van A',
    credits: 100,
    major: '',
    program: '',
    batchId: 'batch-1',
    ...overrides,
  });

  // ─── uploadExcel ───────────────────────────────────────────────────

  describe('uploadExcel', () => {
    const periodId = 'period-1';
    const courseType = CourseType.PRE_THESIS;
    const uploadedBy = 'admin-1';

    it('should throw BadRequestException if a batch is already PROCESSING', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(
        makeBatch({ status: BatchStatus.PROCESSING }),
      );

      await expect(
        service.uploadExcel(makeMockFile(), periodId, courseType, uploadedBy),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.uploadExcel(makeMockFile(), periodId, courseType, uploadedBy),
      ).rejects.toThrow(
        'Another Excel file is currently being processed. Please wait.',
      );
    });

    it('should throw BadRequestException if period is not found', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(
        service.uploadExcel(makeMockFile(), periodId, courseType, uploadedBy),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.uploadExcel(makeMockFile(), periodId, courseType, uploadedBy),
      ).rejects.toThrow(`Period ${periodId} not found`);
    });

    it('should allow upload when period status is REGISTRATION', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'REGISTRATION' }),
      );
      const batch = makeBatch();
      prisma.enrollmentBatch.create.mockResolvedValue(batch);

      const result = await service.uploadExcel(
        makeMockFile(),
        periodId,
        courseType,
        uploadedBy,
      );

      expect(result).toEqual(
        expect.objectContaining({
          batchId: batch.id,
        }),
      );
    });

    it('should throw BadRequestException if period status is PLANNING', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'PLANNING' }),
      );

      await expect(
        service.uploadExcel(makeMockFile(), periodId, courseType, uploadedBy),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if period status is ARCHIVED', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'ARCHIVED' }),
      );

      await expect(
        service.uploadExcel(makeMockFile(), periodId, courseType, uploadedBy),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if period status is EXECUTION', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'EXECUTION' }),
      );

      await expect(
        service.uploadExcel(makeMockFile(), periodId, courseType, uploadedBy),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow upload when period status is REVIEW', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'REVIEW' }),
      );
      const batch = makeBatch();
      prisma.enrollmentBatch.create.mockResolvedValue(batch);

      const result = await service.uploadExcel(
        makeMockFile(),
        periodId,
        courseType,
        uploadedBy,
      );

      expect(result).toEqual(
        expect.objectContaining({
          batchId: batch.id,
          message: 'Excel file uploaded successfully. Processing started.',
        }),
      );
    });

    it('should allow upload when period status is VERIFICATION', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'VERIFICATION' }),
      );
      const batch = makeBatch();
      prisma.enrollmentBatch.create.mockResolvedValue(batch);

      const result = await service.uploadExcel(
        makeMockFile(),
        periodId,
        courseType,
        uploadedBy,
      );

      expect(result).toEqual(
        expect.objectContaining({
          batchId: batch.id,
        }),
      );
    });

    it('should upload file to MinIO with correct bucket and path', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(makePeriod());
      const batch = makeBatch();
      prisma.enrollmentBatch.create.mockResolvedValue(batch);
      const file = makeMockFile();

      await service.uploadExcel(file, periodId, courseType, uploadedBy);

      expect(minioService.uploadFile).toHaveBeenCalledWith(
        'enrollment-files',
        expect.stringContaining(`${periodId}/${courseType}/`),
        file.buffer,
        { 'Content-Type': file.mimetype },
      );
    });

    it('should create an EnrollmentBatch record with PENDING status', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(makePeriod());
      const batch = makeBatch();
      prisma.enrollmentBatch.create.mockResolvedValue(batch);

      await service.uploadExcel(
        makeMockFile(),
        periodId,
        courseType,
        uploadedBy,
      );

      expect(prisma.enrollmentBatch.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          periodId,
          courseType,
          fileName: 'enrollments.xlsx',
          uploadedBy,
          totalStudents: 0,
          status: BatchStatus.PENDING,
        }),
      });
    });

    it('should queue a processing job with correct data', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(makePeriod());
      const batch = makeBatch();
      prisma.enrollmentBatch.create.mockResolvedValue(batch);

      await service.uploadExcel(
        makeMockFile(),
        periodId,
        courseType,
        uploadedBy,
      );

      expect(enrollmentQueue.add).toHaveBeenCalledWith(
        'process-enrollment-excel',
        expect.objectContaining({
          batchId: batch.id,
          fileUrl: expect.any(String),
        }),
      );
    });

    it('should return batchId and success message', async () => {
      prisma.enrollmentBatch.findFirst.mockResolvedValue(null);
      prisma.period.findUnique.mockResolvedValue(makePeriod());
      const batch = makeBatch({ id: 'new-batch-123' });
      prisma.enrollmentBatch.create.mockResolvedValue(batch);

      const result = await service.uploadExcel(
        makeMockFile(),
        periodId,
        courseType,
        uploadedBy,
      );

      expect(result).toEqual({
        batchId: 'new-batch-123',
        message: 'Excel file uploaded successfully. Processing started.',
      });
    });
  });

  // ─── findAllBatches (getBatches) ───────────────────────────────────

  describe('findAllBatches', () => {
    it('should return batches with pagination meta', async () => {
      const batches = [
        makeBatch({ id: 'batch-1' }),
        makeBatch({ id: 'batch-2' }),
      ];
      prisma.enrollmentBatch.findMany.mockResolvedValue(batches);
      prisma.enrollmentBatch.count.mockResolvedValue(2);

      const result = await service.findAllBatches({ periodId: 'period-1' }, {
        page: 1,
        limit: 10,
      } as any);

      expect(result.data).toHaveLength(2);
      expect(result.meta).toEqual(
        expect.objectContaining({
          total: 2,
          page: 1,
          limit: 10,
          totalPages: 1,
        }),
      );
    });

    it('should pass correct filters to prisma query', async () => {
      prisma.enrollmentBatch.findMany.mockResolvedValue([]);
      prisma.enrollmentBatch.count.mockResolvedValue(0);

      await service.findAllBatches({
        periodId: 'period-1',
        courseType: 'PRE_THESIS',
      });

      expect(prisma.enrollmentBatch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            periodId: 'period-1',
            courseType: 'PRE_THESIS',
          },
          orderBy: { uploadedAt: 'desc' },
        }),
      );
    });

    it('should use default pagination when not provided', async () => {
      prisma.enrollmentBatch.findMany.mockResolvedValue([]);
      prisma.enrollmentBatch.count.mockResolvedValue(0);

      const result = await service.findAllBatches({});

      expect(result.meta).toEqual(
        expect.objectContaining({
          page: 1,
          limit: 10,
        }),
      );
      expect(prisma.enrollmentBatch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 10,
        }),
      );
    });

    it('should calculate correct skip for page 2', async () => {
      prisma.enrollmentBatch.findMany.mockResolvedValue([]);
      prisma.enrollmentBatch.count.mockResolvedValue(15);

      const result = await service.findAllBatches({}, {
        page: 2,
        limit: 5,
      } as any);

      expect(prisma.enrollmentBatch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 5,
          take: 5,
        }),
      );
      expect(result.meta).toEqual(
        expect.objectContaining({
          total: 15,
          page: 2,
          limit: 5,
          totalPages: 3,
        }),
      );
    });

    it('should include uploader select in the query', async () => {
      prisma.enrollmentBatch.findMany.mockResolvedValue([]);
      prisma.enrollmentBatch.count.mockResolvedValue(0);

      await service.findAllBatches({});

      expect(prisma.enrollmentBatch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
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
      );
    });

    it('should return empty data when no batches exist', async () => {
      prisma.enrollmentBatch.findMany.mockResolvedValue([]);
      prisma.enrollmentBatch.count.mockResolvedValue(0);

      const result = await service.findAllBatches({ periodId: 'non-existent' });

      expect(result.data).toEqual([]);
      expect(result.meta.total).toBe(0);
      expect(result.meta.totalPages).toBe(0);
    });
  });

  // ─── findAllEnrollments (getEnrollments) ───────────────────────────

  describe('findAllEnrollments', () => {
    it('should return enrollments with pagination meta', async () => {
      const enrollments = [
        makeCourseEnrollment({ id: 'e1' }),
        makeCourseEnrollment({ id: 'e2' }),
      ];
      prisma.courseEnrollment.findMany.mockResolvedValue(enrollments);
      prisma.courseEnrollment.count.mockResolvedValue(2);

      const result = await service.findAllEnrollments(
        { periodId: 'period-1' },
        { page: 1, limit: 10 } as any,
      );

      expect(result.data).toHaveLength(2);
      expect(result.meta).toEqual(
        expect.objectContaining({
          total: 2,
          page: 1,
          limit: 10,
        }),
      );
    });

    it('should pass periodId filter to prisma', async () => {
      prisma.courseEnrollment.findMany.mockResolvedValue([]);
      prisma.courseEnrollment.count.mockResolvedValue(0);

      await service.findAllEnrollments({ periodId: 'period-1' });

      expect(prisma.courseEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            periodId: 'period-1',
          }),
        }),
      );
    });

    it('should pass courseType filter to prisma', async () => {
      prisma.courseEnrollment.findMany.mockResolvedValue([]);
      prisma.courseEnrollment.count.mockResolvedValue(0);

      await service.findAllEnrollments({ courseType: 'THESIS' });

      expect(prisma.courseEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            courseType: 'THESIS',
          }),
        }),
      );
    });

    it('should pass batchId filter to prisma', async () => {
      prisma.courseEnrollment.findMany.mockResolvedValue([]);
      prisma.courseEnrollment.count.mockResolvedValue(0);

      await service.findAllEnrollments({ batchId: 'batch-1' });

      expect(prisma.courseEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            batchId: 'batch-1',
          }),
        }),
      );
    });

    it('should order by studentId ascending', async () => {
      prisma.courseEnrollment.findMany.mockResolvedValue([]);
      prisma.courseEnrollment.count.mockResolvedValue(0);

      await service.findAllEnrollments({});

      expect(prisma.courseEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { studentId: 'asc' },
        }),
      );
    });

    it('should use default pagination when not provided', async () => {
      prisma.courseEnrollment.findMany.mockResolvedValue([]);
      prisma.courseEnrollment.count.mockResolvedValue(0);

      const result = await service.findAllEnrollments({});

      expect(result.meta).toEqual(
        expect.objectContaining({
          page: 1,
          limit: 10,
        }),
      );
    });

    it('should handle multiple filters simultaneously', async () => {
      prisma.courseEnrollment.findMany.mockResolvedValue([]);
      prisma.courseEnrollment.count.mockResolvedValue(0);

      await service.findAllEnrollments({
        periodId: 'period-1',
        courseType: 'PRE_THESIS',
        batchId: 'batch-1',
      });

      expect(prisma.courseEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            periodId: 'period-1',
            courseType: 'PRE_THESIS',
            batchId: 'batch-1',
          },
        }),
      );
    });
  });

  // ─── updateCreditsAndReverify ──────────────────────────────────────

  describe('updateCreditsAndReverify', () => {
    const enrollmentId = 'enrollment-1';
    const adminId = 'admin-1';
    const credits = 110;

    describe('error cases', () => {
      it('should throw BadRequestException if enrollment is not found', async () => {
        prisma.courseEnrollment.findUnique.mockResolvedValue(null);

        await expect(
          service.updateCreditsAndReverify(enrollmentId, credits, adminId),
        ).rejects.toThrow(BadRequestException);

        await expect(
          service.updateCreditsAndReverify(enrollmentId, credits, adminId),
        ).rejects.toThrow(`Course enrollment ${enrollmentId} not found`);
      });

      it('should throw BadRequestException if period is not found', async () => {
        prisma.courseEnrollment.findUnique.mockResolvedValue(
          makeCourseEnrollment(),
        );
        prisma.period.findUnique.mockResolvedValue(null);

        await expect(
          service.updateCreditsAndReverify(enrollmentId, credits, adminId),
        ).rejects.toThrow(BadRequestException);
      });

      it('should throw BadRequestException if period status is EXECUTION', async () => {
        prisma.courseEnrollment.findUnique.mockResolvedValue(
          makeCourseEnrollment(),
        );
        prisma.period.findUnique.mockResolvedValue(
          makePeriod({ status: 'EXECUTION' }),
        );

        await expect(
          service.updateCreditsAndReverify(enrollmentId, credits, adminId),
        ).rejects.toThrow(BadRequestException);
      });

      it('should throw BadRequestException if period is ARCHIVED', async () => {
        prisma.courseEnrollment.findUnique.mockResolvedValue(
          makeCourseEnrollment(),
        );
        prisma.period.findUnique.mockResolvedValue(
          makePeriod({ status: 'ARCHIVED' }),
        );

        await expect(
          service.updateCreditsAndReverify(enrollmentId, credits, adminId),
        ).rejects.toThrow(BadRequestException);
      });
    });

    describe('PRE_THESIS re-verification', () => {
      beforeEach(() => {
        prisma.courseEnrollment.findUnique.mockResolvedValue(
          makeCourseEnrollment({
            courseType: CourseType.PRE_THESIS,
            studentId: 'ITCSIU22001',
          }),
        );
        prisma.period.findUnique.mockResolvedValue(makePeriod());
        prisma.courseEnrollment.update.mockResolvedValue(
          makeCourseEnrollment({ credits }),
        );
      });

      it('should update credits and re-verify linked pre-thesis application as VERIFIED', async () => {
        const application = {
          id: 'app-1',
          periodId: 'period-1',
          student: { id: 'student-uuid-1', userId: 'ITCSIU22001' },
          status: 'PENDING_CREDIT_UPDATE',
        };
        prisma.preThesisApplication.findMany.mockResolvedValue([application]);
        prisma.preThesisApplication.update.mockResolvedValue({
          ...application,
          status: 'VERIFIED',
        });
        creditChecker.verifyStudentCredits.mockResolvedValue({
          success: true,
        });

        const result = await service.updateCreditsAndReverify(
          enrollmentId,
          credits,
          adminId,
        );

        expect(prisma.courseEnrollment.update).toHaveBeenCalledWith({
          where: { id: enrollmentId },
          data: { credits },
        });
        expect(creditChecker.verifyStudentCredits).toHaveBeenCalledWith(
          'ITCSIU22001',
          credits,
        );
        expect(prisma.preThesisApplication.update).toHaveBeenCalledWith({
          where: { id: 'app-1' },
          data: expect.objectContaining({
            status: 'VERIFIED',
            creditsVerified: credits,
            adminComment: null,
          }),
        });
        expect(result.summary).toEqual(
          expect.objectContaining({
            updatedEnrollments: 1,
            status: 'VERIFIED',
          }),
        );
      });

      it('should re-verify linked pre-thesis application as INVALID_CREDITS when credits insufficient', async () => {
        const application = {
          id: 'app-1',
          periodId: 'period-1',
          student: { id: 'student-uuid-1', userId: 'ITCSIU22001' },
          status: 'PENDING_CREDIT_UPDATE',
        };
        prisma.preThesisApplication.findMany.mockResolvedValue([application]);
        prisma.preThesisApplication.update.mockResolvedValue({
          ...application,
          status: 'INVALID_CREDITS',
        });
        creditChecker.verifyStudentCredits.mockResolvedValue({
          success: false,
          reason: 'Insufficient credits: 50 < 105 required',
        });

        const result = await service.updateCreditsAndReverify(
          enrollmentId,
          50,
          adminId,
        );

        expect(prisma.preThesisApplication.update).toHaveBeenCalledWith({
          where: { id: 'app-1' },
          data: expect.objectContaining({
            status: 'INVALID_CREDITS',
            creditsVerified: 50,
            adminComment: 'Insufficient credits: 50 < 105 required',
          }),
        });
        expect(result.summary).toEqual(
          expect.objectContaining({
            updatedEnrollments: 1,
            status: 'INVALID_CREDITS',
          }),
        );
      });

      it('should emit MANUAL_CREDIT_UPDATE event for pre-thesis', async () => {
        const application = {
          id: 'app-1',
          periodId: 'period-1',
          student: { id: 'student-uuid-1', userId: 'ITCSIU22001' },
          status: 'PENDING_CREDIT_UPDATE',
        };
        prisma.preThesisApplication.findMany.mockResolvedValue([application]);
        prisma.preThesisApplication.update.mockResolvedValue({
          ...application,
          status: 'VERIFIED',
        });
        creditChecker.verifyStudentCredits.mockResolvedValue({
          success: true,
        });

        await service.updateCreditsAndReverify(enrollmentId, credits, adminId);

        expect(eventEmitter.emit).toHaveBeenCalledWith(
          NOTIFICATION_EVENTS.MANUAL_CREDIT_UPDATE,
          expect.objectContaining({
            applicationId: 'app-1',
            studentId: 'student-uuid-1',
            credits,
            resultStatus: 'VERIFIED',
            courseType: 'PRE_THESIS',
          }),
        );
      });

      it('should return empty summary when no linked pre-thesis application is found', async () => {
        prisma.preThesisApplication.findMany.mockResolvedValue([]);

        const result = await service.updateCreditsAndReverify(
          enrollmentId,
          credits,
          adminId,
        );

        expect(creditChecker.verifyStudentCredits).not.toHaveBeenCalled();
        expect(result.summary).toEqual(
          expect.objectContaining({
            updatedEnrollments: 0,
            status: '',
          }),
        );
      });

      it('should still update course enrollment credits even when no linked application found', async () => {
        prisma.preThesisApplication.findMany.mockResolvedValue([]);

        await service.updateCreditsAndReverify(enrollmentId, credits, adminId);

        expect(prisma.courseEnrollment.update).toHaveBeenCalledWith({
          where: { id: enrollmentId },
          data: { credits },
        });
      });
    });

    describe('THESIS re-verification', () => {
      beforeEach(() => {
        prisma.courseEnrollment.findUnique.mockResolvedValue(
          makeCourseEnrollment({
            courseType: CourseType.THESIS,
            studentId: 'ITCSIU22002',
          }),
        );
        prisma.period.findUnique.mockResolvedValue(makePeriod());
        prisma.courseEnrollment.update.mockResolvedValue(
          makeCourseEnrollment({
            courseType: CourseType.THESIS,
            credits,
          }),
        );
      });

      it('should update credits and re-verify linked thesis as VERIFIED', async () => {
        const thesis = {
          id: 'thesis-1',
          periodId: 'period-1',
          studentId: 'student-uuid-2',
          studentUserId: 'ITCSIU22002',
          enrollmentStatus: 'PENDING_CREDIT_UPDATE',
        };
        prisma.thesis.findMany.mockResolvedValue([thesis]);
        prisma.thesis.update.mockResolvedValue({
          ...thesis,
          enrollmentStatus: 'VERIFIED',
        });
        creditChecker.verifyStudentCredits.mockResolvedValue({
          success: true,
        });

        const result = await service.updateCreditsAndReverify(
          enrollmentId,
          credits,
          adminId,
        );

        expect(creditChecker.verifyStudentCredits).toHaveBeenCalledWith(
          'ITCSIU22002',
          credits,
        );
        expect(prisma.thesis.update).toHaveBeenCalledWith({
          where: { id: 'thesis-1' },
          data: expect.objectContaining({
            enrollmentStatus: 'VERIFIED',
            creditsVerified: credits,
            enrollmentAdminComment: null,
            enrollmentVerifiedBy: adminId,
          }),
        });
        expect(result.summary).toEqual(
          expect.objectContaining({
            updatedEnrollments: 1,
            status: 'VERIFIED',
          }),
        );
      });

      it('should re-verify linked thesis as INVALID_CREDITS when credits insufficient', async () => {
        const thesis = {
          id: 'thesis-1',
          periodId: 'period-1',
          studentId: 'student-uuid-2',
          studentUserId: 'ITCSIU22002',
          enrollmentStatus: 'PENDING_VERIFICATION',
        };
        prisma.thesis.findMany.mockResolvedValue([thesis]);
        prisma.thesis.update.mockResolvedValue({
          ...thesis,
          enrollmentStatus: 'INVALID_CREDITS',
        });
        creditChecker.verifyStudentCredits.mockResolvedValue({
          success: false,
          reason: 'Credits too low',
        });

        const result = await service.updateCreditsAndReverify(
          enrollmentId,
          30,
          adminId,
        );

        expect(prisma.thesis.update).toHaveBeenCalledWith({
          where: { id: 'thesis-1' },
          data: expect.objectContaining({
            enrollmentStatus: 'INVALID_CREDITS',
            creditsVerified: 30,
            enrollmentAdminComment: 'Credits too low',
          }),
        });
        expect(result.summary).toEqual(
          expect.objectContaining({
            updatedEnrollments: 1,
            status: 'INVALID_CREDITS',
          }),
        );
      });

      it('should emit MANUAL_CREDIT_UPDATE event for thesis', async () => {
        const thesis = {
          id: 'thesis-1',
          periodId: 'period-1',
          studentId: 'student-uuid-2',
          studentUserId: 'ITCSIU22002',
          enrollmentStatus: 'PENDING_CREDIT_UPDATE',
        };
        prisma.thesis.findMany.mockResolvedValue([thesis]);
        prisma.thesis.update.mockResolvedValue({
          ...thesis,
          enrollmentStatus: 'VERIFIED',
        });
        creditChecker.verifyStudentCredits.mockResolvedValue({
          success: true,
        });

        await service.updateCreditsAndReverify(enrollmentId, credits, adminId);

        expect(eventEmitter.emit).toHaveBeenCalledWith(
          NOTIFICATION_EVENTS.MANUAL_CREDIT_UPDATE,
          expect.objectContaining({
            enrollmentId: 'thesis-1',
            studentId: 'student-uuid-2',
            credits,
            resultStatus: 'VERIFIED',
            courseType: 'THESIS',
          }),
        );
      });

      it('should return empty summary when no linked thesis is found', async () => {
        prisma.thesis.findMany.mockResolvedValue([]);

        const result = await service.updateCreditsAndReverify(
          enrollmentId,
          credits,
          adminId,
        );

        expect(creditChecker.verifyStudentCredits).not.toHaveBeenCalled();
        expect(result.summary).toEqual(
          expect.objectContaining({
            updatedEnrollments: 0,
            status: '',
          }),
        );
      });

      it('should set enrollmentVerifiedBy to adminId on thesis update', async () => {
        const thesis = {
          id: 'thesis-1',
          periodId: 'period-1',
          studentId: 'student-uuid-2',
          studentUserId: 'ITCSIU22002',
          enrollmentStatus: 'PENDING_CREDIT_UPDATE',
        };
        prisma.thesis.findMany.mockResolvedValue([thesis]);
        prisma.thesis.update.mockResolvedValue({
          ...thesis,
          enrollmentStatus: 'VERIFIED',
        });
        creditChecker.verifyStudentCredits.mockResolvedValue({
          success: true,
        });

        await service.updateCreditsAndReverify(enrollmentId, credits, adminId);

        expect(prisma.thesis.update).toHaveBeenCalledWith({
          where: { id: 'thesis-1' },
          data: expect.objectContaining({
            enrollmentVerifiedBy: adminId,
          }),
        });
      });
    });

    describe('credit update with null credits edge case', () => {
      it('should pass the provided credits value (even 0) to courseEnrollment update', async () => {
        prisma.courseEnrollment.findUnique.mockResolvedValue(
          makeCourseEnrollment({
            courseType: CourseType.PRE_THESIS,
          }),
        );
        prisma.period.findUnique.mockResolvedValue(makePeriod());
        prisma.courseEnrollment.update.mockResolvedValue(
          makeCourseEnrollment({ credits: 0 }),
        );
        prisma.preThesisApplication.findMany.mockResolvedValue([]);

        await service.updateCreditsAndReverify(enrollmentId, 0, adminId);

        expect(prisma.courseEnrollment.update).toHaveBeenCalledWith({
          where: { id: enrollmentId },
          data: { credits: 0 },
        });
      });
    });

    describe('re-verification error handling', () => {
      it('should not throw if creditChecker throws during pre-thesis re-verification', async () => {
        prisma.courseEnrollment.findUnique.mockResolvedValue(
          makeCourseEnrollment({
            courseType: CourseType.PRE_THESIS,
          }),
        );
        prisma.period.findUnique.mockResolvedValue(makePeriod());
        prisma.courseEnrollment.update.mockResolvedValue(
          makeCourseEnrollment({ credits }),
        );
        const application = {
          id: 'app-1',
          periodId: 'period-1',
          student: { id: 'student-uuid-1', userId: 'ITCSIU22001' },
          status: 'PENDING_CREDIT_UPDATE',
        };
        prisma.preThesisApplication.findMany.mockResolvedValue([application]);
        creditChecker.verifyStudentCredits.mockRejectedValue(
          new Error('External service error'),
        );

        // Should not throw — error is caught internally
        const result = await service.updateCreditsAndReverify(
          enrollmentId,
          credits,
          adminId,
        );

        expect(result.summary).toEqual(
          expect.objectContaining({
            updatedEnrollments: 0,
            status: '',
          }),
        );
      });

      it('should not throw if creditChecker throws during thesis re-verification', async () => {
        prisma.courseEnrollment.findUnique.mockResolvedValue(
          makeCourseEnrollment({
            courseType: CourseType.THESIS,
          }),
        );
        prisma.period.findUnique.mockResolvedValue(makePeriod());
        prisma.courseEnrollment.update.mockResolvedValue(
          makeCourseEnrollment({
            courseType: CourseType.THESIS,
            credits,
          }),
        );
        const thesis = {
          id: 'thesis-1',
          periodId: 'period-1',
          studentId: 'student-uuid-2',
          studentUserId: 'ITCSIU22002',
          enrollmentStatus: 'PENDING_CREDIT_UPDATE',
        };
        prisma.thesis.findMany.mockResolvedValue([thesis]);
        creditChecker.verifyStudentCredits.mockRejectedValue(
          new Error('External service error'),
        );

        // Should not throw — error is caught internally
        const result = await service.updateCreditsAndReverify(
          enrollmentId,
          credits,
          adminId,
        );

        expect(result.summary).toEqual(
          expect.objectContaining({
            updatedEnrollments: 0,
            status: '',
          }),
        );
      });
    });

    describe('return value structure', () => {
      it('should return courseEnrollment and summary object', async () => {
        const updatedEnrollment = makeCourseEnrollment({ credits });
        prisma.courseEnrollment.findUnique.mockResolvedValue(
          makeCourseEnrollment({
            courseType: CourseType.PRE_THESIS,
          }),
        );
        prisma.period.findUnique.mockResolvedValue(makePeriod());
        prisma.courseEnrollment.update.mockResolvedValue(updatedEnrollment);
        prisma.preThesisApplication.findMany.mockResolvedValue([]);

        const result = await service.updateCreditsAndReverify(
          enrollmentId,
          credits,
          adminId,
        );

        expect(result).toHaveProperty('courseEnrollment');
        expect(result).toHaveProperty('summary');
        expect(result.courseEnrollment).toEqual(updatedEnrollment);
        expect(result.summary).toHaveProperty('updatedEnrollments');
        expect(result.summary).toHaveProperty('status');
      });
    });
  });
});
