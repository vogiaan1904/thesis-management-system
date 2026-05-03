import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { DefenseCouncilsService } from './defense-councils.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { EventEmitter2 } from '@nestjs/event-emitter';

// Helper to create a thesis fixture with supervisor and reviewer
function makeThesis(
  id: string,
  supervisorId: string,
  reviewerId: string | null,
  opts: { supervisorName?: string; reviewerName?: string } = {},
) {
  return {
    id,
    thesisTitle: `Thesis ${id}`,
    instructorId: supervisorId,
    studentName: `Student ${id}`,
    domains: [] as { domainId: string }[],
    instructor: {
      id: supervisorId,
      fullName: opts.supervisorName ?? `Supervisor ${supervisorId}`,
      instructorDomains: [{ domainId: 'd1' }],
    },
    reviewer: reviewerId
      ? {
          reviewerId,
          reviewer: {
            id: reviewerId,
            fullName: opts.reviewerName ?? `Reviewer ${reviewerId}`,
          },
        }
      : null,
  };
}

// Helper to create an instructor fixture
function makeInstructor(
  id: string,
  opts: {
    title?: string;
    domainIds?: string[];
    councilCount?: number;
  } = {},
) {
  return {
    id,
    fullName: `Instructor ${id}`,
    email: `${id}@hcmiu.edu.vn`,
    academicTitle: opts.title ?? 'TS.',
    instructorDomains: (opts.domainIds ?? ['d1']).map((domainId) => ({
      domainId,
      domain: { id: domainId, name: `Domain ${domainId}` },
    })),
    councilMemberships: Array.from(
      { length: opts.councilCount ?? 0 },
      (_, i) => ({ id: `cm-${id}-${i}` }),
    ),
  };
}

