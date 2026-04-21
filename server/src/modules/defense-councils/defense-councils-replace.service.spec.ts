import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DefenseCouncilsService } from './defense-councils.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('DefenseCouncilsService', () => {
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

  describe('replaceMember', () => {
    const mockCouncil = {
      id: 'c1',
      members: [
        { id: 'm1', userId: 'old-user', position: 1, role: 'CHAIR' },
        { id: 'm2', userId: 'user2', position: 2, role: 'MEMBER' },
      ],
      theses: [{ thesisId: 't1' }, { thesisId: 't2' }],
    };

    it('should throw NotFoundException if council does not exist', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(null);

      await expect(
        service.replaceMember('c1', 'm1', 'new-user'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if member not found in council', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(mockCouncil);

      await expect(
        service.replaceMember('c1', 'nonexistent', 'new-user'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if new user is same as old', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(mockCouncil);

      await expect(
        service.replaceMember('c1', 'm1', 'old-user'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if new user is not an instructor', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(mockCouncil);
      prisma.user.findUnique.mockResolvedValue({
        id: 'new-user',
        role: 'STUDENT',
      });

      await expect(
        service.replaceMember('c1', 'm1', 'new-user'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if new user already in council', async () => {
      prisma.defenseCouncil.findUnique.mockResolvedValue(mockCouncil);
      prisma.user.findUnique.mockResolvedValue({
        id: 'user2',
        role: 'INSTRUCTOR',
      });

      await expect(service.replaceMember('c1', 'm1', 'user2')).rejects.toThrow(
        ConflictException,
      );
    });

    it('should replace member, delete old grades, and revert terminal theses', async () => {
      prisma.defenseCouncil.findUnique
        .mockResolvedValueOnce(mockCouncil) // in replaceMember
        .mockResolvedValueOnce(mockCouncil); // in findOne (returned)

      prisma.user.findUnique.mockResolvedValue({
        id: 'new-user',
        role: 'INSTRUCTOR',
      });

      // Mock transaction — grades exist
      prisma.thesisGrade.findMany.mockResolvedValue([
        { id: 'g1', graderId: 'old-user' },
        { id: 'g2', graderId: 'old-user' },
      ]);
      prisma.councilGradeCriteria.deleteMany.mockResolvedValue({ count: 14 });
      prisma.thesisGrade.deleteMany.mockResolvedValue({ count: 2 });
      prisma.thesis.updateMany.mockResolvedValue({ count: 1 });
      prisma.councilMember.update.mockResolvedValue({
        id: 'm1',
        userId: 'new-user',
      });

      await service.replaceMember('c1', 'm1', 'new-user');

      // Should delete old grades criteria
      expect(prisma.councilGradeCriteria.deleteMany).toHaveBeenCalledWith({
        where: { thesisGradeId: { in: ['g1', 'g2'] } },
      });

      // Should delete old grades
      expect(prisma.thesisGrade.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['g1', 'g2'] } },
      });

      // Should revert COMPLETED/FAILED to DEFENSE_SCHEDULED
      expect(prisma.thesis.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: { in: ['t1', 't2'] },
            status: { in: ['COMPLETED', 'FAILED'] },
          },
          data: expect.objectContaining({
            status: 'DEFENSE_SCHEDULED',
            finalGrade: null,
            completedAt: null,
          }),
        }),
      );

      // Should update the member
      expect(prisma.councilMember.update).toHaveBeenCalledWith({
        where: { id: 'm1' },
        data: { userId: 'new-user' },
      });
    });
  });
});
