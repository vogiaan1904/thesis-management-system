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
        { userId: 'u1', role: 'CHAIR' as const, position: 1 },
        { userId: 'u2', role: 'MEMBER' as const, position: 2 },
        { userId: 'u3', role: 'SECRETARY' as const, position: 3 },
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
          { userId: 'u1', role: 'MEMBER' as const, position: 1 },
          { userId: 'u2', role: 'MEMBER' as const, position: 2 },
          { userId: 'u3', role: 'SECRETARY' as const, position: 3 },
        ],
      };

      await expect(service.create(noChair)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when no SECRETARY', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });

      const noSecretary = {
        ...validDto,
        members: [
          { userId: 'u1', role: 'CHAIR' as const, position: 1 },
          { userId: 'u2', role: 'MEMBER' as const, position: 2 },
          { userId: 'u3', role: 'MEMBER' as const, position: 3 },
        ],
      };

      await expect(service.create(noSecretary)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for duplicate positions', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });

      const dupPositions = {
        ...validDto,
        members: [
          { userId: 'u1', role: 'CHAIR' as const, position: 1 },
          { userId: 'u2', role: 'MEMBER' as const, position: 1 },
          { userId: 'u3', role: 'SECRETARY' as const, position: 3 },
        ],
      };

      await expect(service.create(dupPositions)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for duplicate users', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });

      const dupUsers = {
        ...validDto,
        members: [
          { userId: 'u1', role: 'CHAIR' as const, position: 1 },
          { userId: 'u1', role: 'MEMBER' as const, position: 2 },
          { userId: 'u3', role: 'SECRETARY' as const, position: 3 },
        ],
      };

      await expect(service.create(dupUsers)).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when member is not an instructor', async () => {
      prisma.period.findUnique.mockResolvedValue({ id: 'p1' });
      // Only 2 found (one is a student) — count mismatch
      prisma.user.findMany.mockResolvedValue([
        { id: 'u1', role: 'INSTRUCTOR', isActive: true },
        { id: 'u3', role: 'INSTRUCTOR', isActive: true },
      ]);

      await expect(service.create(validDto)).rejects.toThrow(BadRequestException);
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
        { id: 't1', thesisTitle: 'T1', status: 'ELIGIBLE_FOR_DEFENSE', student1Id: 's1', student2Id: null, instructorId: 'i1', defenseCouncilThesis: null },
        { id: 't2', thesisTitle: 'T2', status: 'ELIGIBLE_FOR_DEFENSE', student1Id: 's2', student2Id: null, instructorId: 'i2', defenseCouncilThesis: null },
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

      await expect(service.assignTheses(councilId, dto)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when a thesis not found', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({ id: councilId, members: [] });
      prisma.thesis.findMany.mockResolvedValue([{ id: 't1' }]); // Only 1 of 2 found

      await expect(service.assignTheses(councilId, dto)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when thesis is not ELIGIBLE_FOR_DEFENSE', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({ id: councilId, members: [] });
      prisma.thesis.findMany.mockResolvedValue([
        { id: 't1', thesisTitle: 'T1', status: 'ELIGIBLE_FOR_DEFENSE', defenseCouncilThesis: null },
        { id: 't2', thesisTitle: 'T2', status: 'IN_PROGRESS', defenseCouncilThesis: null },
      ]);

      await expect(service.assignTheses(councilId, dto)).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException when thesis already in a council', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({ id: councilId, members: [] });
      prisma.thesis.findMany.mockResolvedValue([
        { id: 't1', thesisTitle: 'T1', status: 'ELIGIBLE_FOR_DEFENSE', defenseCouncilThesis: null },
        { id: 't2', thesisTitle: 'T2', status: 'ELIGIBLE_FOR_DEFENSE', defenseCouncilThesis: { councilId: 'other' } },
      ]);

      await expect(service.assignTheses(councilId, dto)).rejects.toThrow(ConflictException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // removeThesis()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('removeThesis', () => {
    it('should remove thesis from council and revert status', async () => {
      prisma.defenseCouncilThesis.findFirst.mockResolvedValue({ id: 'dct-1', councilId: 'c1', thesisId: 't1' });
      prisma.thesisGrade.findFirst.mockResolvedValue(null);

      const result = await service.removeThesis('c1', 't1');

      expect(result.message).toContain('removed');
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('should throw NotFoundException when thesis not in council', async () => {
      prisma.defenseCouncilThesis.findFirst.mockResolvedValue(null);

      await expect(service.removeThesis('c1', 't1')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when UV grades exist', async () => {
      prisma.defenseCouncilThesis.findFirst.mockResolvedValue({ id: 'dct-1' });
      prisma.thesisGrade.findFirst.mockResolvedValue({ id: 'g1', gradeType: 'UV' });

      await expect(service.removeThesis('c1', 't1')).rejects.toThrow(BadRequestException);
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

      await expect(service.findOne('invalid')).rejects.toThrow(NotFoundException);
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

      await expect(service.remove('invalid')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when UV grades exist', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({
        id: 'c1',
        theses: [{ thesisId: 't1' }],
      });
      prisma.thesisGrade.findFirst.mockResolvedValue({ id: 'g1', gradeType: 'UV' });

      await expect(service.remove('c1')).rejects.toThrow(BadRequestException);
    });

    it('should delete council with no theses without reverting', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue({ id: 'c1', theses: [] });
      prisma.defenseCouncil.delete.mockResolvedValue({});

      const result = await service.remove('c1');

      expect(result.message).toContain('deleted');
      expect(prisma.thesis.updateMany).not.toHaveBeenCalled();
    });
  });
});
