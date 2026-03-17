import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ThesisEnrollmentStatus } from '@prisma/client';
import { ThesisEnrollmentsService } from './thesis-enrollments.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import { EnrollmentFilterDto } from './dto/enrollment-filter.dto';

describe('ThesisEnrollmentsService', () => {
  let service: ThesisEnrollmentsService;
  let prisma: MockPrismaService;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ThesisEnrollmentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<ThesisEnrollmentsService>(ThesisEnrollmentsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // findAll
  // ---------------------------------------------------------------------------
  describe('findAll', () => {
    const mockEnrollments = [
      { id: 'enroll-1', studentId: 'student-1', periodId: 'period-1' },
      { id: 'enroll-2', studentId: 'student-2', periodId: 'period-1' },
    ];

    it('should return paginated enrollments with no filters', async () => {
      prisma.thesisEnrollment.findMany.mockResolvedValue(mockEnrollments);
      prisma.thesisEnrollment.count.mockResolvedValue(2);

      const result = await service.findAll();

      expect(result).toEqual({
        data: mockEnrollments,
        meta: expect.objectContaining({
          total: 2,
          page: 1,
          limit: 10,
        }),
      });
      expect(prisma.thesisEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
          skip: 0,
          take: 10,
        }),
      );
      expect(prisma.thesisEnrollment.count).toHaveBeenCalledWith({
        where: {},
      });
    });

    it('should apply periodId filter', async () => {
      prisma.thesisEnrollment.findMany.mockResolvedValue([mockEnrollments[0]]);
      prisma.thesisEnrollment.count.mockResolvedValue(1);

      await service.findAll({ periodId: 'period-1' } as EnrollmentFilterDto);

      expect(prisma.thesisEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { periodId: 'period-1' },
        }),
      );
    });

    it('should apply status filter', async () => {
      prisma.thesisEnrollment.findMany.mockResolvedValue([]);
      prisma.thesisEnrollment.count.mockResolvedValue(0);

      await service.findAll({
        status: ThesisEnrollmentStatus.VERIFIED,
      } as any);

      expect(prisma.thesisEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: ThesisEnrollmentStatus.VERIFIED },
        }),
      );
    });

    it('should apply studentId filter', async () => {
      prisma.thesisEnrollment.findMany.mockResolvedValue([]);
      prisma.thesisEnrollment.count.mockResolvedValue(0);

      await service.findAll({ studentId: 'student-1' } as any);

      expect(prisma.thesisEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { studentId: 'student-1' },
        }),
      );
    });

    it('should apply multiple filters simultaneously', async () => {
      prisma.thesisEnrollment.findMany.mockResolvedValue([]);
      prisma.thesisEnrollment.count.mockResolvedValue(0);

      await service.findAll({
        periodId: 'period-1',
        status: ThesisEnrollmentStatus.PENDING_VERIFICATION,
        studentId: 'student-1',
      } as any);

      expect(prisma.thesisEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            periodId: 'period-1',
            status: ThesisEnrollmentStatus.PENDING_VERIFICATION,
            studentId: 'student-1',
          },
        }),
      );
    });

    it('should handle pagination parameters', async () => {
      prisma.thesisEnrollment.findMany.mockResolvedValue([]);
      prisma.thesisEnrollment.count.mockResolvedValue(25);

      const result = await service.findAll({ page: 3, limit: 5 } as any);

      expect(prisma.thesisEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 5,
        }),
      );
      expect(result.meta).toEqual(
        expect.objectContaining({
          total: 25,
          page: 3,
          limit: 5,
          totalPages: 5,
        }),
      );
    });

    it('should include student, period, and thesis relations', async () => {
      prisma.thesisEnrollment.findMany.mockResolvedValue([]);
      prisma.thesisEnrollment.count.mockResolvedValue(0);

      await service.findAll();

      expect(prisma.thesisEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            student: expect.any(Object),
            period: expect.any(Object),
            thesis: expect.any(Object),
          }),
          orderBy: { createdAt: 'desc' },
        }),
      );
    });
  });

  // ---------------------------------------------------------------------------
  // findByPeriod
  // ---------------------------------------------------------------------------
  describe('findByPeriod', () => {
    const periodId = 'period-1';
    const mockPeriod = { id: periodId, code: 'HK22525', status: 'EXECUTION' };
    const mockEnrollments = [
      { id: 'enroll-1', periodId, studentId: 'student-1' },
    ];

    it('should return enrollments for an existing period', async () => {
      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.findMany.mockResolvedValue(mockEnrollments);

      const result = await service.findByPeriod(periodId);

      expect(result).toEqual(mockEnrollments);
      expect(prisma.period.findUnique).toHaveBeenCalledWith({
        where: { id: periodId },
      });
      expect(prisma.thesisEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { periodId },
          include: expect.objectContaining({
            student: expect.any(Object),
            thesis: expect.any(Object),
          }),
          orderBy: { createdAt: 'desc' },
        }),
      );
    });

    it('should throw NotFoundException when period does not exist', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.findByPeriod('non-existent')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.findByPeriod('non-existent')).rejects.toThrow(
        'Period not found',
      );
      expect(prisma.thesisEnrollment.findMany).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // findByThesis
  // ---------------------------------------------------------------------------
  describe('findByThesis', () => {
    const thesisId = 'thesis-1';
    const instructorUserId = 'instructor-uuid';
    const mockThesis = {
      id: thesisId,
      instructorId: instructorUserId,
      instructor: {
        id: instructorUserId,
        userId: 'ITCSIU00001',
        fullName: 'Dr. Smith',
      },
    };
    const mockEnrollments = [
      { id: 'enroll-1', thesisId, studentId: 'student-1' },
    ];

    it('should return enrollments for admin regardless of ownership', async () => {
      prisma.thesis.findUnique.mockResolvedValue(mockThesis);
      prisma.thesisEnrollment.findMany.mockResolvedValue(mockEnrollments);

      const result = await service.findByThesis(
        thesisId,
        'different-admin-id',
        'ADMIN',
      );

      expect(result).toEqual(mockEnrollments);
      expect(prisma.thesisEnrollment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { thesisId },
        }),
      );
    });

    it('should return enrollments for instructor who owns the thesis', async () => {
      prisma.thesis.findUnique.mockResolvedValue(mockThesis);
      prisma.thesisEnrollment.findMany.mockResolvedValue(mockEnrollments);

      const result = await service.findByThesis(
        thesisId,
        instructorUserId,
        'INSTRUCTOR',
      );

      expect(result).toEqual(mockEnrollments);
    });

    it('should throw ForbiddenException for instructor who does not own the thesis', async () => {
      prisma.thesis.findUnique.mockResolvedValue(mockThesis);

      await expect(
        service.findByThesis(thesisId, 'other-instructor-id', 'INSTRUCTOR'),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.findByThesis(thesisId, 'other-instructor-id', 'INSTRUCTOR'),
      ).rejects.toThrow('Not authorized to view enrollments for this thesis');

      expect(prisma.thesisEnrollment.findMany).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when thesis does not exist', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(
        service.findByThesis('non-existent', 'any-user', 'ADMIN'),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.findByThesis('non-existent', 'any-user', 'ADMIN'),
      ).rejects.toThrow('Thesis not found');
    });
  });

  // ---------------------------------------------------------------------------
  // verify
  // ---------------------------------------------------------------------------
  describe('verify', () => {
    const enrollmentId = 'enroll-1';
    const adminId = 'admin-1';
    const mockEnrollment = {
      id: enrollmentId,
      periodId: 'period-1',
      studentId: 'student-1',
      student: {
        id: 'student-1',
        userId: 'ITCSIU22241',
        fullName: 'John Doe',
        email: 'john@example.com',
      },
      thesis: {
        id: 'thesis-1',
        thesisTitle: 'ML Research',
      },
    };
    const mockPeriod = {
      id: 'period-1',
      code: 'HK22525',
      status: 'VERIFICATION',
    };
    const mockUpdated = {
      ...mockEnrollment,
      status: ThesisEnrollmentStatus.VERIFIED,
      student: {
        id: 'student-1',
        userId: 'ITCSIU22241',
        fullName: 'John Doe',
        email: 'john@example.com',
        program: 'CQ',
        major: 'ITCS',
      },
      period: {
        id: 'period-1',
        code: 'HK22525',
        name: 'Semester 1',
        academicYear: '2025-2026',
      },
      thesis: {
        id: 'thesis-1',
        thesisTitle: 'ML Research',
        instructor: {
          id: 'instructor-1',
          userId: 'ITCSIU00001',
          fullName: 'Dr. Smith',
          email: 'smith@example.com',
        },
      },
    };
    const verifyDto = {
      status: ThesisEnrollmentStatus.VERIFIED,
      adminComment: 'Verified OK',
      creditsVerified: 110,
    };

    it('should verify enrollment and emit VERIFICATION_COMPLETE event', async () => {
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.update.mockResolvedValue(mockUpdated);

      const result = await service.verify(enrollmentId, verifyDto, adminId);

      expect(result).toEqual(mockUpdated);
      expect(prisma.thesisEnrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: enrollmentId },
          data: expect.objectContaining({
            status: ThesisEnrollmentStatus.VERIFIED,
            adminComment: 'Verified OK',
            creditsVerified: 110,
            verifiedBy: adminId,
            verifiedAt: expect.any(Date),
          }),
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.VERIFICATION_COMPLETE,
        expect.objectContaining({
          enrollmentId: mockUpdated.id,
          studentId: mockUpdated.student.id,
          instructorId: mockUpdated.thesis.instructor.id,
          status: ThesisEnrollmentStatus.VERIFIED,
          thesisTitle: 'ML Research',
          courseType: 'THESIS',
        }),
      );
    });

    it('should throw NotFoundException when enrollment does not exist', async () => {
      prisma.thesisEnrollment.findUnique.mockResolvedValue(null);

      await expect(
        service.verify('non-existent', verifyDto, adminId),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.verify('non-existent', verifyDto, adminId),
      ).rejects.toThrow('Enrollment not found');

      expect(prisma.thesisEnrollment.update).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should allow verification when period status is REVIEW', async () => {
      const reviewPeriod = { ...mockPeriod, status: 'REVIEW' };
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(reviewPeriod);
      prisma.thesisEnrollment.update.mockResolvedValue(mockUpdated);

      await expect(
        service.verify(enrollmentId, verifyDto, adminId),
      ).resolves.toBeDefined();
    });

    it('should throw BadRequestException when period status is ARCHIVED', async () => {
      const archivedPeriod = { ...mockPeriod, status: 'ARCHIVED' };
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(archivedPeriod);

      await expect(
        service.verify(enrollmentId, verifyDto, adminId),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.thesisEnrollment.update).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when period status is EXECUTION', async () => {
      const executionPeriod = { ...mockPeriod, status: 'EXECUTION' };
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(executionPeriod);

      await expect(
        service.verify(enrollmentId, verifyDto, adminId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when period status is REGISTRATION', async () => {
      const registrationPeriod = { ...mockPeriod, status: 'REGISTRATION' };
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(registrationPeriod);

      await expect(
        service.verify(enrollmentId, verifyDto, adminId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should proceed if period is not found (period lookup returns null)', async () => {
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(null);
      prisma.thesisEnrollment.update.mockResolvedValue(mockUpdated);

      await expect(
        service.verify(enrollmentId, verifyDto, adminId),
      ).resolves.toBeDefined();

      expect(prisma.thesisEnrollment.update).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // verifyBatch
  // ---------------------------------------------------------------------------
  describe('verifyBatch', () => {
    const adminId = 'admin-1';
    const periodId = 'period-1';
    const mockPeriod = {
      id: periodId,
      code: 'HK22525',
      status: 'VERIFICATION',
    };

    const buildEnrollment = (id: string, studentId: string) => ({
      id,
      periodId,
      studentId,
      student: { id: studentId },
      thesis: {
        thesisTitle: `Thesis for ${id}`,
        instructor: { id: 'instructor-1' },
      },
    });

    it('should batch verify enrollments with mixed statuses', async () => {
      const enrollments = [
        buildEnrollment('e1', 's1'),
        buildEnrollment('e2', 's2'),
        buildEnrollment('e3', 's3'),
        buildEnrollment('e4', 's4'),
      ];

      const dto = {
        periodId,
        enrollmentData: [
          {
            enrollmentId: 'e1',
            status: ThesisEnrollmentStatus.VERIFIED,
          },
          {
            enrollmentId: 'e2',
            status: ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
          },
          {
            enrollmentId: 'e3',
            status: ThesisEnrollmentStatus.INVALID_CREDITS,
          },
          {
            enrollmentId: 'e4',
            status: ThesisEnrollmentStatus.ADMIN_REVOKED,
          },
        ],
      };

      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.findMany.mockResolvedValue(enrollments);
      prisma.thesisEnrollment.update.mockResolvedValue({});

      const result = await service.verifyBatch(dto, adminId);

      expect(result.message).toBe('Batch verification completed');
      expect(result.results).toEqual(
        expect.objectContaining({
          total: 4,
          verified: 1,
          notEnrolled: 1,
          invalidCredits: 1,
          revoked: 1,
          errors: [],
        }),
      );

      // Should update each enrollment
      expect(prisma.thesisEnrollment.update).toHaveBeenCalledTimes(4);
      for (const data of dto.enrollmentData) {
        expect(prisma.thesisEnrollment.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: data.enrollmentId },
            data: expect.objectContaining({
              status: data.status,
              verifiedBy: adminId,
              verifiedAt: expect.any(Date),
            }),
          }),
        );
      }
    });

    it('should emit VERIFICATION_COMPLETE for non-ADMIN_REVOKED statuses', async () => {
      const enrollments = [
        buildEnrollment('e1', 's1'),
        buildEnrollment('e2', 's2'),
      ];

      const dto = {
        periodId,
        enrollmentData: [
          { enrollmentId: 'e1', status: ThesisEnrollmentStatus.VERIFIED },
          {
            enrollmentId: 'e2',
            status: ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
          },
        ],
      };

      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.findMany.mockResolvedValue(enrollments);
      prisma.thesisEnrollment.update.mockResolvedValue({});

      await service.verifyBatch(dto, adminId);

      expect(eventEmitter.emit).toHaveBeenCalledTimes(2);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.VERIFICATION_COMPLETE,
        expect.objectContaining({
          enrollmentId: 'e1',
          studentId: 's1',
          status: ThesisEnrollmentStatus.VERIFIED,
          courseType: 'THESIS',
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.VERIFICATION_COMPLETE,
        expect.objectContaining({
          enrollmentId: 'e2',
          studentId: 's2',
          status: ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
        }),
      );
    });

    it('should NOT emit VERIFICATION_COMPLETE for ADMIN_REVOKED status', async () => {
      const enrollments = [buildEnrollment('e1', 's1')];

      const dto = {
        periodId,
        enrollmentData: [
          { enrollmentId: 'e1', status: ThesisEnrollmentStatus.ADMIN_REVOKED },
        ],
      };

      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.findMany.mockResolvedValue(enrollments);
      prisma.thesisEnrollment.update.mockResolvedValue({});

      await service.verifyBatch(dto, adminId);

      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when period does not exist', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      const dto = {
        periodId: 'non-existent',
        enrollmentData: [
          { enrollmentId: 'e1', status: ThesisEnrollmentStatus.VERIFIED },
        ],
      };

      await expect(service.verifyBatch(dto, adminId)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.verifyBatch(dto, adminId)).rejects.toThrow(
        'Period not found',
      );
    });

    it('should throw BadRequestException when period status is not allowed', async () => {
      const archivedPeriod = { ...mockPeriod, status: 'ARCHIVED' };
      prisma.period.findUnique.mockResolvedValue(archivedPeriod);

      const dto = {
        periodId,
        enrollmentData: [
          { enrollmentId: 'e1', status: ThesisEnrollmentStatus.VERIFIED },
        ],
      };

      await expect(service.verifyBatch(dto, adminId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when period status is EXECUTION', async () => {
      const executionPeriod = { ...mockPeriod, status: 'EXECUTION' };
      prisma.period.findUnique.mockResolvedValue(executionPeriod);

      const dto = {
        periodId,
        enrollmentData: [
          { enrollmentId: 'e1', status: ThesisEnrollmentStatus.VERIFIED },
        ],
      };

      await expect(service.verifyBatch(dto, adminId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when some enrollments are not found', async () => {
      // Only 1 enrollment found, but 2 were requested
      const enrollments = [buildEnrollment('e1', 's1')];

      const dto = {
        periodId,
        enrollmentData: [
          { enrollmentId: 'e1', status: ThesisEnrollmentStatus.VERIFIED },
          { enrollmentId: 'e-missing', status: ThesisEnrollmentStatus.VERIFIED },
        ],
      };

      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.findMany.mockResolvedValue(enrollments);

      await expect(service.verifyBatch(dto, adminId)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.verifyBatch(dto, adminId)).rejects.toThrow(
        'Some enrollments not found or do not belong to the specified period',
      );
    });

    it('should handle per-enrollment errors gracefully', async () => {
      const enrollments = [
        buildEnrollment('e1', 's1'),
        buildEnrollment('e2', 's2'),
      ];

      const dto = {
        periodId,
        enrollmentData: [
          { enrollmentId: 'e1', status: ThesisEnrollmentStatus.VERIFIED },
          { enrollmentId: 'e2', status: ThesisEnrollmentStatus.VERIFIED },
        ],
      };

      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.findMany.mockResolvedValue(enrollments);
      prisma.thesisEnrollment.update
        .mockResolvedValueOnce({}) // e1 succeeds
        .mockRejectedValueOnce(new Error('DB error')); // e2 fails

      const result = await service.verifyBatch(dto, adminId);

      expect(result.results.verified).toBe(1);
      expect(result.results.errors).toHaveLength(1);
      expect(result.results.errors[0]).toContain('Failed to update enrollment e2');
      expect(result.results.errors[0]).toContain('DB error');
    });

    it('should pass adminComment and creditsVerified in update data', async () => {
      const enrollments = [buildEnrollment('e1', 's1')];

      const dto = {
        periodId,
        enrollmentData: [
          {
            enrollmentId: 'e1',
            status: ThesisEnrollmentStatus.VERIFIED,
            adminComment: 'All good',
            creditsVerified: 120,
          },
        ],
      };

      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.findMany.mockResolvedValue(enrollments);
      prisma.thesisEnrollment.update.mockResolvedValue({});

      await service.verifyBatch(dto, adminId);

      expect(prisma.thesisEnrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            adminComment: 'All good',
            creditsVerified: 120,
          }),
        }),
      );
    });

    it('should allow batch verify when period status is REVIEW', async () => {
      const reviewPeriod = { ...mockPeriod, status: 'REVIEW' };
      const enrollments = [buildEnrollment('e1', 's1')];

      const dto = {
        periodId,
        enrollmentData: [
          { enrollmentId: 'e1', status: ThesisEnrollmentStatus.VERIFIED },
        ],
      };

      prisma.period.findUnique.mockResolvedValue(reviewPeriod);
      prisma.thesisEnrollment.findMany.mockResolvedValue(enrollments);
      prisma.thesisEnrollment.update.mockResolvedValue({});

      await expect(
        service.verifyBatch(dto, adminId),
      ).resolves.toBeDefined();
    });
  });

  // ---------------------------------------------------------------------------
  // revoke
  // ---------------------------------------------------------------------------
  describe('revoke', () => {
    const enrollmentId = 'enroll-1';
    const adminId = 'admin-1';
    const mockEnrollment = {
      id: enrollmentId,
      studentId: 'student-1',
      periodId: 'period-1',
      thesisId: 'thesis-1',
      status: ThesisEnrollmentStatus.VERIFIED,
    };
    const mockPeriod = {
      id: 'period-1',
      code: 'HK22525',
      status: 'EXECUTION',
    };
    const mockUpdated = {
      id: enrollmentId,
      studentId: 'student-1',
      periodId: 'period-1',
      thesisId: 'thesis-1',
      status: ThesisEnrollmentStatus.ADMIN_REVOKED,
      adminComment: 'Revoked for reason',
      thesis: {
        thesisTitle: 'ML Research',
        instructorId: 'instructor-1',
      },
    };

    it('should revoke enrollment and emit ENROLLMENT_REVOKED event', async () => {
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.update.mockResolvedValue(mockUpdated);

      const result = await service.revoke(
        enrollmentId,
        adminId,
        'Revoked for reason',
      );

      expect(result).toEqual(mockUpdated);
      expect(prisma.thesisEnrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: enrollmentId },
          data: expect.objectContaining({
            status: ThesisEnrollmentStatus.ADMIN_REVOKED,
            adminComment: 'Revoked for reason',
            verifiedBy: adminId,
            verifiedAt: expect.any(Date),
          }),
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.ENROLLMENT_REVOKED,
        expect.objectContaining({
          enrollmentId: mockUpdated.id,
          studentId: mockUpdated.studentId,
          instructorId: mockUpdated.thesis.instructorId,
          thesisTitle: 'ML Research',
          comment: 'Revoked for reason',
        }),
      );
    });

    it('should revoke enrollment without a comment', async () => {
      const updatedNoComment = { ...mockUpdated, adminComment: undefined };
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesisEnrollment.update.mockResolvedValue(updatedNoComment);

      const result = await service.revoke(enrollmentId, adminId);

      expect(result).toEqual(updatedNoComment);
      expect(prisma.thesisEnrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            adminComment: undefined,
          }),
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.ENROLLMENT_REVOKED,
        expect.objectContaining({
          comment: undefined,
        }),
      );
    });

    it('should throw NotFoundException when enrollment does not exist', async () => {
      prisma.thesisEnrollment.findUnique.mockResolvedValue(null);

      await expect(
        service.revoke('non-existent', adminId, 'reason'),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.revoke('non-existent', adminId, 'reason'),
      ).rejects.toThrow('Enrollment non-existent not found');

      expect(prisma.thesisEnrollment.update).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when period is ARCHIVED', async () => {
      const archivedPeriod = { ...mockPeriod, status: 'ARCHIVED' };
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(archivedPeriod);

      await expect(
        service.revoke(enrollmentId, adminId, 'reason'),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.thesisEnrollment.update).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('should allow revoke when period status is PLANNING', async () => {
      const planningPeriod = { ...mockPeriod, status: 'PLANNING' };
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(planningPeriod);
      prisma.thesisEnrollment.update.mockResolvedValue(mockUpdated);

      await expect(
        service.revoke(enrollmentId, adminId),
      ).resolves.toBeDefined();
    });

    it('should allow revoke when period status is REGISTRATION', async () => {
      const registrationPeriod = { ...mockPeriod, status: 'REGISTRATION' };
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(registrationPeriod);
      prisma.thesisEnrollment.update.mockResolvedValue(mockUpdated);

      await expect(
        service.revoke(enrollmentId, adminId),
      ).resolves.toBeDefined();
    });

    it('should allow revoke when period status is VERIFICATION', async () => {
      const verificationPeriod = { ...mockPeriod, status: 'VERIFICATION' };
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(verificationPeriod);
      prisma.thesisEnrollment.update.mockResolvedValue(mockUpdated);

      await expect(
        service.revoke(enrollmentId, adminId),
      ).resolves.toBeDefined();
    });

    it('should proceed if period is not found (period lookup returns null)', async () => {
      prisma.thesisEnrollment.findUnique.mockResolvedValue(mockEnrollment);
      prisma.period.findUnique.mockResolvedValue(null);
      prisma.thesisEnrollment.update.mockResolvedValue(mockUpdated);

      await expect(
        service.revoke(enrollmentId, adminId),
      ).resolves.toBeDefined();

      expect(prisma.thesisEnrollment.update).toHaveBeenCalled();
    });
  });
});