describe('DefenseCouncilsService — generateDraftCouncils', () => {
  let service: DefenseCouncilsService;
  let prisma: ReturnType<typeof createMockPrismaService>;

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DefenseCouncilsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
      ],
    }).compile();

    service = module.get<DefenseCouncilsService>(DefenseCouncilsService);
  });

  afterEach(() => jest.clearAllMocks());

  /**
   * Set up common mocks for generateDraftCouncils.
   * - Period exists, no blocking conditions
   * - Returns provided theses and instructors
   */
  function setupMocks(
    theses: ReturnType<typeof makeThesis>[],
    instructors: ReturnType<typeof makeInstructor>[],
  ) {
    // getGenerationOverview sub-queries
    prisma.period.findUnique.mockResolvedValue({ id: 'period-1' });
    prisma.thesis.count
      .mockResolvedValueOnce(theses.length) // eligibleThesesCount
      .mockResolvedValueOnce(0) // phase1GradingCount
      .mockResolvedValueOnce(0) // unresolvedCount
      .mockResolvedValueOnce(0); // (extra safety)
    prisma.defenseCouncil.count.mockResolvedValue(0);
    prisma.user.count.mockResolvedValue(instructors.length);
    // Domain distribution query (for overview) — needs { domain: { id, name } } shape
    prisma.thesis.findMany
      .mockResolvedValueOnce(
        theses.map((t) => ({
          domains: t.domains.map((d) => ({
            domain: { id: d.domainId, name: `Domain ${d.domainId}` },
          })),
          instructor: {
            instructorDomains: t.instructor.instructorDomains.map((d) => ({
              domain: { id: d.domainId, name: `Domain ${d.domainId}` },
            })),
          },
        })),
      )
      // Eligible theses query (for generation)
      .mockResolvedValueOnce(theses);
    // Instructors query
    prisma.user.findMany.mockResolvedValue(instructors);
    // Domain group map (required by buildDomainGroupMap)
    prisma.domainGroupMember.findMany.mockResolvedValue([]);
  }

  describe('supervisor-centric clustering', () => {
    it('should group cross-reviewing supervisors into one council', async () => {
      // Sup A reviews Sup B's theses and vice versa — shared reviewer link
      const theses = [
        makeThesis('t1', 'supA', 'supB'),
        makeThesis('t2', 'supA', 'supB'),
        makeThesis('t3', 'supB', 'supA'),
        makeThesis('t4', 'supB', 'supA'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('extC', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'extC' }],
      });

      // All 4 theses in ONE council (merged via shared reviewer links)
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(4);

      // Both supervisors MUST be council members (mandatory)
      const memberIds = result[0].members.map((m) => m.userId);
      expect(memberIds).toContain('supA');
      expect(memberIds).toContain('supB');
    });

    it('should include shared reviewer as council member (Chair candidate)', async () => {
      // revC reviews theses from both supA and supB
      const theses = [
        makeThesis('t1', 'supA', 'revC'),
        makeThesis('t2', 'supA', 'supB'),
        makeThesis('t3', 'supB', 'revC'),
        makeThesis('t4', 'supB', 'supA'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('revC', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'revC' }],
      });

      expect(result).toHaveLength(1);
      const memberIds = result[0].members.map((m) => m.userId);
      // Supervisors are mandatory, revC fills remaining seat
      expect(memberIds).toContain('supA');
      expect(memberIds).toContain('supB');
      expect(memberIds).toContain('revC');
    });

    it('should NOT merge supervisors when it would exceed councilSize', async () => {
      // 4 supervisors, councilSize=3 — cannot fit all in one council
      const theses = [
        makeThesis('t1', 'supA', 'revX'),
        makeThesis('t2', 'supB', 'revX'),
        makeThesis('t3', 'supC', 'revX'),
        makeThesis('t4', 'supD', 'revX'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('supC'),
        makeInstructor('supD'),
        makeInstructor('revX', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'revX' }],
      });

      // Must produce at least 2 councils (4 supervisors can't fit in one council of size 3)
      expect(result.length).toBeGreaterThanOrEqual(2);

      // Each council's supervisors must not exceed councilSize
      for (const council of result) {
        const supervisorIds = new Set(
          council.theses.map((t) => t.supervisorId),
        );
        expect(supervisorIds.size).toBeLessThanOrEqual(3);
      }

      // Every thesis's supervisor MUST be in its council
      for (const council of result) {
        const memberIds = new Set(council.members.map((m) => m.userId));
        for (const thesis of council.theses) {
          expect(memberIds.has(thesis.supervisorId)).toBe(true);
        }
      }
    });

    it('should merge supervisors linked through shared reviewer', async () => {
      // supA and supB share revC — should merge into one council
      const theses = [
        makeThesis('t1', 'supA', 'revC'),
        makeThesis('t2', 'supA', 'revC'),
        makeThesis('t3', 'supB', 'revC'),
        makeThesis('t4', 'supB', 'revC'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('revC', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'revC' }],
      });

      // Shared reviewer links them → one council
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(4);

      // Both supervisors are mandatory members
      const memberIds = result[0].members.map((m) => m.userId);
      expect(memberIds).toContain('supA');
      expect(memberIds).toContain('supB');
    });

    it('should guarantee every thesis supervisor is in the council', async () => {
      // Multiple supervisors, some with shared reviewers, some without
      const theses = [
        makeThesis('t1', 'supA', 'revX'),
        makeThesis('t2', 'supA', 'revY'),
        makeThesis('t3', 'supB', 'revX'),
        makeThesis('t4', 'supC', 'revY'),
        makeThesis('t5', 'supC', 'revZ'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('supC'),
        makeInstructor('revX', { title: 'PGS.TS.' }),
        makeInstructor('revY', { title: 'TS.' }),
        makeInstructor('revZ'),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'revX' }],
      });

      // KEY INVARIANT: every thesis's supervisor is a member of its council
      for (const council of result) {
        const memberIds = new Set(council.members.map((m) => m.userId));
        for (const thesis of council.theses) {
          expect(memberIds.has(thesis.supervisorId)).toBe(true);
        }
      }
    });
  });

  describe('role assignment', () => {
    it('should assign CHAIR to reviewer-only with highest academic title', async () => {
      const theses = [
        makeThesis('t1', 'supA', 'revC'),
        makeThesis('t2', 'supA', 'supB'),
        makeThesis('t3', 'supB', 'revC'),
      ];
      const instructors = [
        makeInstructor('supA', { title: 'TS.' }),
        makeInstructor('supB', { title: 'THS.' }),
        makeInstructor('revC', { title: 'PGS.TS.' }), // Highest title, reviewer-only
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'revC' }],
      });

      const chair = result[0].members.find((m) => m.role === 'CHAIR');
      expect(chair).toBeDefined();
      expect(chair!.userId).toBe('revC');
      expect(chair!.isSupervisor).toBe(false);
      expect(chair!.isReviewer).toBe(true);
    });

    it('should assign SECRETARY to a supervisor', async () => {
      const theses = [
        makeThesis('t1', 'supA', 'revC'),
        makeThesis('t2', 'supB', 'revC'),
      ];
      const instructors = [
        makeInstructor('supA', { title: 'THS.' }),
        makeInstructor('supB', { title: 'TS.' }),
        makeInstructor('revC', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'revC' }],
      });

      const secretary = result[0].members.find((m) => m.role === 'SECRETARY');
      expect(secretary).toBeDefined();
      expect(secretary!.isSupervisor).toBe(true);
    });

    it('should have exactly 1 CHAIR and 1 SECRETARY per council', async () => {
      const theses = [
        makeThesis('t1', 'supA', 'supB'),
        makeThesis('t2', 'supB', 'supA'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('extC', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'extC' }],
      });

      for (const council of result) {
        const chairs = council.members.filter((m) => m.role === 'CHAIR');
        const secretaries = council.members.filter(
          (m) => m.role === 'SECRETARY',
        );
        expect(chairs).toHaveLength(1);
        expect(secretaries).toHaveLength(1);
      }
    });
  });

  describe('size constraints', () => {
    it('should merge supervisor groups that fit within constraints', async () => {
      // 2 supervisors with 6 theses each, cross-reviewing — total 12, max 8 per council
      // Each supervisor group (6) fits in one council but combined (12) doesn't
      const theses = [
        ...Array.from({ length: 6 }, (_, i) =>
          makeThesis(`ta${i}`, 'supA', 'supB'),
        ),
        ...Array.from({ length: 6 }, (_, i) =>
          makeThesis(`tb${i}`, 'supB', 'supA'),
        ),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('extC', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        maxThesesPerCouncil: 8,
        councilSize: 3,
        chairCandidates: [{ userId: 'extC' }],
      });

      // Can't merge (12 > 8), so 2 separate councils
      expect(result.length).toBeGreaterThanOrEqual(2);
      for (const council of result) {
        expect(council.theses.length).toBeLessThanOrEqual(8);
      }

      // Supervisor guarantee: each thesis's supervisor is in its council
      for (const council of result) {
        const memberIds = new Set(council.members.map((m) => m.userId));
        for (const thesis of council.theses) {
          expect(memberIds.has(thesis.supervisorId)).toBe(true);
        }
      }
    });

    it('should split oversized supervisor group into multiple councils', async () => {
      // One supervisor with 12 theses, max 8 per council → split into 2
      const theses = Array.from({ length: 12 }, (_, i) =>
        makeThesis(`t${i}`, 'supA', 'revB'),
      );
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('revB', { title: 'PGS.TS.' }),
        makeInstructor('extC'),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        maxThesesPerCouncil: 8,
        councilSize: 3,
        chairCandidates: [{ userId: 'revB' }],
      });

      expect(result.length).toBe(2);
      for (const council of result) {
        expect(council.theses.length).toBeLessThanOrEqual(8);
        // supA must be in both councils (supervisor guarantee)
        const memberIds = council.members.map((m) => m.userId);
        expect(memberIds).toContain('supA');
      }
      // Total theses preserved
      const totalTheses = result.reduce((sum, c) => sum + c.theses.length, 0);
      expect(totalTheses).toBe(12);
    });

    it('should merge small supervisor groups via shared reviewer links', async () => {
      const theses = [
        // supA with 5 theses, reviewed by supB
        makeThesis('t1', 'supA', 'supB'),
        makeThesis('t2', 'supA', 'supB'),
        makeThesis('t3', 'supA', 'supB'),
        makeThesis('t4', 'supA', 'supB'),
        makeThesis('t5', 'supA', 'supB'),
        // supC with 1 thesis — shares reviewer supB
        makeThesis('t6', 'supC', 'supB'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('supC'),
        makeInstructor('extD', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        maxThesesPerCouncil: 8,
        councilSize: 3,
        chairCandidates: [{ userId: 'extD' }],
      });

      // supA and supC share reviewer supB → merged (6 theses ≤ 8, 2 supervisors ≤ 3)
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(6);

      // Both supervisors must be members
      const memberIds = result[0].members.map((m) => m.userId);
      expect(memberIds).toContain('supA');
      expect(memberIds).toContain('supC');
    });
  });

  describe('edge cases', () => {
    it('should handle theses without reviewers (isolated supervisors)', async () => {
      const theses = [
        makeThesis('t1', 'supA', null),
        makeThesis('t2', 'supA', null),
        makeThesis('t3', 'supB', null),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('extC', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'extC' }],
      });

      // Without reviewer connections, each supervisor is isolated
      // but tiny clusters should be merged
      expect(result.length).toBeGreaterThanOrEqual(1);
      const totalTheses = result.reduce((sum, c) => sum + c.theses.length, 0);
      expect(totalTheses).toBe(3);
    });

    it('should fill remaining seats with reviewer then outsiders', async () => {
      // 1 supervisor (mandatory), reviewer fills seat 2, outsider fills seat 3
      const theses = [
        makeThesis('t1', 'supA', 'revB'),
        makeThesis('t2', 'supA', 'revB'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('revB'),
        makeInstructor('extC', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'extC' }],
      });

      expect(result).toHaveLength(1);
      expect(result[0].members).toHaveLength(3);
      const memberIds = result[0].members.map((m) => m.userId);
      // supA is mandatory (supervisor), revB fills from cluster reviewers, extC is outsider filler
      expect(memberIds).toContain('supA');
      expect(memberIds).toContain('revB');
      expect(memberIds).toContain('extC');
    });

    it('should throw if not enough instructors for council size', async () => {
      const theses = [makeThesis('t1', 'supA', 'revB')];
      const instructors = [makeInstructor('supA'), makeInstructor('revB')];
      setupMocks(theses, instructors);

      await expect(
        service.generateDraftCouncils({
          periodId: 'period-1',
          councilSize: 3,
          chairCandidates: [{ userId: 'revB' }],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('real-world scenario (matches grading sheet pattern)', () => {
    it('should reproduce the expected council from the department example', async () => {
      // Simulates: Demo Instructor 09 (4 theses), Demo Instructor 20 (5 theses)
      // Cross-review: Supervisor A reviews Supervisor B's, Supervisor B reviews Supervisor A's, Reviewer C reviews both
      const theses = [
        // Demo Instructor 09's theses
        makeThesis('t1', 'son', 'tung'),
        makeThesis('t2', 'son', 'phuong'),
        makeThesis('t3', 'son', 'tung'),
        makeThesis('t4', 'son', 'phuong'),
        // Demo Instructor 20's theses
        makeThesis('t5', 'tung', 'son'),
        makeThesis('t6', 'tung', 'son'),
        makeThesis('t7', 'tung', 'phuong'),
        makeThesis('t8', 'tung', 'son'),
        makeThesis('t9', 'tung', 'son'),
      ];
      const instructors = [
        makeInstructor('son', { title: 'THS.' }),
        makeInstructor('tung', { title: 'TS.' }),
        makeInstructor('phuong', { title: 'PGS.TS.' }),
        makeInstructor('other1'),
        makeInstructor('other2'),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        maxThesesPerCouncil: 10,
        councilSize: 3,
        chairCandidates: [{ userId: 'phuong' }],
      });

      // Supervisor A + Supervisor B merged (shared reviewers), 9 theses ≤ 10, 2 supervisors ≤ 3
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(9);

      // Supervisor A and Supervisor B are mandatory (supervisors), Reviewer C fills remaining seat (reviewer)
      const memberIds = result[0].members.map((m) => m.userId).sort();
      expect(memberIds).toEqual(['phuong', 'son', 'tung']);

      // Reviewer C should be Chair (non-supervisor + highest title PGS.TS.)
      const chair = result[0].members.find((m) => m.role === 'CHAIR');
      expect(chair!.userId).toBe('phuong');
      expect(chair!.isSupervisor).toBe(false);

      // Supervisor A or Supervisor B should be Secretary (both are supervisors)
      const secretary = result[0].members.find((m) => m.role === 'SECRETARY');
      expect(['son', 'tung']).toContain(secretary!.userId);
      expect(secretary!.isSupervisor).toBe(true);
    });
  });
});
