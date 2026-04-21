import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PeriodsService } from './periods.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('PeriodsService', () => {
  let service: PeriodsService;
  let prisma: ReturnType<typeof createMockPrismaService>;

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PeriodsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
      ],
    }).compile();

    service = module.get<PeriodsService>(PeriodsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('archive', () => {
    const mockPeriod = {
      id: 'p1',
      status: 'EXECUTION',
      _count: { preThesisTopics: 0, verificationBatches: 0 },
    };

    it('should archive period when all theses are COMPLETED', async () => {
      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesis.count.mockResolvedValue(0); // no non-terminal theses
      prisma.period.update.mockResolvedValue({
        ...mockPeriod,
        status: 'ARCHIVED',
      });

      await service.archive('p1');

      expect(prisma.thesis.count).toHaveBeenCalledWith({
        where: {
          periodId: 'p1',
          status: { notIn: ['COMPLETED', 'FAILED', 'DROPPED', 'NOT_ELIGIBLE'] },
        },
      });
    });

    it('should archive period when theses are FAILED/DROPPED/NOT_ELIGIBLE', async () => {
      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesis.count.mockResolvedValue(0); // all terminal
      prisma.period.update.mockResolvedValue({
        ...mockPeriod,
        status: 'ARCHIVED',
      });

      await service.archive('p1');

      expect(prisma.period.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'p1' },
          data: { status: 'ARCHIVED' },
        }),
      );
    });

    it('should throw if non-terminal theses exist', async () => {
      prisma.period.findUnique.mockResolvedValue(mockPeriod);
      prisma.thesis.count.mockResolvedValue(3);

      await expect(service.archive('p1')).rejects.toThrow(BadRequestException);
      await expect(service.archive('p1')).rejects.toThrow(
        /not in a terminal state/,
      );
    });

    it('should throw if period is not in EXECUTION', async () => {
      prisma.period.findUnique.mockResolvedValue({
        ...mockPeriod,
        status: 'REVIEW',
      });

      await expect(service.archive('p1')).rejects.toThrow(BadRequestException);
    });
  });
});
