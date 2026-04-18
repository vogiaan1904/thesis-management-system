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
  }

  describe('reviewer network clustering', () => {
    it('should group cross-reviewing supervisors into one council', async () => {
      // Real-world pattern: Sup A reviews Sup B's theses and vice versa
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

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
      });

      // All 4 theses should be in ONE council (connected via cross-review)
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(4);

      // Both supervisors should be council members
      const memberIds = result[0].members.map((m) => m.userId);
      expect(memberIds).toContain('supA');
      expect(memberIds).toContain('supB');
    });

    it('should include shared reviewer as council member (Chair candidate)', async () => {
      // Pattern from real example: revC reviews theses from both supA and supB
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

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
      });

      expect(result).toHaveLength(1);
      const memberIds = result[0].members.map((m) => m.userId);
      expect(memberIds).toContain('supA');
      expect(memberIds).toContain('supB');
      expect(memberIds).toContain('revC');
    });

    it('should NOT group unconnected supervisors into the same council', async () => {
      // Two separate networks: supA↔revAB and supC↔revCD — no connection
      const theses = [
        makeThesis('t1', 'supA', 'revAB'),
        makeThesis('t2', 'supA', 'revAB'),
        makeThesis('t3', 'supA', 'revAB'),
        makeThesis('t4', 'supC', 'revCD'),
        makeThesis('t5', 'supC', 'revCD'),
        makeThesis('t6', 'supC', 'revCD'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('revAB', { title: 'PGS.TS.' }),
        makeInstructor('supC'),
        makeInstructor('revCD', { title: 'PGS.TS.' }),
        makeInstructor('ext1'),
        makeInstructor('ext2'),
      ];
      setupMocks(theses, instructors);

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
      });

      // Should produce 2 separate councils
      expect(result).toHaveLength(2);

      const council1ThesisIds = result[0].theses.map((t) => t.id).sort();
      const council2ThesisIds = result[1].theses.map((t) => t.id).sort();

      // Each council should have theses from one network
      const network1 = ['t1', 't2', 't3'];
      const network2 = ['t4', 't5', 't6'];
      const isCorrectGrouping =
        (JSON.stringify(council1ThesisIds) === JSON.stringify(network1) &&
          JSON.stringify(council2ThesisIds) === JSON.stringify(network2)) ||
        (JSON.stringify(council1ThesisIds) === JSON.stringify(network2) &&
          JSON.stringify(council2ThesisIds) === JSON.stringify(network1));
      expect(isCorrectGrouping).toBe(true);
    });

    it('should connect supervisors through a shared reviewer (transitive link)', async () => {
      // supA and supB are not directly connected, but revC reviews both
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

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
      });

      // revC connects supA and supB → all in one council
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(4);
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

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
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

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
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

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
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
    it('should split oversized clusters while interleaving supervisors per chunk', async () => {
      // 12 theses with cross-reviewing supervisors — should split into 2 councils
      // each with theses from BOTH supervisors
      const theses = [
        // supA's 6 theses, reviewed by supB
        ...Array.from({ length: 6 }, (_, i) =>
          makeThesis(`ta${i}`, 'supA', 'supB'),
        ),
        // supB's 6 theses, reviewed by supA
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

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        maxThesesPerCouncil: 8,
        councilSize: 3,
      });

      // Should split into 2 councils, each ≤ 8
      expect(result.length).toBeGreaterThanOrEqual(2);
      for (const council of result) {
        expect(council.theses.length).toBeLessThanOrEqual(8);
        // Each council must have theses from BOTH supervisors (cross-supervisor diversity)
        const supervisorIds = new Set(
          council.theses.map((t) => t.supervisorId),
        );
        expect(supervisorIds.size).toBeGreaterThanOrEqual(2);
      }
    });

    it('should pair connected supervisors when splitting a large network', async () => {
      // 3 supervisors all interconnected: A↔B, B↔C, A↔C
      // Total 18 theses, max 8 per council
      const theses = [
        ...Array.from({ length: 6 }, (_, i) =>
          makeThesis(`ta${i}`, 'supA', 'supB'),
        ),
        ...Array.from({ length: 6 }, (_, i) =>
          makeThesis(`tb${i}`, 'supB', 'supC'),
        ),
        ...Array.from({ length: 6 }, (_, i) =>
          makeThesis(`tc${i}`, 'supC', 'supA'),
        ),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('supC'),
        makeInstructor('extD', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        maxThesesPerCouncil: 8,
        councilSize: 3,
      });

      // Should produce 2-3 councils, none with all theses from single supervisor
      expect(result.length).toBeGreaterThanOrEqual(2);
      for (const council of result) {
        expect(council.theses.length).toBeLessThanOrEqual(8);
        // Each council should have theses from at least 2 supervisors
        const supervisorIds = new Set(
          council.theses.map((t) => t.supervisorId),
        );
        expect(supervisorIds.size).toBeGreaterThanOrEqual(2);
      }
    });

    it('should merge tiny clusters (1-2 theses) into compatible ones', async () => {
      const theses = [
        // Main network: supA↔supB with 5 theses
        makeThesis('t1', 'supA', 'supB'),
        makeThesis('t2', 'supA', 'supB'),
        makeThesis('t3', 'supB', 'supA'),
        makeThesis('t4', 'supB', 'supA'),
        makeThesis('t5', 'supA', 'supB'),
        // Isolated: supC with only 1 thesis
        makeThesis('t6', 'supC', 'revD'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('supB'),
        makeInstructor('supC'),
        makeInstructor('revD', { title: 'PGS.TS.' }),
      ];
      setupMocks(theses, instructors);

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        maxThesesPerCouncil: 8,
        councilSize: 3,
      });

      // The tiny cluster (t6) should be merged into the main one
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(6);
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

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
      });

      // Without reviewer connections, each supervisor is isolated
      // but tiny clusters should be merged
      expect(result.length).toBeGreaterThanOrEqual(1);
      const totalTheses = result.reduce(
        (sum, c) => sum + c.theses.length,
        0,
      );
      expect(totalTheses).toBe(3);
    });

    it('should fill members from domain-matched instructors when network is too small', async () => {
      // Only 2 instructors in the network, but councilSize=3
      const theses = [
        makeThesis('t1', 'supA', 'revB'),
        makeThesis('t2', 'supA', 'revB'),
      ];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('revB'),
        makeInstructor('extC', { title: 'PGS.TS.' }), // Should be filled in
      ];
      setupMocks(theses, instructors);

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        councilSize: 3,
      });

      expect(result).toHaveLength(1);
      expect(result[0].members).toHaveLength(3);
      const memberIds = result[0].members.map((m) => m.userId);
      expect(memberIds).toContain('supA');
      expect(memberIds).toContain('revB');
      expect(memberIds).toContain('extC');
    });

    it('should throw if not enough instructors for council size', async () => {
      const theses = [makeThesis('t1', 'supA', 'revB')];
      const instructors = [
        makeInstructor('supA'),
        makeInstructor('revB'),
      ];
      setupMocks(theses, instructors);

      await expect(
        service.generateDraftCouncils({
          periodId: 'period-1',
          councilSize: 3,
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

      const result = await service.generateDraftCouncils({
        periodId: 'period-1',
        maxThesesPerCouncil: 10,
        councilSize: 3,
      });

      // All 9 theses in one council (all connected through review network)
      expect(result).toHaveLength(1);
      expect(result[0].theses).toHaveLength(9);

      // Members should be son, tung, phuong (the review network)
      const memberIds = result[0].members.map((m) => m.userId).sort();
      expect(memberIds).toEqual(['phuong', 'son', 'tung']);

      // Reviewer C should be Chair (reviewer-only + highest title PGS.TS.)
      const chair = result[0].members.find((m) => m.role === 'CHAIR');
      expect(chair!.userId).toBe('phuong');

      // Supervisor A or Supervisor B should be Secretary (both are supervisors)
      const secretary = result[0].members.find((m) => m.role === 'SECRETARY');
      expect(['son', 'tung']).toContain(secretary!.userId);
    });
  });
});
