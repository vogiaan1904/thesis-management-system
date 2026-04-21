import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ThesisReviewersService } from './thesis-reviewers.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

// Helper to create a mock instructor with domains and workload
function makeInstructor(
  id: string,
  name: string,
  domainIds: string[],
  existingReviews = 0,
  academicTitle: string | null = null,
) {
  return {
    id,
    fullName: name,
    academicTitle,
    instructorDomains: domainIds.map((did) => ({
      domain: { id: did, name: `Domain ${did}` },
    })),
    _count: { reviewerAssignments: existingReviews },
  };
}

// Helper to create a mock thesis
function makeThesis(
  id: string,
  instructorId: string,
  instructorName: string,
  domainIds: string[] = [],
) {
  return {
    id,
    periodId: 'period-1',
    instructorId,
    studentId: `student-${id}`,
    studentName: `Student ${id}`,
    thesisTitle: `Thesis ${id}`,
    status: 'SUBMITTED',
    reviewer: null,
    instructor: { id: instructorId, fullName: instructorName },
    domains: domainIds.map((did) => ({
      domain: { id: did, name: `Domain ${did}` },
    })),
  };
}

describe('ThesisReviewersService — Batch Plan (Reviewer-Centric)', () => {
  let service: ThesisReviewersService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  let eventEmitter: { emit: jest.Mock };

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

  afterEach(() => jest.clearAllMocks());

  describe('generateReviewerPlan', () => {
    it('should throw BadRequestException when no SUBMITTED theses exist', async () => {
      prisma.thesis.findMany.mockResolvedValue([]);

      await expect(
        service.generateReviewerPlan({ periodId: 'period-1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should assign theses to instructors with best domain match', async () => {
      const theses = [
        makeThesis('t1', 'sup-a', 'Alice', ['ai', 'ml']),
        makeThesis('t2', 'sup-b', 'Bob', ['net', 'sec']),
        makeThesis('t3', 'sup-c', 'Carol', ['ai', 'db']),
      ];

      const instructors = [
        makeInstructor('sup-a', 'Alice', ['ai', 'ml']),
        makeInstructor('sup-b', 'Bob', ['net', 'sec']),
        makeInstructor('sup-c', 'Carol', ['ai', 'db']),
        makeInstructor('rev-d', 'Dave', ['ai', 'ml']), // Best match for AI theses
        makeInstructor('rev-e', 'Eve', ['net', 'sec']), // Best match for net thesis
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
      });

      expect(result.summary.totalTheses).toBe(3);
      expect(result.summary.totalInstructors).toBe(5);
      expect(result.unassigned).toHaveLength(0);

      // Flatten all assignments
      const allAssignments = result.reviewerGroups.flatMap((g) =>
        g.theses.map((t) => ({ thesisId: t.id, reviewerId: g.reviewer.id })),
      );

      // No thesis should be reviewed by its supervisor
      for (const a of allAssignments) {
        const thesis = theses.find((t) => t.id === a.thesisId)!;
        expect(a.reviewerId).not.toBe(thesis.instructorId);
      }

      // All 3 theses assigned
      expect(allAssignments).toHaveLength(3);
    });

    it('should never assign a supervisor as reviewer of their own thesis', async () => {
      // Only 2 instructors: each supervises a thesis
      const theses = [
        makeThesis('t1', 'sup-a', 'Alice', ['d1']),
        makeThesis('t2', 'sup-b', 'Bob', ['d1']),
      ];

      const instructors = [
        makeInstructor('sup-a', 'Alice', ['d1']),
        makeInstructor('sup-b', 'Bob', ['d1']),
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
      });

      // t1 (supervised by A) must be reviewed by B, and vice versa
      const allAssignments = result.reviewerGroups.flatMap((g) =>
        g.theses.map((t) => ({ thesisId: t.id, reviewerId: g.reviewer.id })),
      );

      for (const a of allAssignments) {
        const thesis = theses.find((t) => t.id === a.thesisId)!;
        expect(a.reviewerId).not.toBe(thesis.instructorId);
      }
    });

    it('should balance workload across instructors', async () => {
      // 6 theses, all supervised by sup-a, 3 other instructors available
      const theses = Array.from({ length: 6 }, (_, i) =>
        makeThesis(`t${i}`, 'sup-a', 'Alice', ['d1']),
      );

      const instructors = [
        makeInstructor('sup-a', 'Alice', ['d1']),
        makeInstructor('rev-b', 'Bob', ['d1']),
        makeInstructor('rev-c', 'Carol', ['d1']),
        makeInstructor('rev-d', 'Dave', ['d1']),
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
      });

      expect(result.unassigned).toHaveLength(0);

      // With 6 theses and 3 eligible reviewers (excl. supervisor), each should get 2
      for (const group of result.reviewerGroups) {
        expect(group.newAssignments).toBe(2);
      }
    });

    it('should respect maxReviewLoad cap and put overflow in unassigned', async () => {
      // 5 theses, all supervised by sup-a, only 1 other instructor, maxReviewLoad=3
      const theses = Array.from({ length: 5 }, (_, i) =>
        makeThesis(`t${i}`, 'sup-a', 'Alice', ['d1']),
      );

      const instructors = [
        makeInstructor('sup-a', 'Alice', ['d1']),
        makeInstructor('rev-b', 'Bob', ['d1']),
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
        maxReviewLoad: 3,
      });

      // Bob can only take 3
      const assigned = result.reviewerGroups.flatMap((g) => g.theses);
      expect(assigned).toHaveLength(3);
      expect(result.unassigned).toHaveLength(2);
      expect(result.unassigned[0].reason).toContain('maxReviewLoad');
    });

    it('should put all theses in unassigned when all instructors are at capacity', async () => {
      const theses = [makeThesis('t1', 'sup-a', 'Alice', ['d1'])];

      // Only instructor besides supervisor already has max reviews
      const instructors = [
        makeInstructor('sup-a', 'Alice', ['d1']),
        makeInstructor('rev-b', 'Bob', ['d1'], 5), // existing workload = 5
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
        maxReviewLoad: 5, // Bob already at 5
      });

      expect(result.reviewerGroups).toHaveLength(0);
      expect(result.unassigned).toHaveLength(1);
      expect(result.summary.warnings.length).toBeGreaterThan(0);
    });

    it('should assign thesis with zero domain match when no better option exists', async () => {
      // Thesis has domains [ai, ml], only eligible reviewer has [net, sec]
      const theses = [makeThesis('t1', 'sup-a', 'Alice', ['ai', 'ml'])];

      const instructors = [
        makeInstructor('sup-a', 'Alice', ['ai', 'ml']),
        makeInstructor('rev-b', 'Bob', ['net', 'sec']),
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
      });

      // Should still be assigned (0 match is valid, just lower score)
      expect(result.unassigned).toHaveLength(0);
      expect(result.reviewerGroups).toHaveLength(1);
      expect(result.reviewerGroups[0].theses[0].domainMatchCount).toBe(0);
    });

    it('should favor less-loaded instructors with higher balanceWeight', async () => {
      // 2 theses supervised by sup-a. Two reviewers with same domains but different workload
      const theses = [
        makeThesis('t1', 'sup-a', 'Alice', ['d1']),
        makeThesis('t2', 'sup-a', 'Alice', ['d1']),
      ];

      const instructors = [
        makeInstructor('sup-a', 'Alice', ['d1']),
        makeInstructor('rev-b', 'Bob', ['d1'], 0), // fresh
        makeInstructor('rev-c', 'Carol', ['d1'], 3), // already loaded
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      // High balance weight should strongly favor Bob (0 workload) over Carol (3)
      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
        balanceWeight: 5,
      });

      // Both theses should go to Bob since his score is much higher
      expect(result.reviewerGroups).toHaveLength(1);
      expect(result.reviewerGroups[0].reviewer.id).toBe('rev-b');
      expect(result.reviewerGroups[0].newAssignments).toBe(2);
    });

    it('should use adaptive maxReviewLoad when not provided', async () => {
      // 4 theses, 4 instructors → adaptive = ceil(4/4) + 2 = 3
      const theses = Array.from({ length: 4 }, (_, i) =>
        makeThesis(`t${i}`, 'sup-a', 'Alice', ['d1']),
      );

      const instructors = [
        makeInstructor('sup-a', 'Alice', ['d1']),
        makeInstructor('rev-b', 'Bob', ['d1']),
        makeInstructor('rev-c', 'Carol', ['d1']),
        makeInstructor('rev-d', 'Dave', ['d1']),
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
      });

      // adaptive = ceil(4/4) + 2 = 3
      expect(result.summary.maxReviewLoad).toBe(3);
      expect(result.unassigned).toHaveLength(0);
    });

    it('should fallback to supervisor domains when thesis has no explicit domains', async () => {
      // Thesis has no explicit domains, supervisor has [ai, ml]
      const theses = [makeThesis('t1', 'sup-a', 'Alice', [])]; // no thesis domains

      // sup-a has [ai, ml] domains
      const instructors = [
        makeInstructor('sup-a', 'Alice', ['ai', 'ml']),
        makeInstructor('rev-b', 'Bob', ['ai', 'ml']), // matches supervisor domains
        makeInstructor('rev-c', 'Carol', ['net', 'sec']), // no match
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
      });

      // Should prefer Bob (domain match via supervisor fallback)
      expect(result.reviewerGroups[0].reviewer.id).toBe('rev-b');
      expect(result.reviewerGroups[0].theses[0].domainMatchCount).toBe(2);
    });

    it('should return correct summary stats', async () => {
      const theses = [
        makeThesis('t1', 'sup-a', 'Alice', ['d1']),
        makeThesis('t2', 'sup-b', 'Bob', ['d1']),
      ];

      const instructors = [
        makeInstructor('sup-a', 'Alice', ['d1']),
        makeInstructor('sup-b', 'Bob', ['d1']),
        makeInstructor('rev-c', 'Carol', ['d1']),
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
      });

      expect(result.summary.totalTheses).toBe(2);
      expect(result.summary.totalInstructors).toBe(3);
      expect(result.summary.totalReviewers).toBeGreaterThanOrEqual(1);
      expect(result.summary.averageLoad).toBeGreaterThan(0);
      expect(result.summary.maxReviewLoad).toBeDefined();
    });

    it('should output reviewer groups sorted by newAssignments DESC', async () => {
      // 4 theses: 3 supervised by sup-a, 1 by sup-b
      const theses = [
        makeThesis('t1', 'sup-a', 'Alice', ['d1']),
        makeThesis('t2', 'sup-a', 'Alice', ['d1']),
        makeThesis('t3', 'sup-a', 'Alice', ['d1']),
        makeThesis('t4', 'sup-b', 'Bob', ['d2']),
      ];

      const instructors = [
        makeInstructor('sup-a', 'Alice', ['d1']),
        makeInstructor('sup-b', 'Bob', ['d2']),
        makeInstructor('rev-c', 'Carol', ['d1']),
        makeInstructor('rev-d', 'Dave', ['d2']),
      ];

      prisma.thesis.findMany.mockResolvedValue(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const result = await service.generateReviewerPlan({
        periodId: 'period-1',
      });

      // Groups should be sorted by newAssignments DESC
      for (let i = 1; i < result.reviewerGroups.length; i++) {
        expect(
          result.reviewerGroups[i - 1].newAssignments,
        ).toBeGreaterThanOrEqual(result.reviewerGroups[i].newAssignments);
      }
    });
  });

  describe('applyReviewerPlan', () => {
    it('should apply valid assignments and transition to PHASE1_GRADING', async () => {
      const thesis = {
        id: 't1',
        periodId: 'period-1',
        status: 'SUBMITTED',
        instructorId: 'sup-a',
        studentId: 'stu-1',
        thesisTitle: 'Test Thesis',
        reviewer: null,
      };
      const reviewer = {
        id: 'rev-1',
        fullName: 'Reviewer One',
        role: 'INSTRUCTOR',
      };

      prisma.thesis.findUnique.mockResolvedValue(thesis);
      prisma.user.findUnique.mockResolvedValue(reviewer);

      const result = await service.applyReviewerPlan(
        {
          periodId: 'period-1',
          assignments: [{ thesisId: 't1', reviewerId: 'rev-1' }],
        },
        'admin-1',
      );

      expect(result.succeeded).toEqual(['t1']);
      expect(result.failed).toHaveLength(0);
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.REVIEWER_ASSIGNED,
        expect.objectContaining({
          thesisId: 't1',
          reviewerId: 'rev-1',
        }),
      );
    });

    it('should fail when thesis already has a reviewer', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        periodId: 'period-1',
        status: 'SUBMITTED',
        instructorId: 'sup-a',
        reviewer: { id: 'existing-reviewer' },
      });

      const result = await service.applyReviewerPlan(
        {
          periodId: 'period-1',
          assignments: [{ thesisId: 't1', reviewerId: 'rev-1' }],
        },
        'admin-1',
      );

      expect(result.succeeded).toHaveLength(0);
      expect(result.failed).toEqual([
        { id: 't1', reason: 'Thesis already has a reviewer assigned' },
      ]);
    });

    it('should fail when reviewer is the supervisor', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        periodId: 'period-1',
        status: 'SUBMITTED',
        instructorId: 'sup-a',
        reviewer: null,
      });
      prisma.user.findUnique.mockResolvedValue({
        id: 'sup-a',
        fullName: 'Supervisor',
        role: 'INSTRUCTOR',
      });

      const result = await service.applyReviewerPlan(
        {
          periodId: 'period-1',
          assignments: [{ thesisId: 't1', reviewerId: 'sup-a' }],
        },
        'admin-1',
      );

      expect(result.failed).toEqual([
        { id: 't1', reason: 'Reviewer cannot be the thesis supervisor' },
      ]);
    });

    it('should fail when thesis is not SUBMITTED', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        periodId: 'period-1',
        status: 'IN_PROGRESS',
        instructorId: 'sup-a',
        reviewer: null,
      });

      const result = await service.applyReviewerPlan(
        {
          periodId: 'period-1',
          assignments: [{ thesisId: 't1', reviewerId: 'rev-1' }],
        },
        'admin-1',
      );

      expect(result.failed).toEqual([
        {
          id: 't1',
          reason: 'Thesis status is "IN_PROGRESS", must be SUBMITTED',
        },
      ]);
    });

    it('should fail when thesis does not belong to specified period', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        periodId: 'other-period',
        status: 'SUBMITTED',
        instructorId: 'sup-a',
        reviewer: null,
      });

      const result = await service.applyReviewerPlan(
        {
          periodId: 'period-1',
          assignments: [{ thesisId: 't1', reviewerId: 'rev-1' }],
        },
        'admin-1',
      );

      expect(result.failed).toEqual([
        { id: 't1', reason: 'Thesis does not belong to the specified period' },
      ]);
    });

    it('should handle partial success with mixed valid and invalid assignments', async () => {
      prisma.thesis.findUnique
        .mockResolvedValueOnce({
          id: 't1',
          periodId: 'period-1',
          status: 'SUBMITTED',
          instructorId: 'sup-a',
          studentId: 'stu-1',
          thesisTitle: 'Thesis 1',
          reviewer: null,
        })
        .mockResolvedValueOnce(null);

      prisma.user.findUnique.mockResolvedValue({
        id: 'rev-1',
        fullName: 'Reviewer',
        role: 'INSTRUCTOR',
      });

      const result = await service.applyReviewerPlan(
        {
          periodId: 'period-1',
          assignments: [
            { thesisId: 't1', reviewerId: 'rev-1' },
            { thesisId: 't2', reviewerId: 'rev-1' },
          ],
        },
        'admin-1',
      );

      expect(result.succeeded).toEqual(['t1']);
      expect(result.failed).toEqual([{ id: 't2', reason: 'Thesis not found' }]);
    });
  });
});
