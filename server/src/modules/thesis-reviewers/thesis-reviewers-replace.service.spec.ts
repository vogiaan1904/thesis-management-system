import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ThesisReviewersService } from './thesis-reviewers.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('ThesisReviewersService', () => {
  let service: ThesisReviewersService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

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

  describe('replaceReviewer', () => {
    const mockAssignment = { thesisId: 't1', reviewerId: 'old-rev' };
    const mockThesis = {
      id: 't1',
      instructorId: 'sup1',
      status: 'PHASE1_GRADING',
      thesisTitle: 'Test Thesis',
      studentId: 's1',
    };

    it('should throw NotFoundException if no reviewer assigned', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(null);

      await expect(service.replaceReviewer('t1', 'new-rev')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException if thesis not found', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(mockAssignment);
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(service.replaceReviewer('t1', 'new-rev')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw if thesis is beyond Phase 1 (DEFENSE_SCHEDULED)', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(mockAssignment);
      prisma.thesis.findUnique.mockResolvedValue({
        ...mockThesis,
        status: 'DEFENSE_SCHEDULED',
      });

      await expect(service.replaceReviewer('t1', 'new-rev')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw if new reviewer is the supervisor', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(mockAssignment);
      prisma.thesis.findUnique.mockResolvedValue(mockThesis);
      prisma.user.findUnique.mockResolvedValue({
        id: 'sup1',
        role: 'INSTRUCTOR',
      });

      await expect(service.replaceReviewer('t1', 'sup1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw if new reviewer is same as current', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(mockAssignment);
      prisma.thesis.findUnique.mockResolvedValue(mockThesis);
      prisma.user.findUnique.mockResolvedValue({
        id: 'old-rev',
        role: 'INSTRUCTOR',
      });

      await expect(service.replaceReviewer('t1', 'old-rev')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should replace reviewer and keep PHASE1_GRADING status', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(mockAssignment);
      prisma.thesis.findUnique.mockResolvedValue(mockThesis);
      prisma.user.findUnique.mockResolvedValue({
        id: 'new-rev',
        role: 'INSTRUCTOR',
        fullName: 'New Reviewer',
      });
      prisma.thesisGrade.deleteMany.mockResolvedValue({ count: 1 });
      prisma.thesisReviewer.update.mockResolvedValue({
        thesisId: 't1',
        reviewerId: 'new-rev',
      });

      const result = await service.replaceReviewer('t1', 'new-rev');

      expect(result).toEqual({ message: 'Reviewer replaced successfully' });
      expect(prisma.thesisGrade.deleteMany).toHaveBeenCalledWith({
        where: { thesisId: 't1', gradeType: 'REVIEWER' },
      });
      expect(prisma.thesisReviewer.update).toHaveBeenCalledWith({
        where: { thesisId: 't1' },
        data: { reviewerId: 'new-rev' },
      });
      // Should NOT update thesis status since it was already PHASE1_GRADING
      expect(prisma.thesis.update).not.toHaveBeenCalled();
    });

    it('should revert ELIGIBLE_FOR_DEFENSE to PHASE1_GRADING', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(mockAssignment);
      prisma.thesis.findUnique.mockResolvedValue({
        ...mockThesis,
        status: 'ELIGIBLE_FOR_DEFENSE',
      });
      prisma.user.findUnique.mockResolvedValue({
        id: 'new-rev',
        role: 'INSTRUCTOR',
        fullName: 'New Reviewer',
      });
      prisma.thesisGrade.deleteMany.mockResolvedValue({ count: 1 });
      prisma.thesisReviewer.update.mockResolvedValue({
        thesisId: 't1',
        reviewerId: 'new-rev',
      });
      prisma.thesis.update.mockResolvedValue({
        ...mockThesis,
        status: 'PHASE1_GRADING',
      });

      await service.replaceReviewer('t1', 'new-rev');

      expect(prisma.thesis.update).toHaveBeenCalledWith({
        where: { id: 't1' },
        data: { status: 'PHASE1_GRADING' },
      });
    });

    it('should revert NOT_ELIGIBLE to PHASE1_GRADING', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(mockAssignment);
      prisma.thesis.findUnique.mockResolvedValue({
        ...mockThesis,
        status: 'NOT_ELIGIBLE',
      });
      prisma.user.findUnique.mockResolvedValue({
        id: 'new-rev',
        role: 'INSTRUCTOR',
        fullName: 'New Reviewer',
      });
      prisma.thesisGrade.deleteMany.mockResolvedValue({ count: 1 });
      prisma.thesisReviewer.update.mockResolvedValue({
        thesisId: 't1',
        reviewerId: 'new-rev',
      });
      prisma.thesis.update.mockResolvedValue({
        ...mockThesis,
        status: 'PHASE1_GRADING',
      });

      await service.replaceReviewer('t1', 'new-rev');

      expect(prisma.thesis.update).toHaveBeenCalledWith({
        where: { id: 't1' },
        data: { status: 'PHASE1_GRADING' },
      });
    });

    it('should emit REVIEWER_ASSIGNED notification', async () => {
      prisma.thesisReviewer.findUnique.mockResolvedValue(mockAssignment);
      prisma.thesis.findUnique.mockResolvedValue(mockThesis);
      prisma.user.findUnique.mockResolvedValue({
        id: 'new-rev',
        role: 'INSTRUCTOR',
        fullName: 'New Reviewer',
      });
      prisma.thesisGrade.deleteMany.mockResolvedValue({ count: 0 });
      prisma.thesisReviewer.update.mockResolvedValue({
        thesisId: 't1',
        reviewerId: 'new-rev',
      });

      await service.replaceReviewer('t1', 'new-rev');

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          thesisId: 't1',
          reviewerId: 'new-rev',
          reviewerName: 'New Reviewer',
        }),
      );
    });
  });
});
