import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ThesisService } from './thesis.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('ThesisService — Edge Case Fixes', () => {
  let service: ThesisService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ThesisService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
        {
          provide: StorageService,
          useValue: {
            uploadFile: jest.fn().mockResolvedValue('object-key'),
            deleteFile: jest.fn().mockResolvedValue(undefined),
            BUCKETS: { REPORTS: 'thesis-reports' },
          },
        },
      ],
    }).compile();

    service = module.get<ThesisService>(ThesisService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('markDropped — extended states', () => {
    const basePeriod = { id: 'p1', status: 'EXECUTION' };

    it('should allow drop from IN_PROGRESS', async () => {
      const thesis = {
        id: 't1',
        instructorId: 'sup1',
        status: 'IN_PROGRESS',
        thesisTitle: 'Test',
        studentId: 's1',
        period: basePeriod,
      };
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce({ ...thesis, status: 'DROPPED' });
      prisma.thesis.update.mockResolvedValue({ ...thesis, status: 'DROPPED' });

      const result = await service.markDropped('t1', 'sup1');
      expect(result).toBeDefined();
    });

    it('should allow drop from SUBMITTED', async () => {
      const thesis = {
        id: 't1',
        instructorId: 'sup1',
        status: 'SUBMITTED',
        thesisTitle: 'Test',
        studentId: 's1',
        period: basePeriod,
      };
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce({ ...thesis, status: 'DROPPED' });
      prisma.thesis.update.mockResolvedValue({ ...thesis, status: 'DROPPED' });

      const result = await service.markDropped('t1', 'sup1');
      expect(result).toBeDefined();
    });

    it('should allow drop from PHASE1_GRADING and clean up grades', async () => {
      const thesis = {
        id: 't1',
        instructorId: 'sup1',
        status: 'PHASE1_GRADING',
        thesisTitle: 'Test',
        studentId: 's1',
        period: basePeriod,
      };
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce({ ...thesis, status: 'DROPPED' });
      prisma.thesisGrade.deleteMany.mockResolvedValue({ count: 2 });
      prisma.thesisReviewer.deleteMany.mockResolvedValue({ count: 1 });
      prisma.thesis.update.mockResolvedValue({ ...thesis, status: 'DROPPED' });

      const result = await service.markDropped('t1', 'sup1');

      expect(result).toBeDefined();
      expect(prisma.thesisGrade.deleteMany).toHaveBeenCalledWith({
        where: { thesisId: 't1' },
      });
      expect(prisma.thesisReviewer.deleteMany).toHaveBeenCalledWith({
        where: { thesisId: 't1' },
      });
    });

    it('should reject drop from ELIGIBLE_FOR_DEFENSE', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        instructorId: 'sup1',
        status: 'ELIGIBLE_FOR_DEFENSE',
        period: basePeriod,
      });

      await expect(service.markDropped('t1', 'sup1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject drop from DEFENSE_SCHEDULED', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        instructorId: 'sup1',
        status: 'DEFENSE_SCHEDULED',
        period: basePeriod,
      });

      await expect(service.markDropped('t1', 'sup1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject if not the supervisor', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        instructorId: 'sup1',
        status: 'IN_PROGRESS',
        period: basePeriod,
      });

      await expect(service.markDropped('t1', 'other')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('revokeEnrollment — grading guard', () => {
    const basePeriod = { id: 'p1', status: 'EXECUTION' };

    it('should allow revoke for IN_PROGRESS thesis without force', async () => {
      const thesis = {
        id: 't1',
        status: 'IN_PROGRESS',
        studentId: 's1',
        instructorId: 'sup1',
        thesisTitle: 'Test',
        period: basePeriod,
      };
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce({
          ...thesis,
          enrollmentStatus: 'ADMIN_REVOKED',
        });
      prisma.thesis.update.mockResolvedValue({
        ...thesis,
        enrollmentStatus: 'ADMIN_REVOKED',
      });

      const result = await service.revokeEnrollment('t1', 'admin1', 'reason');
      expect(result).toBeDefined();
    });

    it('should block revoke for PHASE1_GRADING thesis without force', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        status: 'PHASE1_GRADING',
        studentId: 's1',
        instructorId: 'sup1',
        thesisTitle: 'Test',
        period: basePeriod,
      });

      await expect(
        service.revokeEnrollment('t1', 'admin1', 'reason'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should block revoke for COMPLETED thesis without force', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        status: 'COMPLETED',
        studentId: 's1',
        instructorId: 'sup1',
        thesisTitle: 'Test',
        period: basePeriod,
      });

      await expect(
        service.revokeEnrollment('t1', 'admin1', 'reason'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow revoke for PHASE1_GRADING thesis with force=true', async () => {
      const thesis = {
        id: 't1',
        status: 'PHASE1_GRADING',
        studentId: 's1',
        instructorId: 'sup1',
        thesisTitle: 'Test',
        period: basePeriod,
      };
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce({
          ...thesis,
          status: 'DROPPED',
          enrollmentStatus: 'ADMIN_REVOKED',
        });
      prisma.thesisGrade.findMany.mockResolvedValue([{ id: 'g1' }]);
      prisma.gradeCriteria.deleteMany.mockResolvedValue({ count: 0 });
      prisma.thesisGrade.deleteMany.mockResolvedValue({ count: 1 });
      prisma.defenseCouncilThesis.deleteMany.mockResolvedValue({ count: 0 });
      prisma.thesisReviewer.deleteMany.mockResolvedValue({ count: 1 });
      prisma.thesis.update.mockResolvedValue({
        ...thesis,
        status: 'DROPPED',
        enrollmentStatus: 'ADMIN_REVOKED',
      });

      const result = await service.revokeEnrollment(
        't1',
        'admin1',
        'reason',
        true,
      );
      expect(result).toBeDefined();
      expect(prisma.thesisGrade.deleteMany).toHaveBeenCalled();
      expect(prisma.thesisReviewer.deleteMany).toHaveBeenCalled();
    });

    it('should emit ENROLLMENT_REVOKED notification', async () => {
      const thesis = {
        id: 't1',
        status: 'IN_PROGRESS',
        studentId: 's1',
        instructorId: 'sup1',
        thesisTitle: 'Test',
        period: basePeriod,
      };
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce({
          ...thesis,
          enrollmentStatus: 'ADMIN_REVOKED',
        });
      prisma.thesis.update.mockResolvedValue({
        ...thesis,
        enrollmentStatus: 'ADMIN_REVOKED',
      });

      await service.revokeEnrollment('t1', 'admin1', 'reason');

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          studentId: 's1',
          instructorId: 'sup1',
        }),
      );
    });
  });
});
