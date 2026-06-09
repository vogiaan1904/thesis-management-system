import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DefenseCouncilsService } from './defense-councils.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

describe('DefenseCouncilsService', () => {
  let service: DefenseCouncilsService;
  let prisma: MockPrismaService;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DefenseCouncilsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<DefenseCouncilsService>(DefenseCouncilsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // create()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('create', () => {
    const validDto = {
      periodId: 'p1',
      name: 'Council 1',
      members: [
        { userId: 'u1', role: 'CHAIR' as const },
        { userId: 'u2', role: 'MEMBER' as const },
        { userId: 'u3', role: 'SECRETARY' as const },
      ],
    };

    it('should create council with valid composition', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.user.findMany.mockResolvedValue([
        { id: 'u1', role: 'INSTRUCTOR', isActive: true },
        { id: 'u2', role: 'INSTRUCTOR', isActive: true },
        { id: 'u3', role: 'INSTRUCTOR', isActive: true },
      ]);
      const created = { id: 'c1', ...validDto, members: [] };
      prisma.defenseCouncil.create.mockResolvedValue(created);

      const result = await service.create(validDto);

      expect(result.id).toBe('c1');
      expect(prisma.defenseCouncil.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException when period not found', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.create(validDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when no CHAIR', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });

      const noChair = {
        ...validDto,
        members: [
          { userId: 'u1', role: 'MEMBER' as const },
          { userId: 'u2', role: 'MEMBER' as const },
          { userId: 'u3', role: 'SECRETARY' as const },
        ],
      };

      await expect(service.create(noChair)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when no SECRETARY', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });

      const noSecretary = {
        ...validDto,
        members: [
          { userId: 'u1', role: 'CHAIR' as const },
          { userId: 'u2', role: 'MEMBER' as const },
          { userId: 'u3', role: 'MEMBER' as const },
        ],
      };

      await expect(service.create(noSecretary)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException for duplicate users', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });

      const dupUsers = {
        ...validDto,
        members: [
          { userId: 'u1', role: 'CHAIR' as const },
          { userId: 'u1', role: 'MEMBER' as const },
          { userId: 'u3', role: 'SECRETARY' as const },
        ],
      };

      await expect(service.create(dupUsers)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when member is not an instructor', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      // Only 2 found (one is a student) — count mismatch
      prisma.user.findMany.mockResolvedValue([
        { id: 'u1', role: 'INSTRUCTOR', isActive: true },
        { id: 'u3', role: 'INSTRUCTOR', isActive: true },
      ]);

      await expect(service.create(validDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // assignTheses()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('assignTheses', () => {
    const councilId = 'c1';
    const dto = { thesisIds: ['t1', 't2'] };

    it('should assign theses and transition to DEFENSE_SCHEDULED', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({
        id: councilId,
        name: 'Council 1',
        members: [{ userId: 'u1' }, { userId: 'u2' }, { userId: 'u3' }],
      });
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'T1',
          status: 'ELIGIBLE_FOR_DEFENSE',
          studentId: 's1',
          instructorId: 'i1',
          defenseCouncilThesis: null,
        },
        {
          id: 't2',
          thesisTitle: 'T2',
          status: 'ELIGIBLE_FOR_DEFENSE',
          studentId: 's2',
          instructorId: 'i2',
          defenseCouncilThesis: null,
        },
      ]);

      const result = await service.assignTheses(councilId, dto);

      expect(result.message).toContain('2 theses');
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(eventEmitter.emit).toHaveBeenCalledTimes(2);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.THESIS_ASSIGNED_TO_COUNCIL,
        expect.objectContaining({ thesisId: 't1', councilId }),
      );
    });

    it('should throw NotFoundException when council not found', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(null);

      await expect(service.assignTheses(councilId, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when a thesis not found', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({
        id: councilId,
        members: [],
      });
      prisma.thesis.findMany.mockResolvedValue([{ id: 't1' }]); // Only 1 of 2 found

      await expect(service.assignTheses(councilId, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when thesis is not ELIGIBLE_FOR_DEFENSE', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({
        id: councilId,
        members: [],
      });
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'T1',
          status: 'ELIGIBLE_FOR_DEFENSE',
          defenseCouncilThesis: null,
        },
        {
          id: 't2',
          thesisTitle: 'T2',
          status: 'IN_PROGRESS',
          defenseCouncilThesis: null,
        },
      ]);

      await expect(service.assignTheses(councilId, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw ConflictException when thesis already in a council', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({
        id: councilId,
        members: [],
      });
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'T1',
          status: 'ELIGIBLE_FOR_DEFENSE',
          defenseCouncilThesis: null,
        },
        {
          id: 't2',
          thesisTitle: 'T2',
          status: 'ELIGIBLE_FOR_DEFENSE',
          defenseCouncilThesis: { councilId: 'other' },
        },
      ]);

      await expect(service.assignTheses(councilId, dto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // removeThesis()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('removeThesis', () => {
    it('should remove thesis from council and revert status', async () => {
      prisma.defenseCouncilThesis.findFirst.mockResolvedValue({
        id: 'dct-1',
        councilId: 'c1',
        thesisId: 't1',
      });
      prisma.thesisGrade.findFirst.mockResolvedValue(null);

      const result = await service.removeThesis('c1', 't1');

      expect(result.message).toContain('removed');
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('should throw NotFoundException when thesis not in council', async () => {
      prisma.defenseCouncilThesis.findFirst.mockResolvedValue(null);

      await expect(service.removeThesis('c1', 't1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when UV grades exist', async () => {
      prisma.defenseCouncilThesis.findFirst.mockResolvedValue({ id: 'dct-1' });
      prisma.thesisGrade.findFirst.mockResolvedValue({
        id: 'g1',
        gradeType: 'COUNCIL',
      });

      await expect(service.removeThesis('c1', 't1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // findOne()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('findOne', () => {
    it('should return council with members and theses', async () => {
      const council = { id: 'c1', name: 'Council 1', members: [], theses: [] };
      prisma.defenseCouncil.findUnique.mockResolvedValue(council);

      const result = await service.findOne('c1');

      expect(result).toEqual(council);
    });

    it('should throw NotFoundException when council not found', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(null);

      await expect(service.findOne('invalid')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // remove()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('remove', () => {
    it('should delete council and revert thesis statuses', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({
        id: 'c1',
        theses: [{ thesisId: 't1' }, { thesisId: 't2' }],
      });
      prisma.thesisGrade.findFirst.mockResolvedValue(null);
      prisma.thesis.updateMany.mockResolvedValue({ count: 2 });
      prisma.defenseCouncil.delete.mockResolvedValue({});

      const result = await service.remove('c1');

      expect(result.message).toContain('deleted');
      expect(prisma.thesis.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['t1', 't2'] } },
        data: { status: 'ELIGIBLE_FOR_DEFENSE' },
      });
    });

    it('should throw NotFoundException when council not found', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(null);

      await expect(service.remove('invalid')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when UV grades exist', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({
        id: 'c1',
        theses: [{ thesisId: 't1' }],
      });
      prisma.thesisGrade.findFirst.mockResolvedValue({
        id: 'g1',
        gradeType: 'COUNCIL',
      });

      await expect(service.remove('c1')).rejects.toThrow(BadRequestException);
    });

    it('should delete council with no theses without reverting', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({
        id: 'c1',
        theses: [],
      });
      prisma.defenseCouncil.delete.mockResolvedValue({});

      const result = await service.remove('c1');

      expect(result.message).toContain('deleted');
      expect(prisma.thesis.updateMany).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getGenerationOverview()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getGenerationOverview', () => {
    // Helper: 3 thesis.count calls — eligible, phase1Grading, unresolved
    const setupOverviewCounts = (
      eligible: number,
      phase1Grading: number,
      unresolved: number,
    ) => {
      prisma.thesis.count
        .mockResolvedValueOnce(eligible)
        .mockResolvedValueOnce(phase1Grading)
        .mockResolvedValueOnce(unresolved);
    };

    it('should return overview with canGenerate=true when conditions met', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      setupOverviewCounts(5, 0, 0);
      prisma.defenseCouncil.count.mockResolvedValue(0);
      prisma.user.count.mockResolvedValue(10);
      prisma.thesis.findMany.mockResolvedValue([
        {
          domains: [{ domain: { id: 'd1', name: 'AI' } }],
          instructor: {
            instructorDomains: [{ domain: { id: 'd1', name: 'AI' } }],
          },
        },
      ]);

      const result = await service.getGenerationOverview('p1');

      expect(result.canGenerate).toBe(true);
      expect(result.blockingReasons).toHaveLength(0);
      expect(result.eligibleThesesCount).toBe(5);
      expect(result.phase1GradingCount).toBe(0);
      expect(result.canApply).toBe(true);
      expect(result.domainDistribution).toEqual([
        { domainId: 'd1', domainName: 'AI', count: 1 },
      ]);
    });

    it('should return canApply=false when phase1Grading theses exist', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      setupOverviewCounts(5, 3, 0); // 3 still in phase1Grading
      prisma.defenseCouncil.count.mockResolvedValue(0);
      prisma.user.count.mockResolvedValue(10);
      prisma.thesis.findMany.mockResolvedValue([]);

      const result = await service.getGenerationOverview('p1');

      expect(result.canGenerate).toBe(true);
      expect(result.canApply).toBe(false);
      expect(result.phase1GradingCount).toBe(3);
    });

    it('should block when councils already exist', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      setupOverviewCounts(5, 0, 0);
      prisma.defenseCouncil.count.mockResolvedValue(2);
      prisma.user.count.mockResolvedValue(10);
      prisma.thesis.findMany.mockResolvedValue([]);

      const result = await service.getGenerationOverview('p1');

      expect(result.canGenerate).toBe(false);
      expect(result.blockingReasons).toContainEqual(
        expect.stringContaining('Councils already exist'),
      );
    });

    it('should block when unresolved theses exist', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      setupOverviewCounts(5, 0, 3);
      prisma.defenseCouncil.count.mockResolvedValue(0);
      prisma.user.count.mockResolvedValue(10);
      prisma.thesis.findMany.mockResolvedValue([]);

      const result = await service.getGenerationOverview('p1');

      expect(result.canGenerate).toBe(false);
      expect(result.blockingReasons).toContainEqual(
        expect.stringContaining('no reviewer assigned yet'),
      );
    });

    it('should block when no eligible theses', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      setupOverviewCounts(0, 0, 0);
      prisma.defenseCouncil.count.mockResolvedValue(0);
      prisma.user.count.mockResolvedValue(10);
      prisma.thesis.findMany.mockResolvedValue([]);

      const result = await service.getGenerationOverview('p1');

      expect(result.canGenerate).toBe(false);
      expect(result.blockingReasons).toContainEqual(
        expect.stringContaining('No theses with reviewers assigned'),
      );
    });

    it('should throw NotFoundException when period not found', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.getGenerationOverview('invalid')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // generateDraftCouncils()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('generateDraftCouncils', () => {
    const makeThesis = (
      id: string,
      instructorId: string,
      domainIds: string[],
    ) => ({
      id,
      thesisTitle: `Thesis ${id}`,
      instructorId,
      studentName: `Student ${id}`,
      domains: domainIds.map((d) => ({ domainId: d })),
      instructor: {
        id: instructorId,
        fullName: `Instructor ${instructorId}`,
        instructorDomains: domainIds.map((d) => ({ domainId: d })),
      },
      reviewer: null,
    });

    const makeInstructor = (id: string, domainIds: string[]) => ({
      id,
      fullName: `Instructor ${id}`,
      email: `${id}@hcmiu.edu.vn`,
      academicTitle: null,
      instructorDomains: domainIds.map((d) => ({
        domain: { id: d, name: `Domain ${d}` },
      })),
      councilMemberships: [],
    });

    // Helper to set up the overview mocks to pass pre-validation
    const setupValidOverview = (eligibleCount: number) => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.thesis.count
        .mockResolvedValueOnce(eligibleCount) // eligible
        .mockResolvedValueOnce(0) // phase1GradingCount
        .mockResolvedValueOnce(0); // unresolved
      prisma.defenseCouncil.count.mockResolvedValue(0);
      prisma.user.count.mockResolvedValue(10);
      // For overview's thesis.findMany (domain distribution)
      prisma.thesis.findMany.mockResolvedValueOnce([]);
      // Domain group map (required by buildDomainGroupMap)
      prisma.domainGroupMember.findMany.mockResolvedValue([]);
    };

    it('should generate a single council for a small number of theses', async () => {
      setupValidOverview(3);

      const theses = [
        makeThesis('t1', 'i1', ['d1']),
        makeThesis('t2', 'i2', ['d1']),
        makeThesis('t3', 'i3', ['d1']),
      ];
      const instructors = [
        makeInstructor('i1', ['d1']),
        makeInstructor('i2', ['d1']),
        makeInstructor('i3', ['d1']),
        makeInstructor('i4', ['d1']),
      ];

      // Second findMany call for generateDraftCouncils theses
      prisma.thesis.findMany.mockResolvedValueOnce(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'p1',
        councilSize: 3,
        // i1, i2, i3 are all supervisors so none qualifies as chair in this
        // council. i4 is the floor-filler outsider and is the only legal chair
        // candidate (the matcher is strict — no silent fallback to supervisors).
        chairCandidates: [{ userId: 'i4' }],
      });

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Committee 1');
      expect(result[0].members).toHaveLength(3);
      expect(result[0].theses).toHaveLength(3);
    });

    it('should create multiple councils when theses exceed maxPerCouncil', async () => {
      setupValidOverview(6);

      const theses = Array.from({ length: 6 }, (_, i) =>
        makeThesis(`t${i}`, `i${i % 3}`, ['d1']),
      );
      const instructors = [
        makeInstructor('i0', ['d1']),
        makeInstructor('i1', ['d1']),
        makeInstructor('i2', ['d1']),
        makeInstructor('i3', ['d1']),
      ];

      prisma.thesis.findMany.mockResolvedValueOnce(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'p1',
        maxThesesPerCouncil: 5,
        councilSize: 3,
        chairCandidates: [{ userId: 'i3' }],
      });

      expect(result.length).toBeGreaterThanOrEqual(2);
      const totalTheses = result.reduce((sum, c) => sum + c.theses.length, 0);
      expect(totalTheses).toBe(6);
    });

    it('should give supervisor bonus when scoring members', async () => {
      setupValidOverview(2);

      const theses = [
        makeThesis('t1', 'i1', ['d1']),
        makeThesis('t2', 'i2', ['d1']),
      ];
      const instructors = [
        makeInstructor('i1', ['d1']), // supervisor of t1 — should get bonus
        makeInstructor('i2', ['d1']), // supervisor of t2 — should get bonus
        makeInstructor('i3', ['d1']), // not a supervisor
        makeInstructor('i4', ['d2']), // no domain overlap, no supervisor bonus
      ];

      prisma.thesis.findMany.mockResolvedValueOnce(theses);
      prisma.user.findMany.mockResolvedValue(instructors);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'p1',
        councilSize: 3,
        chairCandidates: [{ userId: 'i3' }],
      });

      expect(result).toHaveLength(1);
      const memberIds = result[0].members.map((m) => m.userId);
      // i1 and i2 should be selected (supervisor bonus) plus i3 (domain match)
      expect(memberIds).toContain('i1');
      expect(memberIds).toContain('i2');
      // i4 should not be selected (no domain overlap, no bonus)
      expect(memberIds).not.toContain('i4');
    });

    it('should assign all members as MEMBER role', async () => {
      setupValidOverview(2);

      prisma.thesis.findMany.mockResolvedValueOnce([
        makeThesis('t1', 'i1', ['d1']),
      ]);
      prisma.user.findMany.mockResolvedValue([
        makeInstructor('i1', ['d1']),
        makeInstructor('i2', ['d1']),
        makeInstructor('i3', ['d1']),
      ]);

      const { councils: result } = await service.generateDraftCouncils({
        periodId: 'p1',
        councilSize: 3,
        chairCandidates: [{ userId: 'i2' }],
      });

      // New algorithm assigns CHAIR/SECRETARY/MEMBER roles based on reviewer network
      const roles = result[0].members.map((m) => m.role);
      expect(roles.filter((r) => r === 'CHAIR')).toHaveLength(1);
      expect(roles.filter((r) => r === 'SECRETARY')).toHaveLength(1);
    });

    it('should throw when not enough instructors', async () => {
      setupValidOverview(2);

      prisma.thesis.findMany.mockResolvedValueOnce([
        makeThesis('t1', 'i1', ['d1']),
      ]);
      prisma.user.findMany.mockResolvedValue([
        makeInstructor('i1', ['d1']),
        makeInstructor('i2', ['d1']),
      ]);

      await expect(
        service.generateDraftCouncils({
          periodId: 'p1',
          councilSize: 3,
          chairCandidates: [{ userId: 'i2' }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw when blocking conditions exist', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.thesis.count
        .mockResolvedValueOnce(5) // eligible
        .mockResolvedValueOnce(0) // phase1Grading
        .mockResolvedValueOnce(2); // unresolved — blocks generation
      prisma.defenseCouncil.count.mockResolvedValue(0);
      prisma.user.count.mockResolvedValue(10);
      prisma.thesis.findMany.mockResolvedValueOnce([]);
      prisma.domainGroupMember.findMany.mockResolvedValue([]);

      await expect(
        service.generateDraftCouncils({
          periodId: 'p1',
          chairCandidates: [{ userId: 'someId' }],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // bulkCreate()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('bulkCreate', () => {
    const validBulkDto = {
      periodId: 'p1',
      councils: [
        {
          name: 'Council 1',
          members: [
            { userId: 'u1', role: 'CHAIR' as const },
            { userId: 'u2', role: 'SECRETARY' as const },
            { userId: 'u3', role: 'MEMBER' as const },
          ],
          thesisIds: ['t1', 't2'],
        },
        {
          name: 'Council 2',
          members: [
            { userId: 'u4', role: 'CHAIR' as const },
            { userId: 'u5', role: 'SECRETARY' as const },
            { userId: 'u6', role: 'MEMBER' as const },
          ],
          thesisIds: ['t3'],
        },
      ],
    };

    it('should create all councils in a transaction', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.defenseCouncil.count.mockResolvedValue(0);
      prisma.user.findMany.mockResolvedValue(
        ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'].map((id) => ({
          id,
          role: 'INSTRUCTOR',
          isActive: true,
        })),
      );
      // First findMany call: validation (3 theses found)
      prisma.thesis.findMany.mockResolvedValueOnce([
        { id: 't1', thesisTitle: 'T1', status: 'ELIGIBLE_FOR_DEFENSE' },
        { id: 't2', thesisTitle: 'T2', status: 'ELIGIBLE_FOR_DEFENSE' },
        { id: 't3', thesisTitle: 'T3', status: 'ELIGIBLE_FOR_DEFENSE' },
      ]);

      // Mock $transaction to execute the callback
      const createdCouncils = [
        {
          id: 'c1',
          name: 'Council 1',
          members: [
            { userId: 'u1', role: 'CHAIR' },
            { userId: 'u2', role: 'SECRETARY' },
            { userId: 'u3', role: 'MEMBER' },
          ],
          _count: { theses: 2 },
        },
        {
          id: 'c2',
          name: 'Council 2',
          members: [
            { userId: 'u4', role: 'CHAIR' },
            { userId: 'u5', role: 'SECRETARY' },
            { userId: 'u6', role: 'MEMBER' },
          ],
          _count: { theses: 1 },
        },
      ];

      prisma.$transaction.mockImplementation(async (cb: any) => {
        // Simulate the transaction callback with a mock tx
        const tx = {
          defenseCouncil: {
            create: jest
              .fn()
              .mockResolvedValueOnce(createdCouncils[0])
              .mockResolvedValueOnce(createdCouncils[1]),
          },
          defenseCouncilThesis: {
            createMany: jest.fn().mockResolvedValue({ count: 0 }),
          },
          thesis: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
        };
        return cb(tx);
      });

      // For notifications — re-fetch theses
      prisma.thesis.findMany
        .mockResolvedValueOnce([
          { id: 't1', thesisTitle: 'T1', studentId: 's1', instructorId: 'i1' },
          { id: 't2', thesisTitle: 'T2', studentId: 's2', instructorId: 'i2' },
        ])
        .mockResolvedValueOnce([
          { id: 't3', thesisTitle: 'T3', studentId: 's3', instructorId: 'i3' },
        ]);

      // Draft marking after bulk create
      prisma.suggestionDraft.updateMany.mockResolvedValue({ count: 0 });

      const result = await service.bulkCreate(validBulkDto);

      expect(result).toHaveLength(2);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.THESIS_ASSIGNED_TO_COUNCIL,
        expect.objectContaining({ thesisId: 't1' }),
      );
    });

    it('should throw when councils already exist', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.defenseCouncil.count.mockResolvedValue(3);

      await expect(service.bulkCreate(validBulkDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw when a council has no CHAIR', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.defenseCouncil.count.mockResolvedValue(0);

      const noChairDto = {
        ...validBulkDto,
        councils: [
          {
            ...validBulkDto.councils[0],
            members: [
              { userId: 'u1', role: 'MEMBER' as const },
              { userId: 'u2', role: 'SECRETARY' as const },
              { userId: 'u3', role: 'MEMBER' as const },
            ],
          },
        ],
      };

      await expect(service.bulkCreate(noChairDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw when thesis appears in multiple councils', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.defenseCouncil.count.mockResolvedValue(0);

      const dupThesisDto = {
        ...validBulkDto,
        councils: [
          { ...validBulkDto.councils[0], thesisIds: ['t1', 't2'] },
          { ...validBulkDto.councils[1], thesisIds: ['t2'] }, // t2 duplicate!
        ],
      };

      await expect(service.bulkCreate(dupThesisDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw when thesis is not ELIGIBLE_FOR_DEFENSE', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.defenseCouncil.count.mockResolvedValue(0);
      prisma.user.findMany.mockResolvedValue(
        ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'].map((id) => ({
          id,
          role: 'INSTRUCTOR',
          isActive: true,
        })),
      );
      prisma.thesis.findMany.mockResolvedValue([
        { id: 't1', thesisTitle: 'T1', status: 'ELIGIBLE_FOR_DEFENSE' },
        { id: 't2', thesisTitle: 'T2', status: 'IN_PROGRESS' }, // wrong status
        { id: 't3', thesisTitle: 'T3', status: 'ELIGIBLE_FOR_DEFENSE' },
      ]);

      await expect(service.bulkCreate(validBulkDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException when period not found', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.bulkCreate(validBulkDto)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // saveCommitteeDraft()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('saveCommitteeDraft', () => {
    const dto = {
      periodId: 'p1',
      committees: [
        {
          name: 'Council 1',
          members: [{ userId: 'u1', role: 'CHAIR' }],
          thesisIds: ['t1'],
        },
      ],
      config: { maxThesesPerCouncil: 8 },
    };

    it('should upsert draft and return it', async () => {
      const saved = {
        id: 'd1',
        periodId: 'p1',
        type: 'COMMITTEE_SUGGESTION',
        status: 'SAVED',
        data: [
          {
            name: 'Council 1',
            members: [{ userId: 'u1', role: 'CHAIR' }],
            thesisIds: ['t1'],
          },
        ],
        config: dto.config,
        createdBy: 'admin-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      prisma.suggestionDraft.upsert.mockResolvedValue(saved);

      const result = await service.saveCommitteeDraft(dto, 'admin-1');

      expect(result.type).toBe('COMMITTEE_SUGGESTION');
      expect(result.status).toBe('SAVED');
      expect(prisma.suggestionDraft.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            periodId_type: { periodId: 'p1', type: 'COMMITTEE_SUGGESTION' },
          },
        }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getCommitteeDraft()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getCommitteeDraft', () => {
    const makeDraft = (thesisIds: string[] = []) => ({
      id: 'd1',
      periodId: 'p1',
      type: 'COMMITTEE_SUGGESTION',
      status: 'SAVED',
      data: [
        {
          name: 'Council 1',
          members: [{ userId: 'u1', role: 'CHAIR' }],
          thesisIds,
        },
      ],
      config: {},
      createdBy: 'admin-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    it('should return null when no draft exists', async () => {
      prisma.suggestionDraft.findUnique.mockResolvedValue(null);

      const result = await service.getCommitteeDraft('p1');

      expect(result).toBeNull();
    });

    it('should return draft with empty warnings when all theses are eligible', async () => {
      const draft = makeDraft(['t1', 't2']);
      prisma.suggestionDraft.findUnique.mockResolvedValue(draft);
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'T1',
          status: 'ELIGIBLE_FOR_DEFENSE',
          studentName: 'S1',
          instructorId: 'i1',
          instructor: { id: 'i1', fullName: 'Inst' },
          reviewer: null,
        },
        {
          id: 't2',
          thesisTitle: 'T2',
          status: 'ELIGIBLE_FOR_DEFENSE',
          studentName: 'S2',
          instructorId: 'i1',
          instructor: { id: 'i1', fullName: 'Inst' },
          reviewer: null,
        },
      ]);
      prisma.user.findMany.mockResolvedValue([
        {
          id: 'u1',
          fullName: 'Chair',
          email: 'c@e.com',
          academicTitle: 'TS',
          instructorDomains: [],
        },
      ]);

      const result = await service.getCommitteeDraft('p1');

      expect(result!.warnings).toHaveLength(0);
      expect(result!.canApply).toBe(true);
    });

    it('should return warnings for stale (non-eligible) theses', async () => {
      const draft = makeDraft(['t1']);
      prisma.suggestionDraft.findUnique.mockResolvedValue(draft);
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'T1',
          status: 'DROPPED',
          studentName: 'S1',
          instructorId: 'i1',
          instructor: { id: 'i1', fullName: 'Inst' },
          reviewer: null,
        },
      ]);
      prisma.user.findMany.mockResolvedValue([
        {
          id: 'u1',
          fullName: 'Chair',
          email: 'c@e.com',
          academicTitle: 'TS',
          instructorDomains: [],
        },
      ]);

      const result = await service.getCommitteeDraft('p1');

      expect(result!.warnings).toHaveLength(1);
      expect(result!.warnings[0]).toContain('T1');
      expect(result!.canApply).toBe(false);
    });

    it('should return canApply=false when PHASE1_GRADING theses exist in draft', async () => {
      const draft = makeDraft(['t1', 't2']);
      prisma.suggestionDraft.findUnique.mockResolvedValue(draft);
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'T1',
          status: 'ELIGIBLE_FOR_DEFENSE',
          studentName: 'S1',
          instructorId: 'i1',
          instructor: { id: 'i1', fullName: 'Inst' },
          reviewer: null,
        },
        {
          id: 't2',
          thesisTitle: 'T2',
          status: 'PHASE1_GRADING',
          studentName: 'S2',
          instructorId: 'i1',
          instructor: { id: 'i1', fullName: 'Inst' },
          reviewer: null,
        },
      ]);
      prisma.user.findMany.mockResolvedValue([
        {
          id: 'u1',
          fullName: 'Chair',
          email: 'c@e.com',
          academicTitle: 'TS',
          instructorDomains: [],
        },
      ]);

      const result = await service.getCommitteeDraft('p1');

      expect(result!.warnings).toHaveLength(0);
      expect(result!.canApply).toBe(false);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // deleteCommitteeDraft()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('deleteCommitteeDraft', () => {
    it('should delete draft and return success', async () => {
      prisma.suggestionDraft.findUnique.mockResolvedValue({
        id: 'd1',
        periodId: 'p1',
      });
      prisma.suggestionDraft.delete.mockResolvedValue({});

      const result = await service.deleteCommitteeDraft('p1');

      expect(result.deleted).toBe(true);
      expect(prisma.suggestionDraft.delete).toHaveBeenCalledWith({
        where: { id: 'd1' },
      });
    });

    it('should throw NotFoundException when no draft exists', async () => {
      prisma.suggestionDraft.findUnique.mockResolvedValue(null);

      await expect(service.deleteCommitteeDraft('p1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
