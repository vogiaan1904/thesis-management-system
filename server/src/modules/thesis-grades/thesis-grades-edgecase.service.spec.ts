import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ThesisGradesService } from './thesis-grades.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { EventEmitter2 } from '@nestjs/event-emitter';

describe('ThesisGradesService — Grade Correction Edge Cases', () => {
  let service: ThesisGradesService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  let eventEmitter: { emit: jest.Mock };

  const validCriteria = [
    { criterionIndex: 1, score: 14 },
    { criterionIndex: 2, score: 9 },
    { criterionIndex: 3, score: 18 },
    { criterionIndex: 4, score: 18 },
    { criterionIndex: 5, score: 8 },
    { criterionIndex: 6, score: 8 },
    { criterionIndex: 7, score: 15 },
  ];

  const makeLowCriteria = (factor: number) =>
    validCriteria.map((c) => ({ ...c, score: Math.round(c.score * factor) }));

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

    (prisma as any).$transaction = jest.fn((cb: (tx: any) => Promise<any>) =>
      cb(prisma),
    );
    (prisma as any).gradeCriteria = {
      upsert: jest.fn().mockResolvedValue({}),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ThesisGradesService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<ThesisGradesService>(ThesisGradesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('submitSupervisorGrade — correction', () => {
    it('should allow re-grading when thesis is ELIGIBLE_FOR_DEFENSE', async () => {
      const thesis = {
        id: 't1',
        instructorId: 'sup1',
        status: 'ELIGIBLE_FOR_DEFENSE',
        thesisTitle: 'Test',
        studentId: 's1',
      };
      const lowCriteria = makeLowCriteria(0.3);
      const lowTotal = lowCriteria.reduce((s, c) => s + c.score, 0);

      prisma.thesis.findUnique.mockResolvedValue(thesis);
      prisma.thesisGrade.upsert.mockResolvedValue({
        id: 'g1',
        score: lowTotal,
      });
      prisma.thesisGrade.findMany.mockResolvedValue([
        { gradeType: 'SUPERVISOR', score: lowTotal },
        { gradeType: 'REVIEWER', score: 60 },
      ]);
      prisma.thesis.update.mockResolvedValue({
        ...thesis,
        status: 'NOT_ELIGIBLE',
      });

      await service.submitSupervisorGrade(
        { thesisId: 't1', criteria: lowCriteria },
        'sup1',
      );

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 't1' },
          data: expect.objectContaining({ status: 'NOT_ELIGIBLE' }),
        }),
      );
      expect(prisma.thesisGrade.upsert).toHaveBeenCalled();
    });

    it('should allow re-grading when thesis is NOT_ELIGIBLE', async () => {
      const thesis = {
        id: 't1',
        instructorId: 'sup1',
        status: 'NOT_ELIGIBLE',
        thesisTitle: 'Test',
        studentId: 's1',
      };
      prisma.thesis.findUnique.mockResolvedValue(thesis);
      prisma.thesisGrade.upsert.mockResolvedValue({ id: 'g1', score: 90 });
      prisma.thesisGrade.findMany.mockResolvedValue([
        { gradeType: 'SUPERVISOR', score: 90 },
        { gradeType: 'REVIEWER', score: 60 },
      ]);
      prisma.thesis.update.mockResolvedValue({
        ...thesis,
        status: 'ELIGIBLE_FOR_DEFENSE',
      });

      await service.submitSupervisorGrade(
        { thesisId: 't1', criteria: validCriteria },
        'sup1',
      );

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 't1' },
          data: expect.objectContaining({ status: 'ELIGIBLE_FOR_DEFENSE' }),
        }),
      );
    });

    it('should reject grading when thesis is DEFENSE_SCHEDULED', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        instructorId: 'sup1',
        status: 'DEFENSE_SCHEDULED',
      });

      await expect(
        service.submitSupervisorGrade(
          { thesisId: 't1', criteria: validCriteria },
          'sup1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('submitCouncilGrade — correction', () => {
    const councilCriteria = [
      { criterionIndex: 1, score: 10 },
      { criterionIndex: 2, score: 8 },
      { criterionIndex: 3, score: 15 },
      { criterionIndex: 4, score: 15 },
      { criterionIndex: 5, score: 8 },
      { criterionIndex: 6, score: 8 },
      { criterionIndex: 7, score: 11 },
    ];

    const setupCouncilGrade = (thesisStatus: string) => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        status: thesisStatus,
        thesisTitle: 'Test',
        studentId: 's1',
        instructorId: 'sup1',
        defenseCouncilThesis: { councilId: 'c1' },
      });
      prisma.councilMember.findFirst.mockResolvedValue({
        id: 'm1',
        userId: 'grader1',
        councilId: 'c1',
      });
      prisma.thesisGrade.upsert.mockResolvedValue({ id: 'g1', score: 75 });
    };

    it('should allow re-grading when thesis is COMPLETED', async () => {
      setupCouncilGrade('COMPLETED');
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        status: 'COMPLETED',
        thesisTitle: 'Test',
        studentId: 's1',
        instructorId: 'sup1',
        defenseCouncilThesis: {
          councilId: 'c1',
          council: { members: [{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }] },
        },
      });
      prisma.thesisGrade.findMany
        .mockResolvedValueOnce([
          { gradeType: 'COUNCIL' },
          { gradeType: 'COUNCIL' },
          { gradeType: 'COUNCIL' },
        ])
        .mockResolvedValueOnce([
          { score: 60 },
          { score: 70 },
          { score: 75 },
          { score: 80 },
          { score: 65 },
        ]);
      prisma.thesis.update.mockResolvedValue({ id: 't1', status: 'COMPLETED' });

      await service.submitCouncilGrade(
        { thesisId: 't1', criteria: councilCriteria },
        'grader1',
      );

      // (60 + 70 + 75 + 80 + 65) / 5
      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 't1' },
          data: expect.objectContaining({
            status: 'COMPLETED',
            finalGrade: 70,
          }),
        }),
      );
    });

    it('should allow re-grading when thesis is FAILED', async () => {
      setupCouncilGrade('FAILED');
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        status: 'FAILED',
        thesisTitle: 'Test',
        studentId: 's1',
        instructorId: 'sup1',
        defenseCouncilThesis: {
          councilId: 'c1',
          council: { members: [{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }] },
        },
      });
      prisma.thesisGrade.findMany
        .mockResolvedValueOnce([
          { gradeType: 'COUNCIL' },
          { gradeType: 'COUNCIL' },
          { gradeType: 'COUNCIL' },
        ])
        .mockResolvedValueOnce([
          { score: 60 },
          { score: 70 },
          { score: 75 },
          { score: 80 },
          { score: 65 },
        ]);
      prisma.thesis.update.mockResolvedValue({ id: 't1', status: 'COMPLETED' });

      await service.submitCouncilGrade(
        { thesisId: 't1', criteria: councilCriteria },
        'grader1',
      );

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 't1' },
          data: expect.objectContaining({
            status: 'COMPLETED',
            finalGrade: 70,
          }),
        }),
      );
    });

    it('should reject when thesis is PHASE1_GRADING', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 't1',
        status: 'PHASE1_GRADING',
        defenseCouncilThesis: null,
      });

      await expect(
        service.submitCouncilGrade(
          { thesisId: 't1', criteria: [{ criterionIndex: 1, score: 10 }] },
          'grader1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('checkPhase1Completion — status reversal', () => {
    it('should flip ELIGIBLE_FOR_DEFENSE to NOT_ELIGIBLE on corrected grade', async () => {
      const lowCriteria = makeLowCriteria(0.2);
      const lowTotal = lowCriteria.reduce((s, c) => s + c.score, 0);
      const thesis = {
        id: 't1',
        instructorId: 'sup1',
        status: 'ELIGIBLE_FOR_DEFENSE',
        thesisTitle: 'Test',
        studentId: 's1',
      };
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce(thesis);
      prisma.thesisGrade.upsert.mockResolvedValue({
        id: 'g1',
        score: lowTotal,
      });
      prisma.thesisGrade.findMany.mockResolvedValue([
        { gradeType: 'SUPERVISOR', score: lowTotal },
        { gradeType: 'REVIEWER', score: 30 },
      ]);
      prisma.thesis.update.mockResolvedValue({
        ...thesis,
        status: 'NOT_ELIGIBLE',
      });

      await service.submitSupervisorGrade(
        { thesisId: 't1', criteria: lowCriteria },
        'sup1',
      );

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'NOT_ELIGIBLE' },
        }),
      );
    });

    it('should flip NOT_ELIGIBLE to ELIGIBLE_FOR_DEFENSE on corrected grade', async () => {
      const thesis = {
        id: 't1',
        instructorId: 'sup1',
        status: 'NOT_ELIGIBLE',
        thesisTitle: 'Test',
        studentId: 's1',
      };
      prisma.thesis.findUnique
        .mockResolvedValueOnce(thesis)
        .mockResolvedValueOnce(thesis);
      prisma.thesisGrade.upsert.mockResolvedValue({ id: 'g1', score: 90 });
      prisma.thesisGrade.findMany.mockResolvedValue([
        { gradeType: 'SUPERVISOR', score: 90 },
        { gradeType: 'REVIEWER', score: 60 },
      ]);
      prisma.thesis.update.mockResolvedValue({
        ...thesis,
        status: 'ELIGIBLE_FOR_DEFENSE',
      });

      await service.submitSupervisorGrade(
        { thesisId: 't1', criteria: validCriteria },
        'sup1',
      );

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'ELIGIBLE_FOR_DEFENSE' },
        }),
      );
    });
  });
});
