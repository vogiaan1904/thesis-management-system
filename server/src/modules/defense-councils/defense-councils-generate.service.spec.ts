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

  describe('reviewer-centric clustering', () => {
    it('should group cross-reviewing supervisors into one council', async () => {
      // Sup A reviews Sup B's theses and vice versa — shared supervisor link
      // across reviewer groups merges them.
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

      // All 4 theses in ONE council (reviewers supA + supB fit in size-3 council).
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(4);

      // Both reviewers MUST be council members (mandatory).
      // Each thesis's reviewer must sit on its council.
      const memberIds = new Set(result[0].members.map((m) => m.userId));
      for (const t of result[0].theses) {
        expect(memberIds.has(t.reviewerId!)).toBe(true);
      }
    });

    it('should include shared reviewer as a mandatory council member', async () => {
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

      // Every thesis's reviewer must be on its council
      for (const council of result) {
        const memberIds = new Set(council.members.map((m) => m.userId));
        for (const t of council.theses) {
          expect(memberIds.has(t.reviewerId!)).toBe(true);
        }
      }
    });

    it('should NOT merge reviewers when it would exceed councilSize', async () => {
      // 4 distinct reviewers, councilSize=3 — cannot fit all in one council
      const theses = [
        makeThesis('t1', 'supX', 'revA'),
        makeThesis('t2', 'supX', 'revB'),
        makeThesis('t3', 'supX', 'revC'),
        makeThesis('t4', 'supX', 'revD'),
      ];
      const instructors = [
        makeInstructor('supX'),
        makeInstructor('revA'),
        makeInstructor('revB'),
        makeInstructor('revC'),
        makeInstructor('revD', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        // All reviewers eligible to chair so each resulting cluster has a
        // matchable candidate (the matcher is strict — no silent fallback).
        chairCandidates: [
          { userId: 'revA' },
          { userId: 'revB' },
          { userId: 'revC' },
          { userId: 'revD' },
        ],
      });

      // Must produce at least 2 councils (4 reviewers can't fit in one council of size 3)
      expect(result.length).toBeGreaterThanOrEqual(2);

      // Each council's reviewers must not exceed councilSize
      for (const council of result) {
        const reviewerIds = new Set(
          council.theses.map((t) => t.reviewerId).filter(Boolean),
        );
        expect(reviewerIds.size).toBeLessThanOrEqual(3);
      }

      // Every thesis's reviewer MUST be in its council
      for (const council of result) {
        const memberIds = new Set(council.members.map((m) => m.userId));
        for (const thesis of council.theses) {
          expect(memberIds.has(thesis.reviewerId!)).toBe(true);
        }
      }
    });

    it('should merge reviewers linked through shared supervisor', async () => {
      // revA and revB share supC as their theses' supervisor → merge into one council
      const theses = [
        makeThesis('t1', 'supC', 'revA'),
        makeThesis('t2', 'supC', 'revA'),
        makeThesis('t3', 'supC', 'revB'),
        makeThesis('t4', 'supC', 'revB'),
      ];
      const instructors = [
        makeInstructor('supC'),
        makeInstructor('revA'),
        makeInstructor('revB', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'revB' }],
      });

      // Shared supervisor links the two reviewer groups → one council
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(4);

      // Both reviewers are mandatory members
      const memberIds = result[0].members.map((m) => m.userId);
      expect(memberIds).toContain('revA');
      expect(memberIds).toContain('revB');
    });

    it('should guarantee every thesis reviewer is in the council', async () => {
      // Multiple reviewers, some with shared supervisors, some without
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

      // KEY INVARIANT: every thesis's reviewer is a member of its council
      for (const council of result) {
        const memberIds = new Set(council.members.map((m) => m.userId));
        for (const thesis of council.theses) {
          expect(memberIds.has(thesis.reviewerId!)).toBe(true);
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
    it('should merge reviewer groups that fit within constraints', async () => {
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

    it('should split oversized reviewer group into multiple councils', async () => {
      // One supervisor with 12 theses, reviewer = revB.
      // 12 > maxThesesPerCouncil (8) so revB's group splits into [8, 4].
      // Re-merging blocked: combined theses (12) > maxPerCluster (8).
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

      expect(result.length).toBeGreaterThanOrEqual(2);
      for (const council of result) {
        expect(council.theses.length).toBeLessThanOrEqual(8);
        // revB on every council (mandatory reviewer)
        const memberIds = council.members.map((m) => m.userId);
        expect(memberIds).toContain('revB');
        // supA on every council (supervisor guarantee)
        expect(memberIds).toContain('supA');
      }
      // Total theses preserved
      const totalTheses = result.reduce((sum, c) => sum + c.theses.length, 0);
      expect(totalTheses).toBe(12);
    });

    it('should merge small reviewer groups via shared supervisor links', async () => {
      // supA with 5 theses + supC with 1 thesis, all reviewed by supB.
      // All 6 theses share one reviewer (supB) — single cluster of 6.
      // councilSize=3 + required external chair means only 1 of {supA, supC}
      // can fit as the supervisor filler.
      const theses = [
        makeThesis('t1', 'supA', 'supB'),
        makeThesis('t2', 'supA', 'supB'),
        makeThesis('t3', 'supA', 'supB'),
        makeThesis('t4', 'supA', 'supB'),
        makeThesis('t5', 'supA', 'supB'),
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

      // All 6 theses share one reviewer (supB) → single cluster of 6.
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(6);

      // councilSize=3 is a hard cap: supB (mandatory reviewer) + extD (required
      // external chair) take 2 seats; only 1 of {supA, supC} fits as the
      // supervisor filler.
      expect(result[0].members).toHaveLength(3);
      const memberIds = result[0].members.map((m) => m.userId);
      expect(memberIds).toContain('supB');
      expect(memberIds).toContain('extD');
      expect(memberIds.includes('supA') || memberIds.includes('supC')).toBe(
        true,
      );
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

    it('should fill remaining seats with supervisor then outsider', async () => {
      // 1 reviewer (mandatory), supervisor fills seat 2, outsider fills seat 3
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
      // revB is mandatory (reviewer), supA fills from cluster supervisors, extC is outsider filler
      expect(memberIds).toContain('revB');
      expect(memberIds).toContain('supA');
      expect(memberIds).toContain('extC');
    });

    it('should drop supervisor when seats are full of mandatory reviewers', async () => {
      // One supervisor with 3 theses, 3 distinct reviewers — councilSize=3.
      // All 3 reviewers MUST fit; supervisor (SHOULD) is dropped.
      const theses = [
        makeThesis('t1', 'supA', 'revX'),
        makeThesis('t2', 'supA', 'revY'),
        makeThesis('t3', 'supA', 'revZ'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('revX', { title: 'PGS.TS.' }),
        makeInstructor('revY'),
        makeInstructor('revZ'),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'revX' }],
      });

      expect(result).toHaveLength(1);
      const memberIds = new Set(result[0].members.map((m) => m.userId));
      // All 3 reviewers present (MUST)
      expect(memberIds.has('revX')).toBe(true);
      expect(memberIds.has('revY')).toBe(true);
      expect(memberIds.has('revZ')).toBe(true);
      // supA dropped — no seats left (SHOULD, not MUST)
      expect(memberIds.has('supA')).toBe(false);
    });

    it('should not displace a mandatory reviewer when injecting an external chair', async () => {
      // Cluster reviewers = {revA, revB}. councilSize=3 → 1 filler seat for supX.
      // chairCandidate revP is external (not a cluster member) and not a supervisor.
      // Chair injection should add revP by replacing the (non-mandatory) supervisor filler,
      // never replacing revA or revB.
      const theses = [
        makeThesis('t1', 'supX', 'revA'),
        makeThesis('t2', 'supX', 'revB'),
      ];
      const instructors = [
        makeInstructor('supX'),
        makeInstructor('revA'),
        makeInstructor('revB'),
        makeInstructor('revP', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'revP' }],
      });

      expect(result).toHaveLength(1);
      const memberIds = new Set(result[0].members.map((m) => m.userId));
      // Mandatory reviewers must remain
      expect(memberIds.has('revA')).toBe(true);
      expect(memberIds.has('revB')).toBe(true);
      // External chair injected (revP). supX gets displaced as the only non-mandatory filler.
      expect(memberIds.has('revP')).toBe(true);
      // Chair role must be revP
      const chair = result[0].members.find((m) => m.role === 'CHAIR');
      expect(chair!.userId).toBe('revP');
    });

    it('should produce a council smaller than max when natural members are few (max semantics)', async () => {
      // councilSize=5 is a MAX. Cluster has 1 reviewer (mandatory) + 1
      // supervisor (SHOULD). Total natural members = 2 (below floor of 3).
      // Algorithm should add exactly 1 outsider to reach the floor, then stop —
      // not pad to 5.
      const theses = [
        makeThesis('t1', 'supA', 'revB'),
        makeThesis('t2', 'supA', 'revB'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('revB'),
        makeInstructor('extC', { title: 'PGS.TS.' }),
        makeInstructor('extD', { title: 'TS.' }),
        makeInstructor('extE', { title: 'TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 5,
        chairCandidates: [{ userId: 'extC' }],
      });

      expect(result).toHaveLength(1);
      // Floor enforced, max not exhausted
      expect(result[0].members).toHaveLength(3);
    });

    it('should fill supervisors only up to the floor, not pack to the max', async () => {
      // Reviewer revX + 3 supervisors, councilSize=5. councilSize is a MAX, so
      // supervisors fill only up to the floor (MIN_COUNCIL_SIZE=3): revX is
      // mandatory, then 2 of the 3 supervisors are seated to reach 3. The third
      // supervisor is dropped — the council is NOT packed to 5.
      const theses = [
        makeThesis('t1', 'supA', 'revX'),
        makeThesis('t2', 'supB', 'revX'),
        makeThesis('t3', 'supC', 'revX'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('supC'),
        makeInstructor('revX', { title: 'PGS.TS.' }),
        makeInstructor('extD', { title: 'TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 5,
        chairCandidates: [{ userId: 'revX' }],
      });

      expect(result).toHaveLength(1);
      const memberIds = new Set(result[0].members.map((m) => m.userId));
      // revX (reviewer) is mandatory and chairs the council.
      expect(memberIds.has('revX')).toBe(true);
      // Council sits at the floor of 3, not the max of 5.
      expect(result[0].members).toHaveLength(3);
      // Exactly 2 of the 3 supervisors are seated; the surplus one is dropped.
      const seatedSupervisors = ['supA', 'supB', 'supC'].filter((id) =>
        memberIds.has(id),
      );
      expect(seatedSupervisors).toHaveLength(2);
      // No outsider needed — floor reached by reviewer + supervisors.
      expect(memberIds.has('extD')).toBe(false);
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

  describe('chair capacity feasibility', () => {
    // Each test covers one failure mode from the design doc.

    it('case A — throws when sum of chair caps is below number of councils', async () => {
      // 4 reviewers in distinct clusters (councilSize=3 prevents merging all).
      // Chair caps total to 1 — well below the >= 2 councils we'll need.
      const theses = [
        makeThesis('t1', 'supX', 'revA'),
        makeThesis('t2', 'supX', 'revB'),
        makeThesis('t3', 'supX', 'revC'),
        makeThesis('t4', 'supX', 'revD'),
      ];
      const instructors = [
        makeInstructor('supX'),
        makeInstructor('revA'),
        makeInstructor('revB'),
        makeInstructor('revC'),
        makeInstructor('revD'),
      ];
      setupMocks(theses, instructors);

      await expect(
        service.generateDraftCouncils({
          periodId: 'period-1',
          councilSize: 3,
          chairCandidates: [{ userId: 'revA', maxCouncils: 1 }],
        }),
      ).rejects.toThrow(/no feasible chair assignment/i);
    });

    it('case C — throws when a chair has capacity but supervises in every cluster', async () => {
      // chair 'supX' has cap 5 but is the supervisor in both clusters → can
      // chair neither. (Sum-of-caps would mask this.)
      const theses = [
        makeThesis('t1', 'supX', 'revA'),
        makeThesis('t2', 'supX', 'revB'),
        makeThesis('t3', 'supX', 'revC'),
        makeThesis('t4', 'supX', 'revD'),
      ];
      const instructors = [
        makeInstructor('supX'),
        makeInstructor('revA'),
        makeInstructor('revB'),
        makeInstructor('revC'),
        makeInstructor('revD'),
      ];
      setupMocks(theses, instructors);

      await expect(
        service.generateDraftCouncils({
          periodId: 'period-1',
          councilSize: 3,
          chairCandidates: [{ userId: 'supX', maxCouncils: 5 }],
        }),
      ).rejects.toThrow(/no feasible chair assignment/i);
    });

    it('case D — solves the greedy ordering trap that the matcher catches', async () => {
      // Two clusters via distinct reviewer groups. Both chair candidates are
      // eligible for cluster 0, but only one is eligible for cluster 1
      // (the other supervises there). Greedy that picks the wrong chair for
      // cluster 0 would leave cluster 1 unchaired.
      const theses = [
        makeThesis('t1', 'supX', 'revA'),
        makeThesis('t2', 'supX', 'revA'),
        makeThesis('t3', 'supX', 'revA'),
        makeThesis('t4', 'supX', 'revA'),
        makeThesis('t5', 'chairB', 'revC'),
        makeThesis('t6', 'chairB', 'revC'),
        makeThesis('t7', 'chairB', 'revC'),
        makeThesis('t8', 'chairB', 'revC'),
      ];
      const instructors = [
        makeInstructor('supX'),
        makeInstructor('chairA'),
        makeInstructor('chairB'),
        makeInstructor('revA'),
        makeInstructor('revC'),
      ];
      setupMocks(theses, instructors);

      // chairA can chair both clusters; chairB can only chair cluster 0 (it
      // supervises in cluster 1). Caps of 1 each force matcher to pick
      // chairB→cluster0 and chairA→cluster1.
      // maxThesesPerCouncil=4 keeps the two reviewer groups in separate
      // clusters (combined 8 > 4 blocks the merge).
      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        maxThesesPerCouncil: 4,
        chairCandidates: [
          { userId: 'chairA', maxCouncils: 1 },
          { userId: 'chairB', maxCouncils: 1 },
        ],
      });

      expect(result.councils.length).toBe(2);
      // Both councils must have a chair from our candidate list.
      const chairIds = result.councils.map(
        (c) => c.members.find((m) => m.role === 'CHAIR')!.userId,
      );
      expect(chairIds.sort()).toEqual(['chairA', 'chairB']);
    });

    it('checkChairFeasibility — layer-1 cardinality returns infeasible before clustering', async () => {
      // 12 theses needing >= 2 councils (maxThesesPerCouncil=8 default would
      // make this 2 councils minimum). Total chair capacity = 1 → cardinality
      // alone proves it can't work, without invoking the clustering pipeline.
      prisma.period.findUnique.mockResolvedValue({ id: 'period-1' });
      prisma.thesis.count
        .mockResolvedValueOnce(12) // eligibleThesesCount
        .mockResolvedValueOnce(0) // phase1GradingCount
        .mockResolvedValueOnce(0); // unresolvedCount
      prisma.defenseCouncil.count.mockResolvedValue(0);
      prisma.user.count.mockResolvedValue(10);
      prisma.thesis.findMany.mockResolvedValueOnce([]); // overview domain distribution

      const result = await service.checkChairFeasibility({
        periodId: 'period-1',
        chairCandidates: [{ userId: 'solo', maxCouncils: 1 }],
      });

      expect(result.feasible).toBe(false);
      expect(result.councilEstimate).toBe(2);
      expect(result.reasons.join(' ')).toMatch(/capacity \(1\)/);
      expect(result.reasons.join(' ')).toMatch(/below.*minimum.*2/i);
    });

    it('case E — uncapped chair candidate succeeds across many clusters', async () => {
      // Mirror image of case A: same data but the lone chair is uncapped.
      // Cardinality cannot block — matching must succeed.
      const theses = [
        makeThesis('t1', 'supX', 'revA'),
        makeThesis('t2', 'supX', 'revB'),
        makeThesis('t3', 'supX', 'revC'),
        makeThesis('t4', 'supX', 'revD'),
      ];
      const instructors = [
        makeInstructor('supX'),
        makeInstructor('chairZ'),
        makeInstructor('revA'),
        makeInstructor('revB'),
        makeInstructor('revC'),
        makeInstructor('revD'),
      ];
      setupMocks(theses, instructors);

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        // Force separate clusters so the uncapped chair must be reused.
        maxThesesPerCouncil: 1,
        chairCandidates: [{ userId: 'chairZ' }], // uncapped
      });

      expect(result.councils.length).toBeGreaterThanOrEqual(2);
      for (const c of result.councils) {
        const chair = c.members.find((m) => m.role === 'CHAIR');
        expect(chair!.userId).toBe('chairZ');
      }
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

  describe('councilSize up to 5, chair-first ordering, and consolidation', () => {
    // A thesis with an explicit (distinct) research domain so two theses can be
    // made to share NO affinity (different domains, different people).
    function makeThesisWithDomain(
      id: string,
      supervisorId: string,
      reviewerId: string,
      domainId: string,
    ) {
      const t = makeThesis(id, supervisorId, reviewerId);
      t.domains = [{ domainId }];
      t.instructor.instructorDomains = [{ domainId }];
      return t;
    }

    it('should produce a 5-member council when a cluster has 5 mandatory reviewers (councilSize=5)', async () => {
      // One supervisor, 5 theses each with a distinct reviewer. The shared
      // supervisor merges all five reviewer groups into one cluster; all five
      // reviewers are mandatory, filling a 5-member council.
      const theses = [
        makeThesis('t1', 'supX', 'revA'),
        makeThesis('t2', 'supX', 'revB'),
        makeThesis('t3', 'supX', 'revC'),
        makeThesis('t4', 'supX', 'revD'),
        makeThesis('t5', 'supX', 'revE'),
      ];
      const instructors = [
        makeInstructor('supX'),
        makeInstructor('revA', { title: 'PGS.TS.' }),
        makeInstructor('revB'),
        makeInstructor('revC'),
        makeInstructor('revD'),
        makeInstructor('revE'),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 5,
        chairCandidates: [{ userId: 'revA' }],
      });

      expect(result).toHaveLength(1);
      // All 5 reviewers are mandatory → a full 5-member council.
      expect(result[0].members).toHaveLength(5);
      const memberIds = new Set(result[0].members.map((m) => m.userId));
      for (const r of ['revA', 'revB', 'revC', 'revD', 'revE']) {
        expect(memberIds.has(r)).toBe(true);
      }
    });

    it('should seat the chair before supervisors so the council stays lean (councilSize=5)', async () => {
      // 1 reviewer + an external chair + 4 available supervisors, councilSize=5.
      // Because the chair is seated as part of the core (after reviewers, before
      // supervisor fill), only ONE supervisor is needed to reach the floor of 3
      // — the council is 3 members, not packed to 5.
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
        makeInstructor('revX'),
        makeInstructor('extE', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 5,
        chairCandidates: [{ userId: 'extE' }],
      });

      expect(result).toHaveLength(1);
      // reviewer (revX) + chair (extE) + exactly 1 supervisor → 3 members.
      expect(result[0].members).toHaveLength(3);
      const memberIds = new Set(result[0].members.map((m) => m.userId));
      expect(memberIds.has('revX')).toBe(true);
      const chair = result[0].members.find((m) => m.role === 'CHAIR');
      expect(chair!.userId).toBe('extE');
      const seatedSupervisors = ['supA', 'supB', 'supC', 'supD'].filter((id) =>
        memberIds.has(id),
      );
      expect(seatedSupervisors).toHaveLength(1);
    });

    it('should consolidate zero-affinity under-full clusters into one council', async () => {
      // Two theses with NO shared supervisor, NO cross-link, and DISTINCT
      // domains → zero affinity, so the affinity pass never merges them. The
      // consolidation pass packs the two under-full clusters together (2
      // reviewers ≤ councilSize, 2 theses ≤ maxThesesPerCouncil).
      const theses = [
        makeThesisWithDomain('t1', 'sup1', 'rev1', 'dA'),
        makeThesisWithDomain('t2', 'sup2', 'rev2', 'dB'),
      ];
      const instructors = [
        makeInstructor('sup1', { domainIds: ['dA'] }),
        makeInstructor('sup2', { domainIds: ['dB'] }),
        makeInstructor('rev1', { domainIds: ['dA'] }),
        makeInstructor('rev2', { domainIds: ['dB'] }),
        makeInstructor('extC', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'extC' }],
      });

      // Without consolidation this would be 2 single-thesis councils; the pass
      // merges them into one.
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(2);
      const memberIds = new Set(result[0].members.map((m) => m.userId));
      expect(memberIds.has('rev1')).toBe(true);
      expect(memberIds.has('rev2')).toBe(true);
    });

    it('should NOT consolidate when the merge would make the chair infeasible', async () => {
      // Same zero-affinity under-full clusters, but the only chair candidates
      // are the two supervisors. Merged, both supervise a thesis in the council
      // → neither can chair (infeasible). Kept separate, each council can borrow
      // the OTHER supervisor as chair. The feasibility gate keeps them apart.
      const theses = [
        makeThesisWithDomain('t1', 'sup1', 'rev1', 'dA'),
        makeThesisWithDomain('t2', 'sup2', 'rev2', 'dB'),
      ];
      const instructors = [
        makeInstructor('sup1', { domainIds: ['dA'] }),
        makeInstructor('sup2', { domainIds: ['dB'] }),
        makeInstructor('rev1', { domainIds: ['dA'] }),
        makeInstructor('rev2', { domainIds: ['dB'] }),
      ];
      setupMocks(theses, instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
        chairCandidates: [{ userId: 'sup1' }, { userId: 'sup2' }],
      });

      // Two councils, each with a feasible chair (the other cluster's supervisor).
      expect(result).toHaveLength(2);
      for (const council of result) {
        const chair = council.members.find((m) => m.role === 'CHAIR');
        expect(chair).toBeDefined();
        expect(['sup1', 'sup2']).toContain(chair!.userId);
      }
    });
  });
});
