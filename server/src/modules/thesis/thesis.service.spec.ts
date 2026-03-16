import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ThesisService } from './thesis.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import { ThesisStatus, SubmissionType, UserRole } from '@prisma/client';

// ─── Test Data Factories ────────────────────────────────────────────────────

const INSTRUCTOR_UUID = 'inst-uuid-001';
const STUDENT1_UUID = 'student1-uuid-001';
const STUDENT2_UUID = 'student2-uuid-001';
const OUTSIDER_UUID = 'outsider-uuid-999';
const PERIOD_ID = 'period-uuid-001';
const THESIS_ID = 'thesis-uuid-001';
const SUBMISSION_ID = 'submission-uuid-001';

function makePeriod(overrides: Record<string, unknown> = {}) {
  return {
    id: PERIOD_ID,
    code: 'HK22525',
    name: 'Semester 2025-2',
    status: 'REGISTRATION',
    phase1Deadline: new Date('2099-12-31'),
    phase2Deadline: new Date('2099-12-31'),
    isActive: true,
    ...overrides,
  };
}

function makeThesis(overrides: Record<string, unknown> = {}) {
  return {
    id: THESIS_ID,
    periodId: PERIOD_ID,
    instructorId: INSTRUCTOR_UUID,
    student1Id: STUDENT1_UUID,
    student1UserId: 'ITCSIU22001',
    student1Name: 'Student One',
    student2Id: STUDENT2_UUID,
    student2UserId: 'ITCSIU22002',
    student2Name: 'Student Two',
    thesisTitle: 'AI Research',
    goals: 'Explore AI',
    agreedRequirements: 'Deliver report',
    extraInstructors: [],
    notes: null,
    status: ThesisStatus.IN_PROGRESS,
    createdAt: new Date(),
    completedAt: null,
    phase1SubmittedAt: null,
    phase2SubmittedAt: null,
    ...overrides,
  };
}

function makeThesisWithRelations(overrides: Record<string, unknown> = {}) {
  const base = makeThesis(overrides);
  return {
    ...base,
    student1: {
      id: STUDENT1_UUID,
      userId: 'ITCSIU22001',
      fullName: 'Student One',
      email: 's1@mail.com',
      major: 'CS',
      program: 'IU',
    },
    student2: {
      id: STUDENT2_UUID,
      userId: 'ITCSIU22002',
      fullName: 'Student Two',
      email: 's2@mail.com',
      major: 'CS',
      program: 'IU',
    },
    instructor: {
      id: INSTRUCTOR_UUID,
      userId: 'INST001',
      fullName: 'Dr. Instructor',
      email: 'inst@mail.com',
    },
    period: makePeriod(),
    enrollments: [],
    submissions: [],
  };
}

function makeSubmission(overrides: Record<string, unknown> = {}) {
  return {
    id: SUBMISSION_ID,
    thesisId: THESIS_ID,
    type: SubmissionType.REPORT,
    phase: 1,
    fileName: 'report.pdf',
    filePath: '/uploads/report.pdf',
    fileSize: 1024,
    mimeType: 'application/pdf',
    repositoryUrl: null,
    repositoryName: null,
    description: 'Phase 1 report',
    submittedAt: new Date(),
    ...overrides,
  };
}

function makeFile(): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname: 'report.pdf',
    encoding: '7bit',
    mimetype: 'application/pdf',
    size: 1024,
    destination: '/uploads',
    filename: 'report.pdf',
    path: '/uploads/report.pdf',
    buffer: Buffer.from(''),
    stream: null as any,
  };
}

// ─── Test Suite ─────────────────────────────────────────────────────────────

