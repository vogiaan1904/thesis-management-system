import { Test, TestingModule } from '@nestjs/testing';
import type { Express } from 'express';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { SubmissionType } from '@prisma/client';
import { PreThesisService } from './pre-thesis.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

const STUDENT_ID = 'student-uuid-1';
const INSTRUCTOR_ID = 'instructor-uuid-1';
const PRE_THESIS_ID = 'pre-thesis-uuid-1';
const PERIOD_ID = 'period-uuid-1';
const TOPIC_ID = 'topic-uuid-1';
const SUBMISSION_ID = 'sub-uuid-1';

function makePeriod(overrides: Record<string, unknown> = {}) {
  return {
    id: PERIOD_ID,
    code: 'SEM2-2525',
    status: 'EXECUTION',
    submissionDeadline: new Date('2099-12-01'),
    ...overrides,
  };
}

function makeTopic(overrides: Record<string, unknown> = {}) {
  return {
    id: TOPIC_ID,
    title: 'Test Topic',
    topicCode: 'PT001',
    instructorId: INSTRUCTOR_ID,
    ...overrides,
  };
}

function makePreThesis(overrides: Record<string, unknown> = {}) {
  return {
    id: PRE_THESIS_ID,
    periodId: PERIOD_ID,
    studentId: STUDENT_ID,
    topicId: TOPIC_ID,
    applicationId: 'app-uuid-1',
    status: 'IN_PROGRESS',
    period: makePeriod(),
    topic: makeTopic(),
    student: {
      id: STUDENT_ID,
      fullName: 'John Student',
      userId: 'ITCSIU22001',
    },
    submissions: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeSubmission(overrides: Record<string, unknown> = {}) {
  return {
    id: SUBMISSION_ID,
    preThesisId: PRE_THESIS_ID,
    type: SubmissionType.REPORT,
    fileName: 'report.pdf',
    filePath: '/uploads/report.pdf',
    fileSize: 1024,
    mimeType: 'application/pdf',
    repositoryUrl: null,
    repositoryName: null,
    description: 'Final report',
    submittedAt: new Date(),
    ...overrides,
  };
}

describe('PreThesisService', () => {
  let service: PreThesisService;
  let prisma: MockPrismaService;
  let eventEmitter: { emit: jest.Mock };
  let storageService: {
    uploadFile: jest.Mock;
    deleteFile: jest.Mock;
    BUCKETS: Record<string, string>;
  };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };
    storageService = {
      uploadFile: jest.fn().mockResolvedValue('object-key'),
      deleteFile: jest.fn().mockResolvedValue(undefined),
      BUCKETS: { REPORTS: 'thesis-reports' },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PreThesisService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
        { provide: StorageService, useValue: storageService },
      ],
    }).compile();

    service = module.get<PreThesisService>(PreThesisService);
  });

  afterEach(() => jest.clearAllMocks());

  // ========================================================================
  // getMyPreThesis
  // ========================================================================
  describe('getMyPreThesis', () => {
    it('should return student pre-thesis', async () => {
      const pt = makePreThesis();
      prisma.preThesis.findFirst.mockResolvedValue(pt);

      const result = await service.getMyPreThesis(STUDENT_ID);

      expect(result).toEqual(pt);
      expect(prisma.preThesis.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { studentId: STUDENT_ID },
        }),
      );
    });

    it('should filter by periodId when provided', async () => {
      prisma.preThesis.findFirst.mockResolvedValue(null);

      await service.getMyPreThesis(STUDENT_ID, PERIOD_ID);

      expect(prisma.preThesis.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { studentId: STUDENT_ID, periodId: PERIOD_ID },
        }),
      );
    });

    it('should return null when not found', async () => {
      prisma.preThesis.findFirst.mockResolvedValue(null);

      const result = await service.getMyPreThesis(STUDENT_ID);

      expect(result).toBeNull();
    });
  });

  // ========================================================================
  // getById
  // ========================================================================
  describe('getById', () => {
    const studentUser = { id: STUDENT_ID, role: 'STUDENT' };
    const instructorUser = { id: INSTRUCTOR_ID, role: 'INSTRUCTOR' };
    const adminUser = { id: 'admin-uuid', role: 'ADMIN' };
    const otherStudent = { id: 'other-student-uuid', role: 'STUDENT' };
    const otherInstructor = { id: 'other-instructor-uuid', role: 'INSTRUCTOR' };

    it('should return pre-thesis to the owning student', async () => {
      const pt = makePreThesis();
      prisma.preThesis.findUnique.mockResolvedValue(pt);

      const result = await service.getById(PRE_THESIS_ID, studentUser);

      expect(result).toEqual(pt);
    });

    it('should return pre-thesis to the topic instructor', async () => {
      const pt = makePreThesis();
      prisma.preThesis.findUnique.mockResolvedValue(pt);

      const result = await service.getById(PRE_THESIS_ID, instructorUser);

      expect(result).toEqual(pt);
    });

    it('should return pre-thesis to admin', async () => {
      const pt = makePreThesis();
      prisma.preThesis.findUnique.mockResolvedValue(pt);

      const result = await service.getById(PRE_THESIS_ID, adminUser);

      expect(result).toEqual(pt);
    });

    it('should throw ForbiddenException for a different student', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());

      await expect(
        service.getById(PRE_THESIS_ID, otherStudent),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException for a different instructor', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());

      await expect(
        service.getById(PRE_THESIS_ID, otherInstructor),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(null);

      await expect(service.getById(PRE_THESIS_ID, studentUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ========================================================================
  // createSubmission
  // ========================================================================
  describe('createSubmission', () => {
    const reportDto = {
      type: SubmissionType.REPORT,
      description: 'Final report',
    };
    const repoDto = {
      type: SubmissionType.REPOSITORY,
      repositoryUrl: 'https://github.com/user/project',
      repositoryName: 'My Project',
    };
    const mockFile = {
      originalname: 'report.pdf',
      path: '/uploads/report.pdf',
      size: 1024,
      mimetype: 'application/pdf',
    } as Express.Multer.File;

    it('should create a REPORT submission', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());
      const submission = makeSubmission();
      prisma.preThesisSubmission.create.mockResolvedValue(submission);

      const result = await service.createSubmission(
        STUDENT_ID,
        PRE_THESIS_ID,
        reportDto,
        mockFile,
      );

      expect(result).toEqual(submission);
      expect(prisma.preThesisSubmission.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          preThesisId: PRE_THESIS_ID,
          type: SubmissionType.REPORT,
          fileName: 'report.pdf',
        }),
      });
    });

    it('should create a REPOSITORY submission', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());
      const submission = makeSubmission({ type: SubmissionType.REPOSITORY });
      prisma.preThesisSubmission.create.mockResolvedValue(submission);

      const result = await service.createSubmission(
        STUDENT_ID,
        PRE_THESIS_ID,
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

    it('should emit DELIVERABLE_SUBMITTED event', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());
      prisma.preThesisSubmission.create.mockResolvedValue(makeSubmission());

      await service.createSubmission(
        STUDENT_ID,
        PRE_THESIS_ID,
        reportDto,
        mockFile,
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.DELIVERABLE_SUBMITTED,
        expect.objectContaining({
          entityType: 'pre-thesis',
          entityId: PRE_THESIS_ID,
          studentId: STUDENT_ID,
          instructorId: INSTRUCTOR_ID,
        }),
      );
    });

    it('should throw NotFoundException when pre-thesis not found', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(null);

      await expect(
        service.createSubmission(
          STUDENT_ID,
          PRE_THESIS_ID,
          reportDto,
          mockFile,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when not owner', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());

      await expect(
        service.createSubmission(
          'other-student',
          PRE_THESIS_ID,
          reportDto,
          mockFile,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw when period is ARCHIVED', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(
        makePreThesis({ period: makePeriod({ status: 'ARCHIVED' }) }),
      );

      await expect(
        service.createSubmission(
          STUDENT_ID,
          PRE_THESIS_ID,
          reportDto,
          mockFile,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when deadline has passed', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(
        makePreThesis({
          period: makePeriod({ submissionDeadline: new Date('2020-01-01') }),
        }),
      );

      await expect(
        service.createSubmission(
          STUDENT_ID,
          PRE_THESIS_ID,
          reportDto,
          mockFile,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when file is missing for REPORT', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());

      await expect(
        service.createSubmission(STUDENT_ID, PRE_THESIS_ID, reportDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when URL is missing for REPOSITORY', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());

      await expect(
        service.createSubmission(STUDENT_ID, PRE_THESIS_ID, {
          type: SubmissionType.REPOSITORY,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================================
  // getSubmissions
  // ========================================================================
  describe('getSubmissions', () => {
    const studentUser = { id: STUDENT_ID, role: 'STUDENT' };
    const instructorUser = { id: INSTRUCTOR_ID, role: 'INSTRUCTOR' };
    const otherStudent = { id: 'other-student-uuid', role: 'STUDENT' };

    it('should return submissions for the owning student', async () => {
      const pt = makePreThesis();
      prisma.preThesis.findUnique.mockResolvedValue(pt);
      const subs = [makeSubmission()];
      prisma.preThesisSubmission.findMany.mockResolvedValue(subs);

      const result = await service.getSubmissions(PRE_THESIS_ID, studentUser);

      expect(result).toEqual(subs);
      expect(prisma.preThesisSubmission.findMany).toHaveBeenCalledWith({
        where: { preThesisId: PRE_THESIS_ID },
        orderBy: { submittedAt: 'desc' },
      });
    });

    it('should return submissions for the topic instructor', async () => {
      const pt = makePreThesis();
      prisma.preThesis.findUnique.mockResolvedValue(pt);
      const subs = [makeSubmission()];
      prisma.preThesisSubmission.findMany.mockResolvedValue(subs);

      const result = await service.getSubmissions(
        PRE_THESIS_ID,
        instructorUser,
      );

      expect(result).toEqual(subs);
    });

    it('should throw ForbiddenException for unrelated student', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());

      await expect(
        service.getSubmissions(PRE_THESIS_ID, otherStudent),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when pre-thesis not found', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(null);

      await expect(
        service.getSubmissions(PRE_THESIS_ID, studentUser),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========================================================================
  // deleteSubmission
  // ========================================================================
  describe('deleteSubmission', () => {
    it('should delete a submission (happy path)', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());
      const submission = makeSubmission();
      prisma.preThesisSubmission.findUnique.mockResolvedValue(submission);
      prisma.preThesisSubmission.delete.mockResolvedValue(submission);

      const result = await service.deleteSubmission(
        STUDENT_ID,
        PRE_THESIS_ID,
        SUBMISSION_ID,
      );

      expect(result).toEqual({ message: 'Submission deleted successfully' });
      expect(storageService.deleteFile).toHaveBeenCalledWith(
        'thesis-reports',
        '/uploads/report.pdf',
      );
    });

    it('should throw NotFoundException when pre-thesis not found', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteSubmission(STUDENT_ID, PRE_THESIS_ID, SUBMISSION_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when not owner', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());

      await expect(
        service.deleteSubmission('other-student', PRE_THESIS_ID, SUBMISSION_ID),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw when submission not found', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());
      prisma.preThesisSubmission.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteSubmission(STUDENT_ID, PRE_THESIS_ID, SUBMISSION_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw when submission belongs to different pre-thesis', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());
      prisma.preThesisSubmission.findUnique.mockResolvedValue(
        makeSubmission({ preThesisId: 'other-pt' }),
      );

      await expect(
        service.deleteSubmission(STUDENT_ID, PRE_THESIS_ID, SUBMISSION_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when deadline has passed', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(
        makePreThesis({
          period: makePeriod({ submissionDeadline: new Date('2020-01-01') }),
        }),
      );
      prisma.preThesisSubmission.findUnique.mockResolvedValue(makeSubmission());

      await expect(
        service.deleteSubmission(STUDENT_ID, PRE_THESIS_ID, SUBMISSION_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should skip file cleanup when no filePath', async () => {
      prisma.preThesis.findUnique.mockResolvedValue(makePreThesis());
      prisma.preThesisSubmission.findUnique.mockResolvedValue(
        makeSubmission({ filePath: null }),
      );
      prisma.preThesisSubmission.delete.mockResolvedValue({});

      await service.deleteSubmission(STUDENT_ID, PRE_THESIS_ID, SUBMISSION_ID);

      expect(storageService.deleteFile).not.toHaveBeenCalled();
    });
  });

  // ========================================================================
  // getInstructorPreTheses
  // ========================================================================
  describe('getInstructorPreTheses', () => {
    it('should return pre-theses for instructor', async () => {
      const pts = [makePreThesis()];
      prisma.preThesis.findMany.mockResolvedValue(pts);

      const result = await service.getInstructorPreTheses(INSTRUCTOR_ID);

      expect(result).toEqual(pts);
      expect(prisma.preThesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { topic: { instructorId: INSTRUCTOR_ID } },
        }),
      );
    });

    it('should filter by periodId', async () => {
      prisma.preThesis.findMany.mockResolvedValue([]);

      await service.getInstructorPreTheses(INSTRUCTOR_ID, PERIOD_ID);

      expect(prisma.preThesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            topic: { instructorId: INSTRUCTOR_ID },
            periodId: PERIOD_ID,
          },
        }),
      );
    });
  });
});
