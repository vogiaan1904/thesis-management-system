import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  PreThesisApplicationStatus,
  TopicStatus,
  SubmissionType,
  UserRole,
} from '@prisma/client';
import { PreThesisApplicationsService } from './pre-thesis-applications.service';
import { PreThesisApplicationsGateway } from './pre-thesis-applications.gateway';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppConfigService } from '../../shared/services/config.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import { ReviewDecision } from './dto/review-application.dto';
import * as fs from 'fs';

jest.mock('fs', () => {
  const actual = jest.requireActual('fs');
  return { ...actual, unlinkSync: jest.fn() };
});

// ---------------------------------------------------------------------------
// Helpers / Fixtures
// ---------------------------------------------------------------------------

const STUDENT_ID = 'student-uuid-1';
const INSTRUCTOR_ID = 'instructor-uuid-1';
const TOPIC_ID = 'topic-uuid-1';
const APPLICATION_ID = 'app-uuid-1';
const PERIOD_ID = 'period-uuid-1';
const SUBMISSION_ID = 'sub-uuid-1';

function makePeriod(overrides: Record<string, unknown> = {}) {
  return {
    id: PERIOD_ID,
    code: 'HK22525',
    status: 'REGISTRATION',
    registrationStartDate: new Date('2020-01-01'),
    registrationEndDate: new Date('2099-12-31'),
    phase1Deadline: new Date('2099-06-01'),
    phase2Deadline: new Date('2099-12-01'),
    maxApplicationsPerStudent: 3,
    autoTransition: true,
    isActive: true,
    ...overrides,
  };
}

function makeTopic(overrides: Record<string, unknown> = {}) {
  const period = makePeriod();
  return {
    id: TOPIC_ID,
    topicCode: 'PT001',
    title: 'Test Topic',
    status: TopicStatus.ACTIVE,
    maxStudents: 5,
    currentStudents: 0,
    instructorId: INSTRUCTOR_ID,
    periodId: PERIOD_ID,
    period,
    instructor: {
      id: INSTRUCTOR_ID,
      userId: 'INS001',
      fullName: 'Dr. Smith',
      email: 'smith@uni.edu',
    },
    ...overrides,
  };
}

function makeApplication(overrides: Record<string, unknown> = {}) {
  return {
    id: APPLICATION_ID,
    studentId: STUDENT_ID,
    topicId: TOPIC_ID,
    periodId: PERIOD_ID,
    status: PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW,
    motivationLetter: 'I am interested',
    instructorComment: null,
    adminComment: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date(),
    student: {
      id: STUDENT_ID,
      userId: 'ITCSIU22001',
      fullName: 'John Student',
      email: 'john@uni.edu',
      program: 'CQ',
    },
    topic: {
      ...makeTopic(),
      instructor: {
        id: INSTRUCTOR_ID,
        userId: 'INS001',
        fullName: 'Dr. Smith',
        email: 'smith@uni.edu',
      },
    },
    ...overrides,
  };
}

