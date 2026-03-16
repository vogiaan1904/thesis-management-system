import { Test, TestingModule } from '@nestjs/testing';
import { CreditCheckerService } from './credit-checker.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';

describe('CreditCheckerService', () => {
  let service: CreditCheckerService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreditCheckerService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<CreditCheckerService>(CreditCheckerService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('calculateMinimumCredits', () => {
    it('should calculate minimum credits using the formula and ceil', () => {
      const requirement = {
        totalRequiredCredits: 126,
        thesisCourseCredits: 10,
        minimumPercentage: 0.9,
      } as any;

      const result = service.calculateMinimumCredits(requirement);

      // Math.ceil((126 - 10) * 0.9) = Math.ceil(104.4) = 105
      expect(result).toBe(105);
    });

    it('should return exact value when result is already an integer', () => {
      const requirement = {
        totalRequiredCredits: 120,
        thesisCourseCredits: 10,
        minimumPercentage: 1.0,
      } as any;

      const result = service.calculateMinimumCredits(requirement);

      expect(result).toBe(110);
    });
  });

  describe('getRequirement', () => {
    it('should return exact match when found', async () => {
      const mockReq = {
        id: 'req-1',
        batchYear: 2022,
        major: 'ITCS',
        totalRequiredCredits: 126,
        thesisCourseCredits: 10,
        minimumPercentage: 0.9,
      };
      prisma.batchCreditRequirement.findUnique.mockResolvedValue(mockReq);

      const result = await service.getRequirement('ITCS', 'IU', 2022);

      expect(result).toEqual(mockReq);
      expect(prisma.batchCreditRequirement.findUnique).toHaveBeenCalledWith({
        where: { batchYear_major: { batchYear: 2022, major: 'ITCS' } },
      });
    });

    it('should return null when no requirement found', async () => {
      prisma.batchCreditRequirement.findUnique.mockResolvedValue(null);

      const result = await service.getRequirement('ITXX', 'IU', 2022);

      expect(result).toBeNull();
    });
  });

  describe('verifyStudentCredits', () => {
    const mockRequirement = {
      id: 'req-1',
      batchYear: 2022,
      major: 'ITCS',
      totalRequiredCredits: 126,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
    };

    it('should return success when credits meet minimum', async () => {
      prisma.batchCreditRequirement.findUnique.mockResolvedValue(
        mockRequirement,
      );

      const result = await service.verifyStudentCredits('ITCSIU22001', 110);

      expect(result.success).toBe(true);
      expect(result.minimumRequired).toBe(105);
      expect(result.actualCredits).toBe(110);
    });

    it('should return failure when credits are insufficient', async () => {
      prisma.batchCreditRequirement.findUnique.mockResolvedValue(
        mockRequirement,
      );

      const result = await service.verifyStudentCredits('ITCSIU22001', 90);

      expect(result.success).toBe(false);
      expect(result.reason).toContain('Insufficient credits');
    });

    it('should return failure when credits are null', async () => {
      const result = await service.verifyStudentCredits('ITCSIU22001', null);

      expect(result.success).toBe(false);
      expect(result.reason).toContain('not available');
    });

    it('should return failure when student ID cannot be parsed', async () => {
      const result = await service.verifyStudentCredits('INVALID', 100);

      expect(result.success).toBe(false);
      expect(result.reason).toBeDefined();
    });

    it('should return failure when no credit requirement configured', async () => {
      prisma.batchCreditRequirement.findUnique.mockResolvedValue(null);

      const result = await service.verifyStudentCredits('ITCSIU22001', 110);

      expect(result.success).toBe(false);
      expect(result.reason).toContain('No credit requirement configured');
    });
  });
});