describe('ThesisService', () => {
  let service: ThesisService;
  let prisma: MockPrismaService;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ThesisService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<ThesisService>(ThesisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getMyThesis
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getMyThesis', () => {
    it('should return thesis when user is student1', async () => {
      const thesis = makeThesisWithRelations();
      prisma.thesis.findFirst.mockResolvedValue(thesis);

      const result = await service.getMyThesis(STUDENT1_UUID);

      expect(result).toEqual(thesis);
      expect(prisma.thesis.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ student1Id: STUDENT1_UUID }, { student2Id: STUDENT1_UUID }],
          }),
        }),
      );
    });

    it('should return thesis when user is student2', async () => {
      const thesis = makeThesisWithRelations();
      prisma.thesis.findFirst.mockResolvedValue(thesis);

      const result = await service.getMyThesis(STUDENT2_UUID);

      expect(result).toEqual(thesis);
      expect(prisma.thesis.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ student1Id: STUDENT2_UUID }, { student2Id: STUDENT2_UUID }],
          }),
        }),
      );
    });

    it('should return null when thesis not found', async () => {
      prisma.thesis.findFirst.mockResolvedValue(null);

      const result = await service.getMyThesis(OUTSIDER_UUID);

      expect(result).toBeNull();
    });

    it('should filter by periodId when provided', async () => {
      prisma.thesis.findFirst.mockResolvedValue(null);

      await service.getMyThesis(STUDENT1_UUID, PERIOD_ID);

      expect(prisma.thesis.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            periodId: PERIOD_ID,
          }),
        }),
      );
    });

    it('should not include periodId filter when not provided', async () => {
      prisma.thesis.findFirst.mockResolvedValue(null);

      await service.getMyThesis(STUDENT1_UUID);

      const callArgs = prisma.thesis.findFirst.mock.calls[0][0];
      expect(callArgs.where.periodId).toBeUndefined();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getById
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getById', () => {
    it('should return thesis when found', async () => {
      const thesis = makeThesisWithRelations();
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      const result = await service.getById(THESIS_ID);

      expect(result).toEqual(thesis);
      expect(prisma.thesis.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: THESIS_ID },
        }),
      );
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(service.getById('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // createThesis
  // ═══════════════════════════════════════════════════════════════════════════

  describe('createThesis', () => {
    const baseDto = {
      periodId: PERIOD_ID,
      student1Id: 'ITCSIU22001',
      student1Name: 'Student One',
      thesisTitle: 'AI Research',
      goals: 'Explore AI',
      agreedRequirements: 'Deliver report',
    };

    function setupCreateMocks(options?: {
      student2Id?: string;
      student2User?: { id: string; userId: string; fullName: string } | null;
    }) {
      const period = makePeriod();
      prisma.period.findUnique.mockResolvedValue(period);

      // lookupStudentsByUserId calls prisma.user.findUnique per student
      const student1User = {
        id: STUDENT1_UUID,
        userId: 'ITCSIU22001',
        fullName: 'Student One',
      };
      prisma.user.findUnique.mockImplementation(({ where }) => {
        if (where.userId === 'ITCSIU22001') return Promise.resolve(student1User);
        if (where.userId === 'ITCSIU22002') {
          return Promise.resolve(
            options?.student2User !== undefined
              ? options.student2User
              : {
                  id: STUDENT2_UUID,
                  userId: 'ITCSIU22002',
                  fullName: 'Student Two',
                },
          );
        }
        return Promise.resolve(null);
      });

      const createdThesis = makeThesis();
      prisma.thesis.create.mockResolvedValue(createdThesis);
      prisma.thesisEnrollment.createMany.mockResolvedValue({ count: 1 });

      const resultThesis = {
        ...createdThesis,
        enrollments: [],
        instructor: {
          id: INSTRUCTOR_UUID,
          fullName: 'Dr. Instructor',
          email: 'inst@mail.com',
        },
      };
      prisma.thesis.findUnique.mockResolvedValue(resultThesis);

      return { period, student1User, createdThesis, resultThesis };
    }

    it('should create thesis with 1 student (no student2)', async () => {
      const { resultThesis } = setupCreateMocks();

      const result = await service.createThesis(
        baseDto as any,
        INSTRUCTOR_UUID,
      );

      expect(result).toEqual(resultThesis);
      expect(prisma.thesis.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            student1Id: STUDENT1_UUID,
            student2Id: undefined,
            status: ThesisStatus.IN_PROGRESS,
          }),
        }),
      );
      // Should create 1 enrollment
      expect(prisma.thesisEnrollment.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            studentId: STUDENT1_UUID,
            thesisId: THESIS_ID,
            status: 'PENDING_VERIFICATION',
          }),
        ],
      });
    });

    it('should create thesis with 2 students', async () => {
      setupCreateMocks();
      const dtoWith2 = {
        ...baseDto,
        student2Id: 'ITCSIU22002',
        student2Name: 'Student Two',
      };

      await service.createThesis(dtoWith2 as any, INSTRUCTOR_UUID);

      expect(prisma.thesis.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            student1Id: STUDENT1_UUID,
            student2Id: STUDENT2_UUID,
          }),
        }),
      );
      // Should create 2 enrollments
      expect(prisma.thesisEnrollment.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({ studentId: STUDENT1_UUID }),
          expect.objectContaining({ studentId: STUDENT2_UUID }),
        ],
      });
    });

    it('should throw NotFoundException when period not found', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(
        service.createThesis(baseDto as any, INSTRUCTOR_UUID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when period is ARCHIVED', async () => {
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'ARCHIVED' }),
      );

      await expect(
        service.createThesis(baseDto as any, INSTRUCTOR_UUID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when student1 not found in system', async () => {
      prisma.period.findUnique.mockResolvedValue(makePeriod());
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.createThesis(baseDto as any, INSTRUCTOR_UUID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when student2 specified but not found', async () => {
      setupCreateMocks({ student2User: null });
      const dtoWith2 = {
        ...baseDto,
        student2Id: 'ITCSIU22002',
        student2Name: 'Student Two',
      };

      await expect(
        service.createThesis(dtoWith2 as any, INSTRUCTOR_UUID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should auto-create ThesisEnrollment records', async () => {
      setupCreateMocks();
      const dtoWith2 = {
        ...baseDto,
        student2Id: 'ITCSIU22002',
        student2Name: 'Student Two',
      };

      await service.createThesis(dtoWith2 as any, INSTRUCTOR_UUID);

      expect(prisma.thesisEnrollment.createMany).toHaveBeenCalledTimes(1);
      const createManyArg =
        prisma.thesisEnrollment.createMany.mock.calls[0][0];
      expect(createManyArg.data).toHaveLength(2);
      expect(createManyArg.data[0]).toEqual(
        expect.objectContaining({
          periodId: PERIOD_ID,
          status: 'PENDING_VERIFICATION',
        }),
      );
    });

    it('should emit THESIS_CREATED event', async () => {
      setupCreateMocks();

      await service.createThesis(baseDto as any, INSTRUCTOR_UUID);

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.THESIS_CREATED,
        expect.objectContaining({
          thesisId: THESIS_ID,
          instructorId: INSTRUCTOR_UUID,
          instructorName: 'Dr. Instructor',
          student1Id: STUDENT1_UUID,
          thesisTitle: 'AI Research',
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // updateThesisInfo
  // ═══════════════════════════════════════════════════════════════════════════

  describe('updateThesisInfo', () => {
    function setupUpdateMocks() {
      const thesis = {
        ...makeThesis(),
        instructor: { id: INSTRUCTOR_UUID, fullName: 'Dr. Instructor' },
        student1: { id: STUDENT1_UUID, fullName: 'Student One' },
        student2: { id: STUDENT2_UUID, fullName: 'Student Two' },
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      const updatedThesis = {
        ...makeThesis(),
        thesisTitle: 'Updated Title',
      };
      prisma.thesis.update.mockResolvedValue(updatedThesis);

      return { thesis, updatedThesis };
    }

    it('should allow instructor to update thesis info', async () => {
      const { updatedThesis } = setupUpdateMocks();
      const dto = { thesisTitle: 'Updated Title' } as any;

      const result = await service.updateThesisInfo(
        THESIS_ID,
        INSTRUCTOR_UUID,
        UserRole.INSTRUCTOR,
        dto,
      );

      expect(result).toEqual(updatedThesis);
      expect(prisma.thesis.update).toHaveBeenCalledWith({
        where: { id: THESIS_ID },
        data: expect.objectContaining({ thesisTitle: 'Updated Title' }),
      });
    });

    it('should allow student1 to update thesis info', async () => {
      setupUpdateMocks();
      const dto = { goals: 'New goals' } as any;

      await service.updateThesisInfo(
        THESIS_ID,
        STUDENT1_UUID,
        UserRole.STUDENT,
        dto,
      );

      expect(prisma.thesis.update).toHaveBeenCalled();
    });

    it('should allow student2 to update thesis info', async () => {
      setupUpdateMocks();
      const dto = { notes: 'Some notes' } as any;

      await service.updateThesisInfo(
        THESIS_ID,
        STUDENT2_UUID,
        UserRole.STUDENT,
        dto,
      );

      expect(prisma.thesis.update).toHaveBeenCalled();
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(
        service.updateThesisInfo(
          THESIS_ID,
          INSTRUCTOR_UUID,
          UserRole.INSTRUCTOR,
          { thesisTitle: 'X' } as any,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when user is not a member', async () => {
      setupUpdateMocks();

      await expect(
        service.updateThesisInfo(
          THESIS_ID,
          OUTSIDER_UUID,
          UserRole.STUDENT,
          { thesisTitle: 'X' } as any,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when no fields to update', async () => {
      setupUpdateMocks();

      await expect(
        service.updateThesisInfo(
          THESIS_ID,
          INSTRUCTOR_UUID,
          UserRole.INSTRUCTOR,
          {} as any,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should emit event with instructor name when instructor updates', async () => {
      setupUpdateMocks();

      await service.updateThesisInfo(
        THESIS_ID,
        INSTRUCTOR_UUID,
        UserRole.INSTRUCTOR,
        { thesisTitle: 'Updated' } as any,
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.THESIS_INFO_UPDATED,
        expect.objectContaining({
          updatedByName: 'Dr. Instructor',
          updatedById: INSTRUCTOR_UUID,
        }),
      );
    });

    it('should emit event with student1 name when student1 updates', async () => {
      setupUpdateMocks();

      await service.updateThesisInfo(
        THESIS_ID,
        STUDENT1_UUID,
        UserRole.STUDENT,
        { goals: 'New goals' } as any,
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.THESIS_INFO_UPDATED,
        expect.objectContaining({
          updatedByName: 'Student One',
          updatedById: STUDENT1_UUID,
        }),
      );
    });

    it('should emit event with student2 name when student2 updates', async () => {
      setupUpdateMocks();

      await service.updateThesisInfo(
        THESIS_ID,
        STUDENT2_UUID,
        UserRole.STUDENT,
        { notes: 'Notes' } as any,
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.THESIS_INFO_UPDATED,
        expect.objectContaining({
          updatedByName: 'Student Two',
          updatedById: STUDENT2_UUID,
        }),
      );
    });

    it('should emit event with "Student" fallback when student2 has no name', async () => {
      const thesis = {
        ...makeThesis(),
        instructor: { id: INSTRUCTOR_UUID, fullName: 'Dr. Instructor' },
        student1: { id: STUDENT1_UUID, fullName: 'Student One' },
        student2: { id: STUDENT2_UUID, fullName: null },
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);
      prisma.thesis.update.mockResolvedValue(makeThesis());

      await service.updateThesisInfo(
        THESIS_ID,
        STUDENT2_UUID,
        UserRole.STUDENT,
        { notes: 'Notes' } as any,
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.THESIS_INFO_UPDATED,
        expect.objectContaining({
          updatedByName: 'Student',
        }),
      );
    });

    it('should include updated fields in emitted event', async () => {
      setupUpdateMocks();

      await service.updateThesisInfo(
        THESIS_ID,
        INSTRUCTOR_UUID,
        UserRole.INSTRUCTOR,
        { thesisTitle: 'New', goals: 'New goals' } as any,
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.THESIS_INFO_UPDATED,
        expect.objectContaining({
          updatedFields: expect.arrayContaining(['thesisTitle', 'goals']),
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // createSubmission
  // ═══════════════════════════════════════════════════════════════════════════

  describe('createSubmission', () => {
    function setupSubmissionMocks(
      thesisOverrides: Record<string, unknown> = {},
    ) {
      const thesis = makeThesisWithRelations(thesisOverrides);
      // First findUnique call is in createSubmission itself
      // Second findUnique call is in updateThesisStatusAfterSubmission
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce(makeThesis(thesisOverrides));

      const submission = makeSubmission();
      prisma.thesisSubmission.create.mockResolvedValue(submission);
      prisma.thesis.update.mockResolvedValue(
        makeThesis({ status: ThesisStatus.PHASE1_SUBMITTED }),
      );

      return { thesis, submission };
    }

    it('should create REPORT submission and update status to PHASE1_SUBMITTED (phase 1)', async () => {
      setupSubmissionMocks();
      const dto = {
        type: SubmissionType.REPORT,
        phase: 1,
        description: 'Phase 1 report',
      };

      const result = await service.createSubmission(
        THESIS_ID,
        STUDENT1_UUID,
        dto as any,
        makeFile(),
      );

      expect(result).toBeDefined();
      expect(prisma.thesisSubmission.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          thesisId: THESIS_ID,
          type: SubmissionType.REPORT,
          phase: 1,
          fileName: 'report.pdf',
          filePath: '/uploads/report.pdf',
        }),
      });
      // updateThesisStatusAfterSubmission should update status
      expect(prisma.thesis.update).toHaveBeenCalledWith({
        where: { id: THESIS_ID },
        data: expect.objectContaining({
          status: ThesisStatus.PHASE1_SUBMITTED,
        }),
      });
    });

    it('should create REPOSITORY submission without status update', async () => {
      setupSubmissionMocks();
      const dto = {
        type: SubmissionType.REPOSITORY,
        phase: 1,
        repositoryUrl: 'https://github.com/user/repo',
        repositoryName: 'My Repo',
      };

      await service.createSubmission(THESIS_ID, STUDENT1_UUID, dto as any);

      expect(prisma.thesisSubmission.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          repositoryUrl: 'https://github.com/user/repo',
          repositoryName: 'My Repo',
        }),
      });
      // REPOSITORY type should NOT trigger updateThesisStatusAfterSubmission
      // Only 1 findUnique call (the one in createSubmission, not the one in updateThesisStatusAfterSubmission)
      expect(prisma.thesis.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(
        service.createSubmission(
          THESIS_ID,
          STUDENT1_UUID,
          { type: SubmissionType.REPORT, phase: 1 } as any,
          makeFile(),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when user is not student of thesis', async () => {
      setupSubmissionMocks();

      await expect(
        service.createSubmission(
          THESIS_ID,
          OUTSIDER_UUID,
          { type: SubmissionType.REPORT, phase: 1 } as any,
          makeFile(),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for phase 1 when thesis not IN_PROGRESS', async () => {
      setupSubmissionMocks({ status: ThesisStatus.PHASE1_SUBMITTED });

      await expect(
        service.createSubmission(
          THESIS_ID,
          STUDENT1_UUID,
          { type: SubmissionType.REPORT, phase: 1 } as any,
          makeFile(),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for phase 2 when thesis not PHASE1_SUBMITTED', async () => {
      setupSubmissionMocks({ status: ThesisStatus.IN_PROGRESS });

      await expect(
        service.createSubmission(
          THESIS_ID,
          STUDENT1_UUID,
          { type: SubmissionType.REPORT, phase: 2 } as any,
          makeFile(),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when deadline has passed', async () => {
      const thesis = makeThesisWithRelations();
      thesis.period = makePeriod({
        phase1Deadline: new Date('2000-01-01'),
      }) as any;
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      await expect(
        service.createSubmission(
          THESIS_ID,
          STUDENT1_UUID,
          { type: SubmissionType.REPORT, phase: 1 } as any,
          makeFile(),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when period is ARCHIVED', async () => {
      const thesis = makeThesisWithRelations();
      thesis.period = makePeriod({ status: 'ARCHIVED' }) as any;
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      await expect(
        service.createSubmission(
          THESIS_ID,
          STUDENT1_UUID,
          { type: SubmissionType.REPORT, phase: 1 } as any,
          makeFile(),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when REPORT type has no file', async () => {
      setupSubmissionMocks();

      await expect(
        service.createSubmission(THESIS_ID, STUDENT1_UUID, {
          type: SubmissionType.REPORT,
          phase: 1,
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when REPOSITORY type has no URL', async () => {
      setupSubmissionMocks();

      await expect(
        service.createSubmission(THESIS_ID, STUDENT1_UUID, {
          type: SubmissionType.REPOSITORY,
          phase: 1,
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should update status to PHASE2_SUBMITTED for phase 2 REPORT submission', async () => {
      // Thesis must be in PHASE1_SUBMITTED for phase 2
      const thesis = makeThesisWithRelations({
        status: ThesisStatus.PHASE1_SUBMITTED,
      });
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce(
          makeThesis({ status: ThesisStatus.PHASE1_SUBMITTED }),
        );
      prisma.thesisSubmission.create.mockResolvedValue(
        makeSubmission({ phase: 2 }),
      );
      prisma.thesis.update.mockResolvedValue(
        makeThesis({ status: ThesisStatus.PHASE2_SUBMITTED }),
      );

      await service.createSubmission(
        THESIS_ID,
        STUDENT1_UUID,
        { type: SubmissionType.REPORT, phase: 2, description: 'Final' } as any,
        makeFile(),
      );

      expect(prisma.thesis.update).toHaveBeenCalledWith({
        where: { id: THESIS_ID },
        data: expect.objectContaining({
          status: ThesisStatus.PHASE2_SUBMITTED,
        }),
      });
    });

    it('should not update status when updateThesisStatusAfterSubmission finds no thesis', async () => {
      const thesis = makeThesisWithRelations();
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce(null); // updateThesisStatusAfterSubmission lookup
      prisma.thesisSubmission.create.mockResolvedValue(makeSubmission());

      await service.createSubmission(
        THESIS_ID,
        STUDENT1_UUID,
        { type: SubmissionType.REPORT, phase: 1 } as any,
        makeFile(),
      );

      expect(prisma.thesis.update).not.toHaveBeenCalled();
    });

    it('should not update status when thesis is in wrong status for phase transition', async () => {
      // Thesis is COMPLETED, phase 1 REPORT submission
      // createSubmission itself won't throw because phase 1 check only blocks non-IN_PROGRESS
      // But since COMPLETED !== IN_PROGRESS, it will throw BadRequestException
      const thesis = makeThesisWithRelations({
        status: ThesisStatus.COMPLETED,
      });
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      await expect(
        service.createSubmission(
          THESIS_ID,
          STUDENT1_UUID,
          { type: SubmissionType.REPORT, phase: 1 } as any,
          makeFile(),
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should emit DELIVERABLE_SUBMITTED event', async () => {
      setupSubmissionMocks();
      const dto = {
        type: SubmissionType.REPORT,
        phase: 1,
        description: 'Report',
      };

      await service.createSubmission(
        THESIS_ID,
        STUDENT1_UUID,
        dto as any,
        makeFile(),
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.DELIVERABLE_SUBMITTED,
        expect.objectContaining({
          entityType: 'thesis',
          entityId: THESIS_ID,
          studentId: STUDENT1_UUID,
          studentName: 'Student One',
          instructorId: INSTRUCTOR_UUID,
          phase: 1,
          submissionType: SubmissionType.REPORT,
        }),
      );
    });

    it('should emit event with student2 info when student2 submits', async () => {
      setupSubmissionMocks();

      await service.createSubmission(
        THESIS_ID,
        STUDENT2_UUID,
        { type: SubmissionType.REPORT, phase: 1 } as any,
        makeFile(),
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.DELIVERABLE_SUBMITTED,
        expect.objectContaining({
          studentId: STUDENT2_UUID,
          studentName: 'Student Two',
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getSubmissions
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getSubmissions', () => {
    it('should return all submissions without phase filter', async () => {
      const submissions = [makeSubmission(), makeSubmission({ id: 'sub-2' })];
      prisma.thesisSubmission.findMany.mockResolvedValue(submissions);

      const result = await service.getSubmissions(THESIS_ID);

      expect(result).toEqual(submissions);
      expect(prisma.thesisSubmission.findMany).toHaveBeenCalledWith({
        where: { thesisId: THESIS_ID },
        orderBy: { submittedAt: 'desc' },
      });
    });

    it('should filter by phase when provided', async () => {
      prisma.thesisSubmission.findMany.mockResolvedValue([]);

      await service.getSubmissions(THESIS_ID, 2);

      expect(prisma.thesisSubmission.findMany).toHaveBeenCalledWith({
        where: { thesisId: THESIS_ID, phase: 2 },
        orderBy: { submittedAt: 'desc' },
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // deleteSubmission
  // ═══════════════════════════════════════════════════════════════════════════

  describe('deleteSubmission', () => {
    function setupDeleteMocks() {
      const thesis = {
        ...makeThesis(),
        period: makePeriod(),
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      const submission = makeSubmission();
      prisma.thesisSubmission.findUnique.mockResolvedValue(submission);
      prisma.thesisSubmission.delete.mockResolvedValue(submission);

      return { thesis, submission };
    }

    it('should delete submission successfully', async () => {
      setupDeleteMocks();

      const result = await service.deleteSubmission(
        THESIS_ID,
        SUBMISSION_ID,
        STUDENT1_UUID,
      );

      expect(result).toEqual({ message: 'Submission deleted successfully' });
      expect(prisma.thesisSubmission.delete).toHaveBeenCalledWith({
        where: { id: SUBMISSION_ID },
      });
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteSubmission(THESIS_ID, SUBMISSION_ID, STUDENT1_UUID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when user is not student of thesis', async () => {
      setupDeleteMocks();

      await expect(
        service.deleteSubmission(THESIS_ID, SUBMISSION_ID, OUTSIDER_UUID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when submission not found', async () => {
      const thesis = { ...makeThesis(), period: makePeriod() };
      prisma.thesis.findUnique.mockResolvedValue(thesis);
      prisma.thesisSubmission.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteSubmission(THESIS_ID, SUBMISSION_ID, STUDENT1_UUID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when submission belongs to different thesis', async () => {
      const thesis = { ...makeThesis(), period: makePeriod() };
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      const wrongSubmission = makeSubmission({
        thesisId: 'different-thesis-id',
      });
      prisma.thesisSubmission.findUnique.mockResolvedValue(wrongSubmission);

      await expect(
        service.deleteSubmission(THESIS_ID, SUBMISSION_ID, STUDENT1_UUID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when deadline has passed', async () => {
      const thesis = {
        ...makeThesis(),
        period: makePeriod({ phase1Deadline: new Date('2000-01-01') }),
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      const submission = makeSubmission({ phase: 1 });
      prisma.thesisSubmission.findUnique.mockResolvedValue(submission);

      await expect(
        service.deleteSubmission(THESIS_ID, SUBMISSION_ID, STUDENT1_UUID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow student2 to delete submission', async () => {
      setupDeleteMocks();

      const result = await service.deleteSubmission(
        THESIS_ID,
        SUBMISSION_ID,
        STUDENT2_UUID,
      );

      expect(result).toEqual({ message: 'Submission deleted successfully' });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getInstructorStudents
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getInstructorStudents', () => {
    it('should return theses without filters', async () => {
      const theses = [makeThesisWithRelations()];
      prisma.thesis.findMany.mockResolvedValue(theses);

      const result = await service.getInstructorStudents(INSTRUCTOR_UUID);

      expect(result).toEqual(theses);
      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { instructorId: INSTRUCTOR_UUID },
        }),
      );
    });

    it('should filter by periodId when provided', async () => {
      prisma.thesis.findMany.mockResolvedValue([]);

      await service.getInstructorStudents(INSTRUCTOR_UUID, {
        periodId: PERIOD_ID,
      } as any);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            instructorId: INSTRUCTOR_UUID,
            periodId: PERIOD_ID,
          }),
        }),
      );
    });

    it('should filter by status when provided', async () => {
      prisma.thesis.findMany.mockResolvedValue([]);

      await service.getInstructorStudents(INSTRUCTOR_UUID, {
        status: ThesisStatus.COMPLETED,
      } as any);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            instructorId: INSTRUCTOR_UUID,
            status: ThesisStatus.COMPLETED,
          }),
        }),
      );
    });

    it('should apply both periodId and status filters simultaneously', async () => {
      prisma.thesis.findMany.mockResolvedValue([]);

      await service.getInstructorStudents(INSTRUCTOR_UUID, {
        periodId: PERIOD_ID,
        status: ThesisStatus.IN_PROGRESS,
      } as any);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            instructorId: INSTRUCTOR_UUID,
            periodId: PERIOD_ID,
            status: ThesisStatus.IN_PROGRESS,
          },
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getAllTheses
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getAllTheses', () => {
    it('should return paginated results without filters', async () => {
      const theses = [makeThesisWithRelations()];
      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.thesis.count.mockResolvedValue(1);

      const result = await service.getAllTheses();

      expect(result).toEqual({
        data: theses,
        meta: expect.objectContaining({
          total: 1,
          page: 1,
          limit: 10,
          totalPages: 1,
        }),
      });
    });

    it('should apply pagination parameters', async () => {
      prisma.thesis.findMany.mockResolvedValue([]);
      prisma.thesis.count.mockResolvedValue(25);

      const result = await service.getAllTheses({
        page: 2,
        limit: 5,
      } as any);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 5,
          take: 5,
        }),
      );
      expect(result.meta).toEqual(
        expect.objectContaining({
          total: 25,
          page: 2,
          limit: 5,
          totalPages: 5,
        }),
      );
    });

    it('should filter by periodId', async () => {
      prisma.thesis.findMany.mockResolvedValue([]);
      prisma.thesis.count.mockResolvedValue(0);

      await service.getAllTheses({ periodId: PERIOD_ID } as any);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ periodId: PERIOD_ID }),
        }),
      );
    });

    it('should filter by status', async () => {
      prisma.thesis.findMany.mockResolvedValue([]);
      prisma.thesis.count.mockResolvedValue(0);

      await service.getAllTheses({
        status: ThesisStatus.COMPLETED,
      } as any);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: ThesisStatus.COMPLETED,
          }),
        }),
      );
    });

    it('should filter by search across student names and thesis title', async () => {
      prisma.thesis.findMany.mockResolvedValue([]);
      prisma.thesis.count.mockResolvedValue(0);

      await service.getAllTheses({ search: 'AI' } as any);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              {
                student1: {
                  fullName: { contains: 'AI', mode: 'insensitive' },
                },
              },
              {
                student2: {
                  fullName: { contains: 'AI', mode: 'insensitive' },
                },
              },
              {
                thesisTitle: { contains: 'AI', mode: 'insensitive' },
              },
            ],
          }),
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // markCompleted
  // ═══════════════════════════════════════════════════════════════════════════

  describe('markCompleted', () => {
    it('should mark thesis as completed', async () => {
      const thesis = {
        ...makeThesis({ status: ThesisStatus.PHASE2_SUBMITTED }),
        period: makePeriod({ status: 'EXECUTION' }),
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      const updatedThesis = makeThesis({ status: ThesisStatus.COMPLETED });
      prisma.thesis.update.mockResolvedValue(updatedThesis);

      const result = await service.markCompleted(THESIS_ID);

      expect(result).toEqual(updatedThesis);
      expect(prisma.thesis.update).toHaveBeenCalledWith({
        where: { id: THESIS_ID },
        data: expect.objectContaining({
          status: ThesisStatus.COMPLETED,
          completedAt: expect.any(Date),
        }),
      });
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(service.markCompleted(THESIS_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when period is ARCHIVED', async () => {
      const thesis = {
        ...makeThesis(),
        period: makePeriod({ status: 'ARCHIVED' }),
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      await expect(service.markCompleted(THESIS_ID)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when thesis is already completed', async () => {
      const thesis = {
        ...makeThesis({ status: ThesisStatus.COMPLETED }),
        period: makePeriod({ status: 'EXECUTION' }),
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      await expect(service.markCompleted(THESIS_ID)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should emit THESIS_COMPLETED event', async () => {
      const thesis = {
        ...makeThesis({ status: ThesisStatus.PHASE2_SUBMITTED }),
        period: makePeriod({ status: 'EXECUTION' }),
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      const updatedThesis = makeThesis({
        status: ThesisStatus.COMPLETED,
        thesisTitle: 'AI Research',
      });
      prisma.thesis.update.mockResolvedValue(updatedThesis);

      await service.markCompleted(THESIS_ID);

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.THESIS_COMPLETED,
        expect.objectContaining({
          thesisId: THESIS_ID,
          thesisTitle: 'AI Research',
          instructorId: INSTRUCTOR_UUID,
          student1Id: STUDENT1_UUID,
          student2Id: STUDENT2_UUID,
        }),
      );
    });

    it('should allow marking completed when period is null', async () => {
      const thesis = {
        ...makeThesis({ status: ThesisStatus.IN_PROGRESS }),
        period: null,
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);

      const updatedThesis = makeThesis({ status: ThesisStatus.COMPLETED });
      prisma.thesis.update.mockResolvedValue(updatedThesis);

      const result = await service.markCompleted(THESIS_ID);

      expect(result.status).toBe(ThesisStatus.COMPLETED);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getStats
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getStats', () => {
    it('should return correct counts per status', async () => {
      prisma.thesis.count
        .mockResolvedValueOnce(10) // total
        .mockResolvedValueOnce(3) // inProgress
        .mockResolvedValueOnce(2) // phase1Submitted
        .mockResolvedValueOnce(4) // phase2Submitted
        .mockResolvedValueOnce(1); // completed

      const result = await service.getStats(PERIOD_ID);

      expect(result).toEqual({
        total: 10,
        inProgress: 3,
        phase1Submitted: 2,
        phase2Submitted: 4,
        completed: 1,
      });

      // Verify all count calls use the periodId filter
      expect(prisma.thesis.count).toHaveBeenCalledTimes(5);
      expect(prisma.thesis.count).toHaveBeenCalledWith({
        where: { periodId: PERIOD_ID },
      });
      expect(prisma.thesis.count).toHaveBeenCalledWith({
        where: {
          periodId: PERIOD_ID,
          status: ThesisStatus.IN_PROGRESS,
        },
      });
      expect(prisma.thesis.count).toHaveBeenCalledWith({
        where: {
          periodId: PERIOD_ID,
          status: ThesisStatus.PHASE1_SUBMITTED,
        },
      });
      expect(prisma.thesis.count).toHaveBeenCalledWith({
        where: {
          periodId: PERIOD_ID,
          status: ThesisStatus.PHASE2_SUBMITTED,
        },
      });
      expect(prisma.thesis.count).toHaveBeenCalledWith({
        where: {
          periodId: PERIOD_ID,
          status: ThesisStatus.COMPLETED,
        },
      });
    });

    it('should return all zeros for period with no theses', async () => {
      prisma.thesis.count.mockResolvedValue(0);

      const result = await service.getStats('empty-period');

      expect(result).toEqual({
        total: 0,
        inProgress: 0,
        phase1Submitted: 0,
        phase2Submitted: 0,
        completed: 0,
      });
    });
  });
});
