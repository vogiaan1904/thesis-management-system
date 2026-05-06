import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ThesisReviewersService } from './thesis-reviewers.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

describe('ThesisReviewersService', () => {
  let service: ThesisReviewersService;
  let prisma: MockPrismaService;
  let eventEmitter: { emit: jest.Mock };

  const makeThesis = (overrides = {}) => ({
    id: 'thesis-1',
    thesisTitle: 'Test Thesis',
    instructorId: 'inst-1',
    studentId: 'stu-1',
    status: 'SUBMITTED',
    reviewer: null,
    ...overrides,
  });

  const makeInstructor = (overrides = {}) => ({
    id: 'inst-2',
    fullName: 'Reviewer Name',
    role: 'INSTRUCTOR',
    isActive: true,
    ...overrides,
  });

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

    // Mock domainGroupMember.findMany (required by buildDomainGroupMap)
    prisma.domainGroupMember.findMany.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ThesisReviewersService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<ThesisReviewersService>(ThesisReviewersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // assignReviewer()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('assignReviewer', () => {
    const dto = { thesisId: 'thesis-1', reviewerId: 'inst-2' };
    const adminId = 'admin-1';

    it('should assign reviewer and transition thesis to PHASE1_GRADING', async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis());
      prisma.user.findUnique.mockResolvedValue(makeInstructor());

      const assignment = {
        id: 'ra-1',
        thesisId: dto.thesisId,
        reviewerId: dto.reviewerId,
        reviewer: { id: 'inst-2', fullName: 'Reviewer Name' },
      };
      prisma.$transaction.mockResolvedValue([assignment]);

      const result = await service.assignReviewer(dto, adminId);

      expect(result).toEqual(assignment);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.REVIEWER_ASSIGNED,
        expect.objectContaining({
          thesisId: 'thesis-1',
          reviewerId: 'inst-2',
        }),
      );
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(service.assignReviewer(dto, adminId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException when thesis already has a reviewer', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({ reviewer: { id: 'existing', reviewerId: 'inst-3' } }),
      );

      await expect(service.assignReviewer(dto, adminId)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw BadRequestException when reviewer is the supervisor', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({ instructorId: 'inst-2' }),
      );

      await expect(
        service.assignReviewer(
          { thesisId: 'thesis-1', reviewerId: 'inst-2' },
          adminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when reviewer is not an instructor', async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis());
      prisma.user.findUnique.mockResolvedValue({
        id: 'inst-2',
        role: 'STUDENT',
      });

      await expect(service.assignReviewer(dto, adminId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when thesis is not SUBMITTED', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({ status: 'IN_PROGRESS' }),
      );
      prisma.user.findUnique.mockResolvedValue(makeInstructor());

      await expect(service.assignReviewer(dto, adminId)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // removeReviewer()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('removeReviewer', () => {
    it('should remove reviewer and revert thesis to SUBMITTED', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue({
        id: 'ra-1',
        thesisId: 'thesis-1',
      });
      prisma.thesisGrade.findFirst.mockResolvedValue(null);

      const result = await service.removeReviewer('thesis-1');

      expect(result.message).toContain('removed');
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('should throw NotFoundException when no reviewer assigned', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(null);

      await expect(service.removeReviewer('thesis-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when PB grade exists', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue({
        id: 'ra-1',
        thesisId: 'thesis-1',
      });
      prisma.thesisGrade.findFirst.mockResolvedValue({
        id: 'g-1',
        gradeType: 'REVIEWER',
        score: 70,
      });

      await expect(service.removeReviewer('thesis-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // suggestReviewers()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('suggestReviewers', () => {
    it('should return instructors sorted by domain match then workload', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 'thesis-1',
        instructorId: 'sup-1',
        domains: [],
        instructor: {
          instructorDomains: [{ domainId: 'dom-ai' }, { domainId: 'dom-se' }],
        },
      });

      prisma.user.findMany.mockResolvedValue([
        {
          id: 'inst-a',
          userId: 'A',
          fullName: 'A',
          email: 'a@test.com',
          academicTitle: null,
          instructorDomains: [{ domain: { id: 'dom-ai', name: 'AI' } }],
          _count: { reviewerAssignments: 3 },
        },
        {
          id: 'inst-b',
          userId: 'B',
          fullName: 'B',
          email: 'b@test.com',
          academicTitle: null,
          instructorDomains: [
            { domain: { id: 'dom-ai', name: 'AI' } },
            { domain: { id: 'dom-se', name: 'SE' } },
          ],
          _count: { reviewerAssignments: 1 },
        },
        {
          id: 'inst-c',
          userId: 'C',
          fullName: 'C',
          email: 'c@test.com',
          academicTitle: null,
          instructorDomains: [],
          _count: { reviewerAssignments: 0 },
        },
      ]);

      const result = await service.suggestReviewers('thesis-1');

      // inst-b has 2 domain matches, inst-a has 1, inst-c has 0
      expect(result[0].domainMatchCount).toBe(2);
      expect(result[1].domainMatchCount).toBe(1);
      expect(result[2].domainMatchCount).toBe(0);
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(service.suggestReviewers('invalid')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getWorkloadSummary()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getWorkloadSummary', () => {
    it('should return workload per reviewer', async () => {
      prisma.thesisReviewer.groupBy.mockResolvedValue([
        { reviewerId: 'inst-1', _count: { reviewerId: 5 } },
        { reviewerId: 'inst-2', _count: { reviewerId: 2 } },
      ]);
      prisma.user.findMany.mockResolvedValue([
        {
          id: 'inst-1',
          userId: 'I1',
          fullName: 'Inst 1',
          academicTitle: 'TS.',
        },
        { id: 'inst-2', userId: 'I2', fullName: 'Inst 2', academicTitle: null },
      ]);

      const result = await service.getWorkloadSummary('period-1');

      expect(result).toHaveLength(2);
      expect(result[0].thesisCount).toBe(5);
      expect(result[0].reviewer?.fullName).toBe('Inst 1');
    });

    it('should filter by periodId when provided', async () => {
      prisma.thesisReviewer.groupBy.mockResolvedValue([]);
      prisma.user.findMany.mockResolvedValue([]);

      await service.getWorkloadSummary('period-1');

      expect(prisma.thesisReviewer.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { thesis: { periodId: 'period-1' } },
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // applyReviewerPlan() — draft marking
  // ═══════════════════════════════════════════════════════════════════════════

  describe('applyReviewerPlan — draft marking', () => {
    const makePlanDto = (thesisId: string, reviewerId: string) => ({
      periodId: 'p1',
      assignments: [{ thesisId, reviewerId }],
    });

    it('should mark draft APPLIED when at least one assignment succeeds', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        status: 'SUBMITTED',
        instructorId: 'i1',
        periodId: 'p1',
        reviewer: null,
        thesisTitle: 'T1',
        studentId: 's1',
      });
      prisma.user.findUnique.mockResolvedValue({
        id: 'r1',
        role: 'INSTRUCTOR',
        fullName: 'Reviewer',
      });
      prisma.$transaction.mockResolvedValue([{}, {}]);
      prisma.suggestionDraft.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.applyReviewerPlan(
        makePlanDto('t1', 'r1'),
        'admin-1',
      );

      expect(result.succeeded).toContain('t1');
      expect(prisma.suggestionDraft.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            periodId: 'p1',
            type: 'REVIEWER_PLAN',
            status: 'SAVED',
          }),
          data: { status: 'APPLIED' },
        }),
      );
    });

    it('should NOT mark draft APPLIED when all assignments fail', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null); // thesis not found — fails

      const result = await service.applyReviewerPlan(
        makePlanDto('t1', 'r1'),
        'admin-1',
      );

      expect(result.failed).toHaveLength(1);
      expect(prisma.suggestionDraft.updateMany).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // saveReviewerPlanDraft()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('saveReviewerPlanDraft', () => {
    const dto = {
      periodId: 'p1',
      assignments: [{ thesisId: 't1', reviewerId: 'r1' }],
      config: { maxReviewLoad: 5 },
    };

    it('should upsert draft and return it', async () => {
      const saved = {
        id: 'd1',
        periodId: 'p1',
        type: 'REVIEWER_PLAN',
        status: 'SAVED',
        data: { assignments: dto.assignments },
        config: dto.config,
        createdBy: 'admin-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      prisma.suggestionDraft.upsert.mockResolvedValue(saved);

      const result = await service.saveReviewerPlanDraft(dto, 'admin-1');

      expect(result.type).toBe('REVIEWER_PLAN');
      expect(result.status).toBe('SAVED');
      expect(prisma.suggestionDraft.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { periodId_type: { periodId: 'p1', type: 'REVIEWER_PLAN' } },
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getReviewerPlanDraft()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getReviewerPlanDraft', () => {
    const makeDraft = (
      assignments: { thesisId: string; reviewerId: string }[] = [],
    ) => ({
      id: 'd1',
      periodId: 'p1',
      type: 'REVIEWER_PLAN',
      status: 'SAVED',
      data: { assignments },
      config: { maxReviewLoad: 5 },
      createdBy: 'admin-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    it('should return null when no draft exists', async () => {
      prisma.suggestionDraft.findUnique.mockResolvedValue(null);

      const result = await service.getReviewerPlanDraft('p1');

      expect(result).toBeNull();
    });

    it('should return draft with empty warnings when all theses are SUBMITTED', async () => {
      prisma.suggestionDraft.findUnique.mockResolvedValue(
        makeDraft([{ thesisId: 't1', reviewerId: 'r1' }]),
      );
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'T1',
          status: 'SUBMITTED',
          studentName: 'Student',
          instructorId: 'i1',
          instructor: { id: 'i1', fullName: 'Instructor' },
          domains: [],
        },
      ]);
      prisma.user.findMany.mockResolvedValue([
        {
          id: 'r1',
          fullName: 'Reviewer',
          academicTitle: null,
          instructorDomains: [],
          reviewerAssignments: [],
        },
      ]);

      const result = await service.getReviewerPlanDraft('p1');

      expect(result!.warnings).toHaveLength(0);
    });

    it('should return warnings when a thesis has moved past SUBMITTED', async () => {
      prisma.suggestionDraft.findUnique.mockResolvedValue(
        makeDraft([{ thesisId: 't1', reviewerId: 'r1' }]),
      );
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'Thesis One',
          status: 'PHASE1_GRADING',
          studentName: 'Student',
          instructorId: 'i1',
          instructor: { id: 'i1', fullName: 'Instructor' },
          domains: [],
        },
      ]);
      prisma.user.findMany.mockResolvedValue([
        {
          id: 'r1',
          fullName: 'Reviewer',
          academicTitle: null,
          instructorDomains: [],
          reviewerAssignments: [],
        },
      ]);

      const result = await service.getReviewerPlanDraft('p1');

      expect(result!.warnings).toHaveLength(1);
      expect(result!.warnings[0]).toContain('Thesis One');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // deleteReviewerPlanDraft()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('deleteReviewerPlanDraft', () => {
    it('should delete draft and return success', async () => {
      prisma.suggestionDraft.findUnique.mockResolvedValue({
        id: 'd1',
        periodId: 'p1',
      });
      prisma.suggestionDraft.delete.mockResolvedValue({});

      const result = await service.deleteReviewerPlanDraft('p1');

      expect(result.deleted).toBe(true);
      expect(prisma.suggestionDraft.delete).toHaveBeenCalledWith({
        where: { id: 'd1' },
      });
    });

    it('should throw NotFoundException when no draft exists', async () => {
      prisma.suggestionDraft.findUnique.mockResolvedValue(null);

      await expect(service.deleteReviewerPlanDraft('p1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
