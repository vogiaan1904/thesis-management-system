import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ThesisGradesService } from './thesis-grades.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

describe('ThesisGradesService', () => {
  let service: ThesisGradesService;
  let prisma: MockPrismaService;
  let eventEmitter: { emit: jest.Mock };

  const makeThesis = (overrides = {}) => ({
    id: 'thesis-1',
    thesisTitle: 'Test Thesis',
    instructorId: 'sup-1',
    studentId: 'stu-1',
    status: 'PHASE1_GRADING',
    finalGrade: null,
    reviewer: null,
    defenseCouncilThesis: null,
    ...overrides,
  });

  const makeGrade = (overrides = {}) => ({
    id: 'grade-1',
    thesisId: 'thesis-1',
    graderId: 'grader-1',
    gradeType: 'SUPERVISOR',
    score: 75,
    comment: null,
    ...overrides,
  });

  const validCriteria = [
    { criterionIndex: 1, score: 14 },
    { criterionIndex: 2, score: 9 },
    { criterionIndex: 3, score: 18 },
    { criterionIndex: 4, score: 18 },
    { criterionIndex: 5, score: 8 },
    { criterionIndex: 6, score: 8 },
    { criterionIndex: 7, score: 15 },
  ];
  const criteriaTotal = 90; // sum of above

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

    // Setup $transaction to pass through to the callback
    (prisma as any).$transaction = jest.fn((cb: (tx: any) => Promise<any>) =>
      cb(prisma),
    );
    // Setup gradeCriteria mock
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

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // submitSupervisorGrade() — criteria-based
  // ═══════════════════════════════════════════════════════════════════════════

  describe('submitSupervisorGrade', () => {
    const dto = {
      thesisId: 'thesis-1',
      criteria: validCriteria,
      comment: 'Good work',
    };

    it('should upsert supervisor grade with criteria and emit event', async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis());
      prisma.thesisGrade.upsert.mockResolvedValue(
        makeGrade({ score: criteriaTotal }),
      );
      // checkPhase1Completion — only supervisor exists, reviewer missing
      prisma.thesisGrade.findMany.mockResolvedValue([
        makeGrade({ gradeType: 'SUPERVISOR', score: criteriaTotal }),
      ]);

      const result = await service.submitSupervisorGrade(dto, 'sup-1');

      expect(result.score).toBe(criteriaTotal);
      expect(prisma.thesisGrade.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            thesisId_gradeType_graderId: {
              thesisId: 'thesis-1',
              gradeType: 'SUPERVISOR',
              graderId: 'sup-1',
            },
          },
          create: expect.objectContaining({ score: criteriaTotal }),
        }),
      );
      expect((prisma as any).gradeCriteria.upsert).toHaveBeenCalledTimes(7);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.PHASE1_GRADE_SUBMITTED,
        expect.objectContaining({
          gradeType: 'SUPERVISOR',
          score: criteriaTotal,
        }),
      );
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(service.submitSupervisorGrade(dto, 'sup-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException when grader is not the supervisor', async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis());

      await expect(
        service.submitSupervisorGrade(dto, 'wrong-person'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when thesis is not PHASE1_GRADING', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({ status: 'IN_PROGRESS' }),
      );

      await expect(service.submitSupervisorGrade(dto, 'sup-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should auto-transition to ELIGIBLE_FOR_DEFENSE when both grades in and avg >= 50', async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis());
      prisma.thesisGrade.upsert.mockResolvedValue(
        makeGrade({ score: criteriaTotal }),
      );
      prisma.thesisGrade.findMany.mockResolvedValue([
        makeGrade({ gradeType: 'SUPERVISOR', score: criteriaTotal }),
        makeGrade({ gradeType: 'REVIEWER', score: 65 }),
      ]);
      prisma.thesis.update.mockResolvedValue(
        makeThesis({ status: 'ELIGIBLE_FOR_DEFENSE' }),
      );

      await service.submitSupervisorGrade(dto, 'sup-1');

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'ELIGIBLE_FOR_DEFENSE' },
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.DEFENSE_ELIGIBILITY,
        expect.objectContaining({ eligible: true }),
      );
    });

    it('should auto-transition to NOT_ELIGIBLE when phase1 avg < 50', async () => {
      const lowCriteria = validCriteria.map((c) => ({
        ...c,
        score: Math.floor(c.score * 0.3),
      }));
      const lowTotal = lowCriteria.reduce((s, c) => s + c.score, 0);
      const lowDto = { thesisId: 'thesis-1', criteria: lowCriteria };

      prisma.thesis.findUnique.mockResolvedValue(makeThesis());
      prisma.thesisGrade.upsert.mockResolvedValue(
        makeGrade({ score: lowTotal }),
      );
      prisma.thesisGrade.findMany.mockResolvedValue([
        makeGrade({ gradeType: 'SUPERVISOR', score: lowTotal }),
        makeGrade({ gradeType: 'REVIEWER', score: 40 }),
      ]);
      prisma.thesis.update.mockResolvedValue(
        makeThesis({ status: 'NOT_ELIGIBLE' }),
      );

      await service.submitSupervisorGrade(lowDto, 'sup-1');

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'NOT_ELIGIBLE' },
        }),
      );
    });

    it('should throw BadRequestException when a criterion score exceeds max', async () => {
      prisma.thesis.findUnique.mockResolvedValue(makeThesis());

      const badDto = {
        thesisId: 'thesis-1',
        criteria: validCriteria.map(
          (c) => (c.criterionIndex === 1 ? { ...c, score: 20 } : c), // max for criterion 1 is 15
        ),
      };

      await expect(
        service.submitSupervisorGrade(badDto, 'sup-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // submitReviewerGrade() — criteria-based
  // ═══════════════════════════════════════════════════════════════════════════

  describe('submitReviewerGrade', () => {
    const dto = { thesisId: 'thesis-1', criteria: validCriteria };

    it('should upsert reviewer grade with criteria when grader is the assigned reviewer', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({ reviewer: { reviewerId: 'rev-1' } }),
      );
      prisma.thesisGrade.upsert.mockResolvedValue(
        makeGrade({
          gradeType: 'REVIEWER',
          score: criteriaTotal,
          graderId: 'rev-1',
        }),
      );
      prisma.thesisGrade.findMany.mockResolvedValue([
        makeGrade({ gradeType: 'REVIEWER', score: criteriaTotal }),
      ]);

      const result = await service.submitReviewerGrade(dto, 'rev-1');

      expect(result.gradeType).toBe('REVIEWER');
      expect((prisma as any).gradeCriteria.upsert).toHaveBeenCalledTimes(7);
    });

    it('should throw ForbiddenException when grader is not the assigned reviewer', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({ reviewer: { reviewerId: 'rev-1' } }),
      );

      await expect(
        service.submitReviewerGrade(dto, 'wrong-person'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException when no reviewer assigned', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({ reviewer: null }),
      );

      await expect(service.submitReviewerGrade(dto, 'rev-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // submitCouncilGrade() — criteria-based
  // ═══════════════════════════════════════════════════════════════════════════

  describe('submitCouncilGrade', () => {
    const dto = { thesisId: 'thesis-1', criteria: validCriteria };

    it('should upsert council grade with criteria and compute total', async () => {
      prisma.thesis.findUnique
        .mockResolvedValueOnce(
          makeThesis({
            status: 'DEFENSE_SCHEDULED',
            defenseCouncilThesis: { councilId: 'c1' },
          }),
        )
        .mockResolvedValueOnce(
          makeThesis({
            status: 'DEFENSE_SCHEDULED',
            defenseCouncilThesis: {
              councilId: 'c1',
              council: {
                members: [
                  { userId: 'mem-1' },
                  { userId: 'mem-2' },
                  { userId: 'mem-3' },
                ],
              },
            },
          }),
        );
      prisma.councilMember.findFirst.mockResolvedValue({
        id: 'cm-1',
        userId: 'mem-1',
      });
      prisma.thesisGrade.upsert.mockResolvedValue(
        makeGrade({
          gradeType: 'COUNCIL',
          score: criteriaTotal,
          graderId: 'mem-1',
        }),
      );
      prisma.thesisGrade.findMany.mockResolvedValueOnce([
        makeGrade({ gradeType: 'COUNCIL' }),
      ]); // Only 1 of 3

      const result = await service.submitCouncilGrade(dto, 'mem-1');

      expect(result.score).toBe(criteriaTotal);
      expect(prisma.thesisGrade.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ score: criteriaTotal }),
        }),
      );
      expect((prisma as any).gradeCriteria.upsert).toHaveBeenCalledTimes(7);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.PHASE2_GRADE_SUBMITTED,
        expect.objectContaining({ score: criteriaTotal }),
      );
    });

    it('should throw BadRequestException when thesis is not DEFENSE_SCHEDULED', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({ status: 'PHASE1_GRADING' }),
      );

      await expect(service.submitCouncilGrade(dto, 'mem-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw ForbiddenException when grader is not a council member', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({
          status: 'DEFENSE_SCHEDULED',
          defenseCouncilThesis: { councilId: 'c1' },
        }),
      );
      prisma.councilMember.findFirst.mockResolvedValue(null);

      await expect(service.submitCouncilGrade(dto, 'outsider')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw BadRequestException when a criterion score exceeds max', async () => {
      prisma.thesis.findUnique.mockResolvedValue(
        makeThesis({
          status: 'DEFENSE_SCHEDULED',
          defenseCouncilThesis: { councilId: 'c1' },
        }),
      );
      prisma.councilMember.findFirst.mockResolvedValue({
        id: 'cm-1',
        userId: 'mem-1',
      });

      const badDto = {
        thesisId: 'thesis-1',
        criteria: validCriteria.map((c) =>
          c.criterionIndex === 1 ? { ...c, score: 20 } : c,
        ),
      };

      await expect(service.submitCouncilGrade(badDto, 'mem-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should auto-complete thesis when all council grades submitted and final >= 50', async () => {
      prisma.thesis.findUnique
        .mockResolvedValueOnce(
          makeThesis({
            status: 'DEFENSE_SCHEDULED',
            defenseCouncilThesis: { councilId: 'c1' },
          }),
        )
        .mockResolvedValueOnce(
          makeThesis({
            status: 'DEFENSE_SCHEDULED',
            defenseCouncilThesis: {
              councilId: 'c1',
              council: {
                members: [{ userId: 'm1' }, { userId: 'm2' }, { userId: 'm3' }],
              },
            },
          }),
        );
      prisma.councilMember.findFirst.mockResolvedValue({
        id: 'cm-1',
        userId: 'm3',
      });
      prisma.thesisGrade.upsert.mockResolvedValue(
        makeGrade({ gradeType: 'COUNCIL', score: criteriaTotal }),
      );

      prisma.thesisGrade.findMany
        .mockResolvedValueOnce([
          makeGrade({ gradeType: 'COUNCIL', graderId: 'm1' }),
          makeGrade({ gradeType: 'COUNCIL', graderId: 'm2' }),
          makeGrade({ gradeType: 'COUNCIL', graderId: 'm3' }),
        ])
        .mockResolvedValueOnce([
          makeGrade({ gradeType: 'SUPERVISOR', score: 80 }),
          makeGrade({ gradeType: 'REVIEWER', score: 70 }),
          makeGrade({ gradeType: 'COUNCIL', score: 75 }),
          makeGrade({ gradeType: 'COUNCIL', score: 75 }),
          makeGrade({ gradeType: 'COUNCIL', score: 80 }),
        ]);

      prisma.thesis.update.mockResolvedValue(
        makeThesis({ status: 'COMPLETED', finalGrade: 76 }),
      );

      await service.submitCouncilGrade(dto, 'm3');

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'COMPLETED',
            finalGrade: 76,
          }),
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.FINAL_GRADE_CALCULATED,
        expect.objectContaining({ passed: true, finalGrade: 76 }),
      );
    });

    it('should mark thesis FAILED when final avg < 50', async () => {
      const lowCriteria = validCriteria.map((c) => ({
        ...c,
        score: Math.floor(c.score * 0.3),
      }));
      const lowTotal = lowCriteria.reduce((s, c) => s + c.score, 0);
      const lowDto = { thesisId: 'thesis-1', criteria: lowCriteria };

      prisma.thesis.findUnique
        .mockResolvedValueOnce(
          makeThesis({
            status: 'DEFENSE_SCHEDULED',
            defenseCouncilThesis: { councilId: 'c1' },
          }),
        )
        .mockResolvedValueOnce(
          makeThesis({
            status: 'DEFENSE_SCHEDULED',
            defenseCouncilThesis: {
              councilId: 'c1',
              council: {
                members: [{ userId: 'm1' }, { userId: 'm2' }, { userId: 'm3' }],
              },
            },
          }),
        );
      prisma.councilMember.findFirst.mockResolvedValue({
        id: 'cm-1',
        userId: 'm3',
      });
      prisma.thesisGrade.upsert.mockResolvedValue(
        makeGrade({ gradeType: 'COUNCIL', score: lowTotal }),
      );

      prisma.thesisGrade.findMany
        .mockResolvedValueOnce([
          makeGrade({ gradeType: 'COUNCIL', graderId: 'm1' }),
          makeGrade({ gradeType: 'COUNCIL', graderId: 'm2' }),
          makeGrade({ gradeType: 'COUNCIL', graderId: 'm3' }),
        ])
        .mockResolvedValueOnce([
          makeGrade({ gradeType: 'SUPERVISOR', score: 40 }),
          makeGrade({ gradeType: 'REVIEWER', score: 35 }),
          makeGrade({ gradeType: 'COUNCIL', score: lowTotal }),
          makeGrade({ gradeType: 'COUNCIL', score: lowTotal }),
          makeGrade({ gradeType: 'COUNCIL', score: lowTotal }),
        ]);

      const expectedFinal = (40 + 35 + lowTotal * 3) / 5;
      prisma.thesis.update.mockResolvedValue(
        makeThesis({ status: 'FAILED', finalGrade: expectedFinal }),
      );

      await service.submitCouncilGrade(lowDto, 'm3');

      expect(prisma.thesis.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'FAILED' }),
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.FINAL_GRADE_CALCULATED,
        expect.objectContaining({ passed: false }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getMyGrades()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getMyGrades', () => {
    const instructorId = 'ins-1';
    const phase1Statuses = [
      'PHASE1_GRADING',
      'ELIGIBLE_FOR_DEFENSE',
      'NOT_ELIGIBLE',
      'DEFENSE_SCHEDULED',
      'COMPLETED',
      'FAILED',
    ];
    beforeEach(() => {
      prisma.thesis.findMany.mockResolvedValue([]);
      prisma.thesisReviewer.findMany.mockResolvedValue([]);
      prisma.councilMember.findMany.mockResolvedValue([]);
    });

    it('should return supervisor theses with existing grade and isEditable=true for PHASE1_GRADING', async () => {
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'Thesis A',
          status: 'PHASE1_GRADING',
          studentUserId: 'S001',
          studentName: 'Stu 1',
          periodId: 'p1',
          grades: [
            {
              id: 'g1',
              score: 80,
              comment: 'Good',
              gradedAt: new Date(),
              criteria: [],
            },
          ],
        },
      ]);

      const result = await service.getMyGrades(instructorId, 'p1');

      expect(result.asSupervisor).toHaveLength(1);
      expect(result.asSupervisor[0].existingGrade).toBeTruthy();
      expect(result.asSupervisor[0].existingGrade.score).toBe(80);
      expect(result.asSupervisor[0].isEditable).toBe(true);
      expect(result.asReviewer).toHaveLength(0);
      expect(result.asCouncilMember).toHaveLength(0);
    });

    it('should return supervisor theses with isEditable=false for DEFENSE_SCHEDULED', async () => {
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'Thesis A',
          status: 'DEFENSE_SCHEDULED',
          studentUserId: 'S001',
          studentName: 'Stu 1',
          periodId: 'p1',
          grades: [
            {
              id: 'g1',
              score: 80,
              comment: null,
              gradedAt: new Date(),
              criteria: [],
            },
          ],
        },
      ]);

      const result = await service.getMyGrades(instructorId, 'p1');

      expect(result.asSupervisor[0].isEditable).toBe(false);
    });

    it('should return reviewer theses with supervisor name and isEditable flag', async () => {
      prisma.thesisReviewer.findMany.mockResolvedValue([
        {
          thesis: {
            id: 't2',
            thesisTitle: 'Thesis B',
            status: 'PHASE1_GRADING',
            studentUserId: 'S002',
            studentName: 'Stu 2',
            periodId: 'p1',
            instructor: { fullName: 'Dr. Smith', academicTitle: 'PhD' },
            grades: [],
          },
        },
      ]);

      const result = await service.getMyGrades(instructorId, 'p1');

      expect(result.asReviewer).toHaveLength(1);
      expect(result.asReviewer[0].supervisorName).toBe('Dr. Smith');
      expect(result.asReviewer[0].existingGrade).toBeNull();
      expect(result.asReviewer[0].isEditable).toBe(true);
    });

    it('should return council member theses with council info and isEditable=true', async () => {
      prisma.councilMember.findMany.mockResolvedValue([
        {
          role: 'CHAIR',
          council: {
            id: 'c1',
            name: 'Council Alpha',
            theses: [
              {
                thesis: {
                  id: 't3',
                  thesisTitle: 'Thesis C',
                  status: 'DEFENSE_SCHEDULED',
                  studentUserId: 'S003',
                  studentName: 'Stu 3',
                  periodId: 'p1',
                  instructor: { fullName: 'Dr. Jones' },
                  grades: [
                    {
                      id: 'g5',
                      score: 85,
                      comment: null,
                      gradedAt: new Date(),
                      criteria: [],
                    },
                  ],
                },
              },
            ],
          },
        },
      ]);

      const result = await service.getMyGrades(instructorId, 'p1');

      expect(result.asCouncilMember).toHaveLength(1);
      expect(result.asCouncilMember[0].councilName).toBe('Council Alpha');
      expect(result.asCouncilMember[0].councilRole).toBe('CHAIR');
      expect(result.asCouncilMember[0].existingGrade.score).toBe(85);
      expect(result.asCouncilMember[0].isEditable).toBe(true);
    });

    it('should return empty arrays when no grading theses', async () => {
      const result = await service.getMyGrades(instructorId);

      expect(result.asSupervisor).toHaveLength(0);
      expect(result.asReviewer).toHaveLength(0);
      expect(result.asCouncilMember).toHaveLength(0);
    });

    it('should query all phase1 statuses for supervisor and not filter by periodId when not provided', async () => {
      await service.getMyGrades(instructorId);

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { instructorId: 'ins-1', status: { in: phase1Statuses } },
        }),
      );
    });

    it('should include periodId filter when provided', async () => {
      await service.getMyGrades(instructorId, 'p1');

      expect(prisma.thesis.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            instructorId: 'ins-1',
            status: { in: phase1Statuses },
            periodId: 'p1',
          },
        }),
      );
    });

    it('should flatten multiple council memberships', async () => {
      prisma.councilMember.findMany.mockResolvedValue([
        {
          role: 'CHAIR',
          council: {
            id: 'c1',
            name: 'Council 1',
            theses: [
              {
                thesis: {
                  id: 't1',
                  thesisTitle: 'T1',
                  status: 'DEFENSE_SCHEDULED',
                  studentUserId: 'S1',
                  studentName: 'S1',
                  periodId: 'p1',
                  instructor: { fullName: 'Dr. A' },
                  grades: [],
                },
              },
            ],
          },
        },
        {
          role: 'MEMBER',
          council: {
            id: 'c2',
            name: 'Council 2',
            theses: [
              {
                thesis: {
                  id: 't2',
                  thesisTitle: 'T2',
                  status: 'DEFENSE_SCHEDULED',
                  studentUserId: 'S2',
                  studentName: 'S2',
                  periodId: 'p1',
                  instructor: { fullName: 'Dr. B' },
                  grades: [],
                },
              },
            ],
          },
        },
      ]);

      const result = await service.getMyGrades(instructorId, 'p1');

      expect(result.asCouncilMember).toHaveLength(2);
      expect(result.asCouncilMember[0].councilName).toBe('Council 1');
      expect(result.asCouncilMember[1].councilName).toBe('Council 2');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getGrades()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getGrades', () => {
    it('should return grades with summary including phase1 average', async () => {
      prisma.thesis.findUnique.mockResolvedValue({
        id: 'thesis-1',
        thesisTitle: 'Test',
        status: 'ELIGIBLE_FOR_DEFENSE',
        finalGrade: null,
        instructorId: 'sup-1',
        studentId: 'stu-1',
      });
      prisma.thesisGrade.findMany.mockResolvedValue([
        {
          ...makeGrade({ gradeType: 'SUPERVISOR', score: 80 }),
          grader: { id: 'sup-1', fullName: 'Sup' },
        },
        {
          ...makeGrade({ gradeType: 'REVIEWER', score: 60 }),
          grader: { id: 'rev-1', fullName: 'Rev' },
        },
      ]);

      const result = await service.getGrades('thesis-1');

      expect(result.summary.supervisorScore).toBe(80);
      expect(result.summary.reviewerScore).toBe(60);
      expect(result.summary.phase1Average).toBe(70);
      expect(result.summary.councilGrades).toHaveLength(0);
    });

    it('should throw NotFoundException when thesis not found', async () => {
      prisma.thesis.findUnique.mockResolvedValue(null);

      await expect(service.getGrades('invalid')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getPeriodGradeSummary()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getPeriodGradeSummary', () => {
    it('should return mapped grade summary for all theses in period', async () => {
      prisma.thesis.findMany.mockResolvedValue([
        {
          id: 't1',
          thesisTitle: 'Thesis 1',
          status: 'COMPLETED',
          finalGrade: 75,
          studentUserId: 'S001',
          studentName: 'Student 1',
          instructor: { fullName: 'Sup', academicTitle: 'TS.' },
          reviewer: { reviewer: { fullName: 'Rev', academicTitle: 'PGS.TS.' } },
          grades: [
            {
              gradeType: 'SUPERVISOR',
              score: 80,
              grader: { id: 'g1', fullName: 'Sup', academicTitle: 'TS.' },
            },
            {
              gradeType: 'REVIEWER',
              score: 70,
              grader: { id: 'g2', fullName: 'Rev', academicTitle: 'PGS.TS.' },
            },
            {
              gradeType: 'COUNCIL',
              score: 75,
              grader: { id: 'g3', fullName: 'M1', academicTitle: null },
            },
          ],
          defenseCouncilThesis: { council: { id: 'c1', name: 'Council 1' } },
        },
      ]);

      const result = await service.getPeriodGradeSummary('period-1');

      expect(result).toHaveLength(1);
      expect(result[0].supervisorScore).toBe(80);
      expect(result[0].reviewerScore).toBe(70);
      expect(result[0].councilGrades).toHaveLength(1);
      expect(result[0].finalGrade).toBe(75);
      expect(result[0].supervisor.fullName).toBe('Sup');
    });
  });
});