function makeSubmission(overrides: Record<string, unknown> = {}) {
  return {
    id: SUBMISSION_ID,
    applicationId: APPLICATION_ID,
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

// ---------------------------------------------------------------------------
// Test Suite
// ---------------------------------------------------------------------------

describe('PreThesisApplicationsService', () => {
  let service: PreThesisApplicationsService;
  let prisma: MockPrismaService;
  let gateway: { notifyNewApplication: jest.Mock; notifyStatusChange: jest.Mock };
  let eventEmitter: { emit: jest.Mock };
  let configService: { appConfig: Record<string, unknown> };

  beforeEach(async () => {
    prisma = createMockPrismaService();

    gateway = {
      notifyNewApplication: jest.fn(),
      notifyStatusChange: jest.fn(),
    };

    eventEmitter = {
      emit: jest.fn(),
    };

    configService = {
      appConfig: {
        registrationStartDate: '2020-01-01',
        registrationEndDate: '2099-12-31',
        maxApplicationsPerStudent: 3,
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PreThesisApplicationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AppConfigService, useValue: configService },
        { provide: PreThesisApplicationsGateway, useValue: gateway },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<PreThesisApplicationsService>(
      PreThesisApplicationsService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ========================================================================
  // applyForTopic
  // ========================================================================
  describe('applyForTopic', () => {
    const applyDto = { topicId: TOPIC_ID, motivationLetter: 'I am motivated' };

    it('should create an application (happy path)', async () => {
      const topic = makeTopic();
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);
      prisma.preThesisApplication.count.mockResolvedValue(0);

      const created = makeApplication();
      prisma.preThesisApplication.create.mockResolvedValue(created);

      const result = await service.applyForTopic(STUDENT_ID, applyDto);

      expect(result).toEqual(created);
      expect(prisma.preThesisApplication.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            studentId: STUDENT_ID,
            topicId: TOPIC_ID,
            periodId: PERIOD_ID,
            status: PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW,
          }),
        }),
      );
      expect(gateway.notifyNewApplication).toHaveBeenCalledWith(created);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.APPLICATION_SUBMITTED,
        expect.objectContaining({
          applicationId: created.id,
          studentId: STUDENT_ID,
          instructorId: INSTRUCTOR_ID,
        }),
      );
    });

    it('should throw NotFoundException when topic not found', async () => {
      prisma.preThesisTopic.findUnique.mockResolvedValue(null);

      await expect(
        service.applyForTopic(STUDENT_ID, applyDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw when period status is not REGISTRATION', async () => {
      const topic = makeTopic({
        period: makePeriod({ status: 'REVIEW' }),
      });
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);

      await expect(
        service.applyForTopic(STUDENT_ID, applyDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when registration has not started yet', async () => {
      const topic = makeTopic({
        period: makePeriod({
          status: 'REGISTRATION',
          registrationStartDate: new Date('2099-01-01'),
        }),
      });
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);

      await expect(
        service.applyForTopic(STUDENT_ID, applyDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when registration has ended', async () => {
      const topic = makeTopic({
        period: makePeriod({
          status: 'REGISTRATION',
          registrationEndDate: new Date('2020-01-01'),
        }),
      });
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);

      await expect(
        service.applyForTopic(STUDENT_ID, applyDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when topic is not ACTIVE', async () => {
      const topic = makeTopic({ status: TopicStatus.INACTIVE });
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);

      await expect(
        service.applyForTopic(STUDENT_ID, applyDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when topic is full', async () => {
      const topic = makeTopic({ maxStudents: 2, currentStudents: 2 });
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);

      await expect(
        service.applyForTopic(STUDENT_ID, applyDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException when already applied', async () => {
      const topic = makeTopic();
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);
      prisma.preThesisApplication.findUnique.mockResolvedValue(
        makeApplication(),
      );

      await expect(
        service.applyForTopic(STUDENT_ID, applyDto),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw when max applications reached', async () => {
      const topic = makeTopic();
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);
      prisma.preThesisApplication.count.mockResolvedValue(3);

      await expect(
        service.applyForTopic(STUDENT_ID, applyDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should fall back to global config when topic has no period', async () => {
      const topic = makeTopic({ period: null, periodId: null });
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);
      prisma.preThesisApplication.count.mockResolvedValue(0);

      const created = makeApplication();
      prisma.preThesisApplication.create.mockResolvedValue(created);

      const result = await service.applyForTopic(STUDENT_ID, applyDto);

      expect(result).toEqual(created);
    });

    it('should throw when global config dates are closed (no period)', async () => {
      const topic = makeTopic({ period: null, periodId: null });
      prisma.preThesisTopic.findUnique.mockResolvedValue(topic);

      configService.appConfig.registrationStartDate = '2020-01-01';
      configService.appConfig.registrationEndDate = '2020-02-01';

      await expect(
        service.applyForTopic(STUDENT_ID, applyDto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================================
  // reviewApplication
  // ========================================================================
  describe('reviewApplication', () => {
    const acceptDto = {
      applicationId: APPLICATION_ID,
      decision: ReviewDecision.ACCEPT,
      comment: 'Great application',
    };

    const rejectDto = {
      applicationId: APPLICATION_ID,
      decision: ReviewDecision.REJECT,
      comment: 'Not suitable',
    };

    it('should accept an application (happy path)', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(makePeriod());

      // Inside transaction (mock passes itself)
      const topicInTx = makeTopic();
      prisma.preThesisTopic.findUnique.mockResolvedValue(topicInTx);
      prisma.preThesisApplication.findFirst.mockResolvedValue(null);

      const updatedApp = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      });
      prisma.preThesisApplication.update.mockResolvedValue(updatedApp);
      prisma.preThesisTopic.update.mockResolvedValue({});

      const result = await service.reviewApplication(INSTRUCTOR_ID, acceptDto);

      expect(result).toEqual(updatedApp);
      expect(prisma.preThesisTopic.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: TOPIC_ID },
          data: expect.objectContaining({
            currentStudents: { increment: 1 },
          }),
        }),
      );
      expect(gateway.notifyStatusChange).toHaveBeenCalledWith(updatedApp);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.APPLICATION_REVIEWED,
        expect.objectContaining({
          applicationId: updatedApp.id,
          decision: 'ACCEPT',
        }),
      );
    });

    it('should mark topic FULL when slots are exhausted on accept', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(makePeriod());

      const topicInTx = makeTopic({ maxStudents: 3, currentStudents: 2 });
      prisma.preThesisTopic.findUnique.mockResolvedValue(topicInTx);
      prisma.preThesisApplication.findFirst.mockResolvedValue(null);

      const updatedApp = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      });
      prisma.preThesisApplication.update.mockResolvedValue(updatedApp);
      prisma.preThesisTopic.update.mockResolvedValue({});

      await service.reviewApplication(INSTRUCTOR_ID, acceptDto);

      expect(prisma.preThesisTopic.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: TopicStatus.FULL,
          }),
        }),
      );
    });

    it('should reject an application (happy path)', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(makePeriod());

      const updatedApp = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_DENIED,
      });
      prisma.preThesisApplication.update.mockResolvedValue(updatedApp);

      const result = await service.reviewApplication(INSTRUCTOR_ID, rejectDto);

      expect(result).toEqual(updatedApp);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.APPLICATION_REVIEWED,
        expect.objectContaining({ decision: 'REJECT' }),
      );
    });

    it('should throw NotFoundException when application not found', async () => {
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);

      await expect(
        service.reviewApplication(INSTRUCTOR_ID, acceptDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when instructor does not own topic', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.reviewApplication('other-instructor', acceptDto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw when application already reviewed', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.reviewApplication(INSTRUCTOR_ID, acceptDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow review when period is REGISTRATION', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'REGISTRATION' }),
      );

      prisma.preThesisTopic.findUnique.mockResolvedValue(makeTopic());
      prisma.preThesisApplication.findFirst.mockResolvedValue(null);
      const updatedApp = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      });
      prisma.preThesisApplication.update.mockResolvedValue(updatedApp);
      prisma.preThesisTopic.update.mockResolvedValue({});

      await expect(
        service.reviewApplication(INSTRUCTOR_ID, acceptDto),
      ).resolves.toBeDefined();
    });

    it('should allow review when period is REVIEW', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'REVIEW' }),
      );

      const updatedApp = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_DENIED,
      });
      prisma.preThesisApplication.update.mockResolvedValue(updatedApp);

      await expect(
        service.reviewApplication(INSTRUCTOR_ID, rejectDto),
      ).resolves.toBeDefined();
    });

    it('should throw when period is ARCHIVED', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'ARCHIVED' }),
      );

      await expect(
        service.reviewApplication(INSTRUCTOR_ID, acceptDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when student already has accepted application for period', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(makePeriod());

      prisma.preThesisTopic.findUnique.mockResolvedValue(makeTopic());
      prisma.preThesisApplication.findFirst.mockResolvedValue(
        makeApplication({
          id: 'other-app',
          status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        }),
      );

      await expect(
        service.reviewApplication(INSTRUCTOR_ID, acceptDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when topic is full on accept', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(makePeriod());

      prisma.preThesisTopic.findUnique.mockResolvedValue(
        makeTopic({ maxStudents: 2, currentStudents: 2 }),
      );

      await expect(
        service.reviewApplication(INSTRUCTOR_ID, acceptDto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================================
  // getMyApplications
  // ========================================================================
  describe('getMyApplications', () => {
    it('should return applications without filters', async () => {
      const apps = [makeApplication()];
      prisma.preThesisApplication.findMany.mockResolvedValue(apps);

      const result = await service.getMyApplications(STUDENT_ID);

      expect(result).toEqual(apps);
      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { studentId: STUDENT_ID },
        }),
      );
    });

    it('should filter by status', async () => {
      prisma.preThesisApplication.findMany.mockResolvedValue([]);

      await service.getMyApplications(STUDENT_ID, {
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      } as any);

      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            studentId: STUDENT_ID,
            status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
          }),
        }),
      );
    });

    it('should filter by periodId', async () => {
      prisma.preThesisApplication.findMany.mockResolvedValue([]);

      await service.getMyApplications(STUDENT_ID, { periodId: PERIOD_ID } as any);

      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            studentId: STUDENT_ID,
            periodId: PERIOD_ID,
          }),
        }),
      );
    });
  });

  // ========================================================================
  // getInstructorApplications
  // ========================================================================
  describe('getInstructorApplications', () => {
    it('should return paginated applications without filters', async () => {
      const apps = [makeApplication()];
      prisma.preThesisApplication.findMany.mockResolvedValue(apps);
      prisma.preThesisApplication.count.mockResolvedValue(1);

      const result = await service.getInstructorApplications(INSTRUCTOR_ID);

      expect(result.data).toEqual(apps);
      expect(result.meta).toEqual(
        expect.objectContaining({ total: 1, page: 1 }),
      );
    });

    it('should apply status and periodId filters', async () => {
      prisma.preThesisApplication.findMany.mockResolvedValue([]);
      prisma.preThesisApplication.count.mockResolvedValue(0);

      await service.getInstructorApplications(INSTRUCTOR_ID, {
        status: PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW,
        periodId: PERIOD_ID,
      } as any);

      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            topic: { instructorId: INSTRUCTOR_ID },
            status: PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW,
            periodId: PERIOD_ID,
          }),
        }),
      );
    });

    it('should respect pagination params', async () => {
      prisma.preThesisApplication.findMany.mockResolvedValue([]);
      prisma.preThesisApplication.count.mockResolvedValue(25);

      const result = await service.getInstructorApplications(INSTRUCTOR_ID, {
        page: 2,
        limit: 5,
      } as any);

      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 5, take: 5 }),
      );
      expect(result.meta).toEqual(
        expect.objectContaining({ total: 25, page: 2, limit: 5, totalPages: 5 }),
      );
    });
  });

  // ========================================================================
  // withdrawApplication
  // ========================================================================
  describe('withdrawApplication', () => {
    it('should withdraw a pending application', async () => {
      const application = makeApplication({
        student: { id: STUDENT_ID, fullName: 'John Student' },
        topic: { topicCode: 'PT001', instructorId: INSTRUCTOR_ID },
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.preThesisApplication.delete.mockResolvedValue(application);

      const result = await service.withdrawApplication(
        STUDENT_ID,
        APPLICATION_ID,
      );

      expect(result).toEqual({ message: 'Application withdrawn successfully' });
      expect(prisma.preThesisApplication.delete).toHaveBeenCalledWith({
        where: { id: APPLICATION_ID },
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.APPLICATION_WITHDRAWN,
        expect.objectContaining({
          applicationId: APPLICATION_ID,
          previousStatus: PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW,
        }),
      );
    });

    it('should withdraw a denied application', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_DENIED,
        student: { id: STUDENT_ID, fullName: 'John Student' },
        topic: { topicCode: 'PT001', instructorId: INSTRUCTOR_ID },
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.preThesisApplication.delete.mockResolvedValue(application);

      const result = await service.withdrawApplication(
        STUDENT_ID,
        APPLICATION_ID,
      );

      expect(result).toEqual({ message: 'Application withdrawn successfully' });
    });

    it('should throw NotFoundException when application not found', async () => {
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);

      await expect(
        service.withdrawApplication(STUDENT_ID, APPLICATION_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when not owner', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.withdrawApplication('other-student', APPLICATION_ID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw when trying to withdraw an accepted application', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.withdrawApplication(STUDENT_ID, APPLICATION_ID),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================================
  // updateApplication
  // ========================================================================
  describe('updateApplication', () => {
    const updateDto = { motivationLetter: 'Updated motivation' };

    it('should update a pending application', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const updated = makeApplication({ motivationLetter: 'Updated motivation' });
      prisma.preThesisApplication.update.mockResolvedValue(updated);

      const result = await service.updateApplication(
        STUDENT_ID,
        APPLICATION_ID,
        updateDto,
      );

      expect(result).toEqual(updated);
      expect(prisma.preThesisApplication.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: APPLICATION_ID },
          data: updateDto,
        }),
      );
    });

    it('should throw NotFoundException when application not found', async () => {
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);

      await expect(
        service.updateApplication(STUDENT_ID, APPLICATION_ID, updateDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when not owner', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.updateApplication('other-student', APPLICATION_ID, updateDto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw when application is not pending', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.updateApplication(STUDENT_ID, APPLICATION_ID, updateDto),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================================
  // getAllApplications
  // ========================================================================
  describe('getAllApplications', () => {
    it('should use default status filter when no status provided', async () => {
      prisma.preThesisApplication.findMany.mockResolvedValue([]);
      prisma.preThesisApplication.count.mockResolvedValue(0);

      await service.getAllApplications();

      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: {
              in: [
                PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
                PreThesisApplicationStatus.VERIFIED,
                PreThesisApplicationStatus.INVALID_CREDITS,
                PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
                PreThesisApplicationStatus.ADMIN_REVOKED,
              ],
            },
          }),
        }),
      );
    });

    it('should use explicit status when provided', async () => {
      prisma.preThesisApplication.findMany.mockResolvedValue([]);
      prisma.preThesisApplication.count.mockResolvedValue(0);

      await service.getAllApplications({
        status: PreThesisApplicationStatus.VERIFIED,
      } as any);

      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: PreThesisApplicationStatus.VERIFIED,
          }),
        }),
      );
    });

    it('should filter by periodId', async () => {
      prisma.preThesisApplication.findMany.mockResolvedValue([]);
      prisma.preThesisApplication.count.mockResolvedValue(0);

      await service.getAllApplications({ periodId: PERIOD_ID } as any);

      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ periodId: PERIOD_ID }),
        }),
      );
    });

    it('should respect pagination', async () => {
      prisma.preThesisApplication.findMany.mockResolvedValue([]);
      prisma.preThesisApplication.count.mockResolvedValue(30);

      const result = await service.getAllApplications({ page: 3, limit: 5 } as any);

      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 5 }),
      );
      expect(result.meta).toEqual(
        expect.objectContaining({ total: 30, page: 3, totalPages: 6 }),
      );
    });
  });

  // ========================================================================
  // getInstructorPreThesisStudents
  // ========================================================================
  describe('getInstructorPreThesisStudents', () => {
    it('should return accepted/verified students without period filter', async () => {
      const apps = [makeApplication()];
      prisma.preThesisApplication.findMany.mockResolvedValue(apps);
      prisma.preThesisApplication.count.mockResolvedValue(1);

      const result = await service.getInstructorPreThesisStudents(INSTRUCTOR_ID);

      expect(result.data).toEqual(apps);
      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            topic: { instructorId: INSTRUCTOR_ID },
            status: {
              in: [
                PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
                PreThesisApplicationStatus.VERIFIED,
              ],
            },
          }),
        }),
      );
    });

    it('should filter by periodId', async () => {
      prisma.preThesisApplication.findMany.mockResolvedValue([]);
      prisma.preThesisApplication.count.mockResolvedValue(0);

      await service.getInstructorPreThesisStudents(INSTRUCTOR_ID, {
        periodId: PERIOD_ID,
      } as any);

      expect(prisma.preThesisApplication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            periodId: PERIOD_ID,
          }),
        }),
      );
    });
  });

  // ========================================================================
  // getApplicationDetail
  // ========================================================================
  describe('getApplicationDetail', () => {
    it('should return application detail (happy path)', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const result = await service.getApplicationDetail(
        STUDENT_ID,
        APPLICATION_ID,
      );

      expect(result).toEqual(application);
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);

      await expect(
        service.getApplicationDetail(STUDENT_ID, APPLICATION_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when not owner', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.getApplicationDetail('other-student', APPLICATION_ID),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ========================================================================
  // getApplicationDetailForInstructor
  // ========================================================================
  describe('getApplicationDetailForInstructor', () => {
    it('should return application detail for the owning instructor', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const result = await service.getApplicationDetailForInstructor(
        INSTRUCTOR_ID,
        APPLICATION_ID,
      );

      expect(result).toEqual(application);
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);

      await expect(
        service.getApplicationDetailForInstructor(
          INSTRUCTOR_ID,
          APPLICATION_ID,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when wrong instructor', async () => {
      const application = makeApplication();
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.getApplicationDetailForInstructor(
          'other-instructor',
          APPLICATION_ID,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ========================================================================
  // createSubmission
  // ========================================================================
  describe('createSubmission', () => {
    const reportDto = {
      type: SubmissionType.REPORT,
      phase: 1,
      description: 'Phase 1 report',
    };

    const repoDto = {
      type: SubmissionType.REPOSITORY,
      phase: 1,
      repositoryUrl: 'https://github.com/user/project',
      repositoryName: 'My Project',
      description: 'Repo submission',
    };

    const mockFile = {
      originalname: 'report.pdf',
      path: '/uploads/report.pdf',
      size: 1024,
      mimetype: 'application/pdf',
    } as Express.Multer.File;

    it('should create a REPORT submission (happy path)', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        period: makePeriod(),
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const submission = makeSubmission();
      prisma.preThesisSubmission.create.mockResolvedValue(submission);

      const result = await service.createSubmission(
        STUDENT_ID,
        APPLICATION_ID,
        reportDto,
        mockFile,
      );

      expect(result).toEqual(submission);
      expect(prisma.preThesisSubmission.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          applicationId: APPLICATION_ID,
          type: SubmissionType.REPORT,
          phase: 1,
          fileName: 'report.pdf',
          filePath: '/uploads/report.pdf',
          fileSize: 1024,
          mimeType: 'application/pdf',
        }),
      });
    });

    it('should create a REPOSITORY submission (happy path)', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.VERIFIED,
        period: makePeriod(),
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const submission = makeSubmission({ type: SubmissionType.REPOSITORY });
      prisma.preThesisSubmission.create.mockResolvedValue(submission);

      const result = await service.createSubmission(
        STUDENT_ID,
        APPLICATION_ID,
        repoDto,
      );

      expect(result).toEqual(submission);
      expect(prisma.preThesisSubmission.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          repositoryUrl: 'https://github.com/user/project',
          repositoryName: 'My Project',
        }),
      });
    });

    it('should throw NotFoundException when application not found', async () => {
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);

      await expect(
        service.createSubmission(STUDENT_ID, APPLICATION_ID, reportDto, mockFile),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when not owner', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        period: makePeriod(),
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.createSubmission('other-student', APPLICATION_ID, reportDto, mockFile),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw when application status is not accepted or verified', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW,
        period: makePeriod(),
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.createSubmission(STUDENT_ID, APPLICATION_ID, reportDto, mockFile),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw when period is ARCHIVED', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        period: makePeriod({ status: 'ARCHIVED' }),
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.createSubmission(STUDENT_ID, APPLICATION_ID, reportDto, mockFile),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when phase deadline has passed', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        period: makePeriod({
          status: 'EXECUTION',
          phase1Deadline: new Date('2020-01-01'),
        }),
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.createSubmission(STUDENT_ID, APPLICATION_ID, reportDto, mockFile),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when file is missing for REPORT submission', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        period: makePeriod(),
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.createSubmission(STUDENT_ID, APPLICATION_ID, reportDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when URL is missing for REPOSITORY submission', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        period: makePeriod(),
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const dtoNoUrl = {
        type: SubmissionType.REPOSITORY,
        phase: 1,
        description: 'Repo',
      };

      await expect(
        service.createSubmission(STUDENT_ID, APPLICATION_ID, dtoNoUrl),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================================
  // getSubmissions
  // ========================================================================
  describe('getSubmissions', () => {
    it('should return submissions for student owner', async () => {
      const application = makeApplication({
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const subs = [makeSubmission()];
      prisma.preThesisSubmission.findMany.mockResolvedValue(subs);

      const result = await service.getSubmissions(
        STUDENT_ID,
        UserRole.STUDENT,
        APPLICATION_ID,
      );

      expect(result).toEqual(subs);
    });

    it('should return submissions for instructor owner', async () => {
      const application = makeApplication({
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const subs = [makeSubmission()];
      prisma.preThesisSubmission.findMany.mockResolvedValue(subs);

      const result = await service.getSubmissions(
        INSTRUCTOR_ID,
        UserRole.INSTRUCTOR,
        APPLICATION_ID,
      );

      expect(result).toEqual(subs);
    });

    it('should throw ForbiddenException for unauthorized student', async () => {
      const application = makeApplication({
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.getSubmissions(
          'other-student',
          UserRole.STUDENT,
          APPLICATION_ID,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException for unauthorized instructor', async () => {
      const application = makeApplication({
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.getSubmissions(
          'other-instructor',
          UserRole.INSTRUCTOR,
          APPLICATION_ID,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should filter by phase when provided', async () => {
      const application = makeApplication({
        topic: makeTopic(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.preThesisSubmission.findMany.mockResolvedValue([]);

      await service.getSubmissions(
        STUDENT_ID,
        UserRole.STUDENT,
        APPLICATION_ID,
        2,
      );

      expect(prisma.preThesisSubmission.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            applicationId: APPLICATION_ID,
            phase: 2,
          }),
        }),
      );
    });

    it('should throw NotFoundException when application not found', async () => {
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);

      await expect(
        service.getSubmissions(STUDENT_ID, UserRole.STUDENT, APPLICATION_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========================================================================
  // getSubmissionById
  // ========================================================================
  describe('getSubmissionById', () => {
    it('should return a submission by id', async () => {
      const submission = makeSubmission();
      prisma.preThesisSubmission.findUnique.mockResolvedValue(submission);

      const result = await service.getSubmissionById(SUBMISSION_ID);

      expect(result).toEqual(submission);
      expect(prisma.preThesisSubmission.findUnique).toHaveBeenCalledWith({
        where: { id: SUBMISSION_ID },
      });
    });
  });

  // ========================================================================
  // deleteSubmission
  // ========================================================================
  describe('deleteSubmission', () => {
    it('should delete a submission (happy path)', async () => {
      const application = makeApplication({
        period: makePeriod(),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const submission = makeSubmission();
      prisma.preThesisSubmission.findUnique.mockResolvedValue(submission);
      prisma.preThesisSubmission.delete.mockResolvedValue(submission);

      const result = await service.deleteSubmission(
        STUDENT_ID,
        APPLICATION_ID,
        SUBMISSION_ID,
      );

      expect(result).toEqual({ message: 'Submission deleted successfully' });
      expect(fs.unlinkSync).toHaveBeenCalledWith('/uploads/report.pdf');
      expect(prisma.preThesisSubmission.delete).toHaveBeenCalledWith({
        where: { id: SUBMISSION_ID },
      });
    });

    it('should throw NotFoundException when application not found', async () => {
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteSubmission(STUDENT_ID, APPLICATION_ID, SUBMISSION_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when not owner', async () => {
      const application = makeApplication({ period: makePeriod() });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.deleteSubmission('other-student', APPLICATION_ID, SUBMISSION_ID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when submission not found', async () => {
      const application = makeApplication({ period: makePeriod() });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.preThesisSubmission.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteSubmission(STUDENT_ID, APPLICATION_ID, SUBMISSION_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw when submission belongs to a different application', async () => {
      const application = makeApplication({ period: makePeriod() });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const submission = makeSubmission({ applicationId: 'other-app' });
      prisma.preThesisSubmission.findUnique.mockResolvedValue(submission);

      await expect(
        service.deleteSubmission(STUDENT_ID, APPLICATION_ID, SUBMISSION_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when deadline has passed', async () => {
      const application = makeApplication({
        period: makePeriod({ phase1Deadline: new Date('2020-01-01') }),
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const submission = makeSubmission({ phase: 1 });
      prisma.preThesisSubmission.findUnique.mockResolvedValue(submission);

      await expect(
        service.deleteSubmission(STUDENT_ID, APPLICATION_ID, SUBMISSION_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should handle file cleanup error gracefully', async () => {
      const application = makeApplication({ period: makePeriod() });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const submission = makeSubmission();
      prisma.preThesisSubmission.findUnique.mockResolvedValue(submission);
      prisma.preThesisSubmission.delete.mockResolvedValue(submission);

      (fs.unlinkSync as jest.Mock).mockImplementation(() => {
        throw new Error('ENOENT');
      });

      const result = await service.deleteSubmission(
        STUDENT_ID,
        APPLICATION_ID,
        SUBMISSION_ID,
      );

      expect(result).toEqual({ message: 'Submission deleted successfully' });
    });

    it('should skip file cleanup when no filePath', async () => {
      const application = makeApplication({ period: makePeriod() });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      const submission = makeSubmission({ filePath: null });
      prisma.preThesisSubmission.findUnique.mockResolvedValue(submission);
      prisma.preThesisSubmission.delete.mockResolvedValue(submission);

      await service.deleteSubmission(STUDENT_ID, APPLICATION_ID, SUBMISSION_ID);

      expect(fs.unlinkSync).not.toHaveBeenCalled();
    });
  });

  // ========================================================================
  // revokeApplication
  // ========================================================================
  describe('revokeApplication', () => {
    it('should revoke an accepted application with slot decrement', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        student: { id: STUDENT_ID, fullName: 'John Student' },
        topic: {
          id: TOPIC_ID,
          topicCode: 'PT001',
          title: 'Test Topic',
          instructorId: INSTRUCTOR_ID,
          periodId: PERIOD_ID,
        },
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(makePeriod());

      const updated = {
        ...application,
        status: PreThesisApplicationStatus.ADMIN_REVOKED,
        student: { id: STUDENT_ID, fullName: 'John Student' },
        topic: {
          id: TOPIC_ID,
          topicCode: 'PT001',
          title: 'Test Topic',
          instructorId: INSTRUCTOR_ID,
        },
      };
      prisma.preThesisApplication.update.mockResolvedValue(updated);
      prisma.preThesisTopic.update.mockResolvedValue({});

      const result = await service.revokeApplication(
        APPLICATION_ID,
        'Admin comment',
      );

      expect(result).toEqual(updated);
      expect(prisma.preThesisTopic.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: TOPIC_ID },
          data: expect.objectContaining({
            currentStudents: { decrement: 1 },
            status: TopicStatus.ACTIVE,
          }),
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.APPLICATION_REVOKED,
        expect.objectContaining({
          applicationId: updated.id,
          adminComment: 'Admin comment',
        }),
      );
    });

    it('should revoke a non-accepted revokable status without slot decrement', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INVALID_CREDITS,
        student: { id: STUDENT_ID, fullName: 'John Student' },
        topic: {
          id: TOPIC_ID,
          topicCode: 'PT001',
          title: 'Test Topic',
          instructorId: INSTRUCTOR_ID,
          periodId: PERIOD_ID,
        },
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(makePeriod());

      const updated = {
        ...application,
        status: PreThesisApplicationStatus.ADMIN_REVOKED,
        student: { id: STUDENT_ID, fullName: 'John Student' },
        topic: {
          id: TOPIC_ID,
          topicCode: 'PT001',
          title: 'Test Topic',
          instructorId: INSTRUCTOR_ID,
        },
      };
      prisma.preThesisApplication.update.mockResolvedValue(updated);

      await service.revokeApplication(APPLICATION_ID);

      // Should NOT decrement topic slots since INVALID_CREDITS is not accepted/verified
      expect(prisma.preThesisTopic.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when application not found', async () => {
      prisma.preThesisApplication.findUnique.mockResolvedValue(null);

      await expect(
        service.revokeApplication(APPLICATION_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw when status is not revokable', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW,
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);

      await expect(
        service.revokeApplication(APPLICATION_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when period is ARCHIVED', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
        topic: {
          ...makeTopic(),
          id: TOPIC_ID,
          topicCode: 'PT001',
          title: 'Test Topic',
          instructorId: INSTRUCTOR_ID,
          periodId: PERIOD_ID,
        },
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(
        makePeriod({ status: 'ARCHIVED' }),
      );

      await expect(
        service.revokeApplication(APPLICATION_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should emit APPLICATION_REVOKED event', async () => {
      const application = makeApplication({
        status: PreThesisApplicationStatus.VERIFIED,
        student: { id: STUDENT_ID, fullName: 'John Student' },
        topic: {
          id: TOPIC_ID,
          topicCode: 'PT001',
          title: 'Test Topic',
          instructorId: INSTRUCTOR_ID,
          periodId: PERIOD_ID,
        },
      });
      prisma.preThesisApplication.findUnique.mockResolvedValue(application);
      prisma.period.findUnique.mockResolvedValue(makePeriod());

      const updated = {
        id: APPLICATION_ID,
        status: PreThesisApplicationStatus.ADMIN_REVOKED,
        student: { id: STUDENT_ID, fullName: 'John Student' },
        topic: {
          id: TOPIC_ID,
          topicCode: 'PT001',
          title: 'Test Topic',
          instructorId: INSTRUCTOR_ID,
        },
      };
      prisma.preThesisApplication.update.mockResolvedValue(updated);
      prisma.preThesisTopic.update.mockResolvedValue({});

      await service.revokeApplication(APPLICATION_ID, 'Revoked by admin');

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.APPLICATION_REVOKED,
        expect.objectContaining({
          applicationId: APPLICATION_ID,
          studentId: STUDENT_ID,
          instructorId: INSTRUCTOR_ID,
          topicCode: 'PT001',
          topicTitle: 'Test Topic',
          adminComment: 'Revoked by admin',
        }),
      );
    });
  });
});
