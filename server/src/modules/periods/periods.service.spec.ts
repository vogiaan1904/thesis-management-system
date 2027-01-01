import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PeriodsService } from './periods.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makePeriod(overrides: Record<string, any> = {}) {
  return {
    id: 'period-1',
    code: 'SEM1-2526',
    name: 'Semester 1',
    academicYear: '2025-2026',
    status: 'PLANNING',
    isCurrent: false,
    planningStartDate: new Date('2025-01-01T00:00:00.000Z'),
    planningEndDate: new Date('2025-01-15T00:00:00.000Z'),
    registrationStartDate: new Date('2025-02-01T00:00:00.000Z'),
    registrationEndDate: new Date('2025-02-14T00:00:00.000Z'),
    reviewDeadline: new Date('2025-02-21T00:00:00.000Z'),
    verificationDate: new Date('2025-02-28T00:00:00.000Z'),
    submissionDeadline: null,
    maxApplicationsPerStudent: 3,
    autoTransition: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    _count: { preThesisTopics: 0, verificationBatches: 0 },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('PeriodsService', () => {
  let service: PeriodsService;
  let prisma: MockPrismaService;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };

    // Mock default responses for periods.service
    // Create all batch credit requirements for years 2018-2023 and all majors
    const creditReqs = [];
    const MAJORS = ['CE', 'CS', 'DS', 'IT', 'NE'];
    for (let year = 2018; year <= 2023; year++) {
      for (const major of MAJORS) {
        creditReqs.push({
          id: `req-${year}-${major}`,
          batchYear: year,
          major,
          totalRequiredCredits: 126,
          thesisCourseCredits: 10,
          minimumPercentage: 0.9,
        });
      }
    }
    prisma.batchCreditRequirement.findMany.mockResolvedValue(creditReqs);
    prisma.user.findMany.mockResolvedValue([]);
    prisma.thesis.findMany.mockResolvedValue([]);
    prisma.thesis.count.mockResolvedValue(0);
    prisma.thesis.groupBy.mockResolvedValue([]);
    prisma.preThesisApplication.count.mockResolvedValue(0);
    prisma.preThesisApplication.groupBy.mockResolvedValue([]);
    prisma.courseEnrollment.groupBy.mockResolvedValue([]);
    prisma.period.findFirst.mockResolvedValue(null);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PeriodsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<PeriodsService>(PeriodsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // =========================================================================
  // create
  // =========================================================================
  describe('create', () => {
    const dto = {
      semester: 1,
      academicYear: '2025-2026',
      planningStartDate: '2025-01-01T12:34:56.789Z',
      planningEndDate: '2025-01-15T18:00:00.000Z',
      registrationStartDate: '2025-02-01T09:30:00.000Z',
      registrationEndDate: '2025-02-14T23:59:59.000Z',
      reviewDeadline: '2025-02-21T15:00:00.000Z',
      verificationDate: '2025-02-28T10:00:00.000Z',
      submissionDeadline: '2025-06-15T23:59:59.000Z',
    };

    it('should create a period successfully', async () => {
      prisma.period.findUnique.mockResolvedValue(null);
      const created = makePeriod();
      prisma.period.create.mockResolvedValue(created);

      const result = await service.create(dto);

      expect(result.period).toEqual(created);
      expect(result.warnings).toBeDefined();
      expect(prisma.period.findUnique).toHaveBeenCalledWith({
        where: { code: 'SEM1-2526' },
      });
      expect(prisma.period.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            code: 'SEM1-2526',
            name: 'Semester 1',
            semester: 1,
            academicYear: dto.academicYear,
            status: 'PLANNING',
            isCurrent: false,
            maxApplicationsPerStudent: 3,
            autoTransition: true,
          }),
          include: {
            _count: {
              select: { preThesisTopics: true, verificationBatches: true },
            },
          },
        }),
      );
    });

    it('should throw ConflictException when code already exists', async () => {
      prisma.period.findUnique.mockResolvedValue(makePeriod());

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
      await expect(service.create(dto)).rejects.toThrow(
        'Period with code SEM1-2526 already exists',
      );
      expect(prisma.period.create).not.toHaveBeenCalled();
    });

    it('should normalize all dates to midnight UTC', async () => {
      prisma.period.findUnique.mockResolvedValue(null);
      prisma.period.create.mockResolvedValue(makePeriod());

      await service.create(dto);

      const createCall = prisma.period.create.mock.calls[0][0];
      const data = createCall.data;

      // All dates should have hours/min/sec/ms set to 0
      const dateFields = [
        'planningStartDate',
        'planningEndDate',
        'registrationStartDate',
        'registrationEndDate',
        'reviewDeadline',
        'verificationDate',
        'submissionDeadline',
      ];

      for (const field of dateFields) {
        const d = data[field] as Date;
        expect(d).toBeInstanceOf(Date);
        expect(d.getUTCHours()).toBe(0);
        expect(d.getUTCMinutes()).toBe(0);
        expect(d.getUTCSeconds()).toBe(0);
        expect(d.getUTCMilliseconds()).toBe(0);
      }
    });

    it('should handle optional dates being undefined', async () => {
      prisma.period.findUnique.mockResolvedValue(null);
      prisma.period.create.mockResolvedValue(makePeriod());

      const minimalDto = {
        semester: 1,
        academicYear: '2025-2026',
      };

      await service.create(minimalDto);

      const createCall = prisma.period.create.mock.calls[0][0];
      const data = createCall.data;

      expect(data.planningStartDate).toBeNull();
      expect(data.planningEndDate).toBeNull();
      expect(data.registrationStartDate).toBeNull();
      expect(data.registrationEndDate).toBeNull();
      expect(data.reviewDeadline).toBeNull();
      expect(data.verificationDate).toBeNull();
      expect(data.submissionDeadline).toBeNull();
    });

    it('should use provided maxApplicationsPerStudent', async () => {
      prisma.period.findUnique.mockResolvedValue(null);
      prisma.period.create.mockResolvedValue(makePeriod());

      await service.create({ ...dto, maxApplicationsPerStudent: 5 });

      const data = prisma.period.create.mock.calls[0][0].data;
      expect(data.maxApplicationsPerStudent).toBe(5);
    });

    it('should use provided autoTransition=false', async () => {
      prisma.period.findUnique.mockResolvedValue(null);
      prisma.period.create.mockResolvedValue(makePeriod());

      await service.create({ ...dto, autoTransition: false });

      const data = prisma.period.create.mock.calls[0][0].data;
      expect(data.autoTransition).toBe(false);
    });
  });

  // =========================================================================
  // findAll
  // =========================================================================
  describe('findAll', () => {
    const periods = [
      makePeriod(),
      makePeriod({ id: 'period-2', code: 'SEM2-2526' }),
    ];

    it('should return paginated periods without status filter', async () => {
      prisma.period.count.mockResolvedValue(2);
      prisma.period.findMany.mockResolvedValue(periods);

      const result = await service.findAll();

      expect(prisma.period.count).toHaveBeenCalledWith({ where: {} });
      expect(prisma.period.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
          skip: 0,
          take: 10,
          orderBy: [{ isCurrent: 'desc' }, { code: 'desc' }],
        }),
      );
      expect(result.data).toEqual(periods);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
        hasMore: false,
      });
    });

    it('should filter by status', async () => {
      prisma.period.count.mockResolvedValue(1);
      prisma.period.findMany.mockResolvedValue([periods[0]]);

      await service.findAll('PLANNING' as any);

      expect(prisma.period.count).toHaveBeenCalledWith({
        where: { status: 'PLANNING' },
      });
      expect(prisma.period.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'PLANNING' },
        }),
      );
    });

    it('should return periods without stats when includeStats=false', async () => {
      prisma.period.count.mockResolvedValue(1);
      prisma.period.findMany.mockResolvedValue([periods[0]]);

      const result = await service.findAll(undefined, false);

      expect(result.data[0]).not.toHaveProperty('stats');
      expect(prisma.preThesisApplication.groupBy).not.toHaveBeenCalled();
    });

    it('should return periods with stats when includeStats=true', async () => {
      const periodsWithCount = [
        makePeriod({ _count: { preThesisTopics: 5, verificationBatches: 1 } }),
      ];
      prisma.period.count.mockResolvedValue(1);
      prisma.period.findMany.mockResolvedValue(periodsWithCount);
      prisma.preThesisApplication.groupBy.mockResolvedValue([
        { periodId: 'period-1', _count: 10 },
      ]);
      prisma.thesis.groupBy.mockResolvedValue([
        { periodId: 'period-1', _count: 3 },
      ]);

      const result = await service.findAll(undefined, true);

      expect(result.data[0]).toHaveProperty('stats');
      expect((result.data[0] as any).stats).toEqual({
        totalTopics: 5,
        totalApplications: 10,
        totalThesisEnrollments: 3,
      });
    });

    it('should return 0 application stats when no applications exist', async () => {
      prisma.period.count.mockResolvedValue(1);
      prisma.period.findMany.mockResolvedValue([makePeriod()]);
      prisma.preThesisApplication.groupBy.mockResolvedValue([]);
      prisma.thesis.groupBy.mockResolvedValue([]);

      const result = await service.findAll(undefined, true);

      expect((result.data[0] as any).stats).toEqual({
        totalTopics: 0,
        totalApplications: 0,
        totalThesisEnrollments: 0,
      });
    });

    it('should not query application stats when no periods found', async () => {
      prisma.period.count.mockResolvedValue(0);
      prisma.period.findMany.mockResolvedValue([]);

      const result = await service.findAll(undefined, true);

      expect(prisma.preThesisApplication.groupBy).not.toHaveBeenCalled();
      expect(result.data).toEqual([]);
    });

    it('should paginate with page and limit', async () => {
      prisma.period.count.mockResolvedValue(25);
      prisma.period.findMany.mockResolvedValue(periods);

      const result = await service.findAll(undefined, false, 3, 5);

      expect(prisma.period.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10, // (3-1)*5
          take: 5,
        }),
      );
      expect(result.pagination).toEqual({
        page: 3,
        limit: 5,
        total: 25,
        totalPages: 5,
        hasMore: true,
      });
    });

    it('should return all items when limit=0', async () => {
      prisma.period.count.mockResolvedValue(25);
      prisma.period.findMany.mockResolvedValue(periods);

      const result = await service.findAll(undefined, false, 1, 0);

      expect(prisma.period.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: undefined,
          take: undefined,
        }),
      );
      expect(result.pagination).toEqual({
        page: 1,
        limit: 25, // total when limit=0
        total: 25,
        totalPages: 1,
        hasMore: false,
      });
    });

    it('should compute hasMore=false on last page', async () => {
      prisma.period.count.mockResolvedValue(10);
      prisma.period.findMany.mockResolvedValue(periods);

      const result = await service.findAll(undefined, false, 2, 5);

      expect(result.pagination.hasMore).toBe(false);
      expect(result.pagination.totalPages).toBe(2);
    });
  });

  // =========================================================================
  // findCurrent
  // =========================================================================
  describe('findCurrent', () => {
    it('should return the current period', async () => {
      const current = makePeriod({ isCurrent: true, status: 'REGISTRATION' });
      prisma.period.findFirst.mockResolvedValue(current);
      prisma.preThesisTopic.groupBy.mockResolvedValue([]);
      prisma.preThesisApplication.groupBy.mockResolvedValue([]);
      // Reset the thesis.groupBy mock to handle multiple calls
      prisma.thesis.groupBy.mockResolvedValue([]);

      const result = await service.findCurrent();

      expect(result).toHaveProperty('stats');
      expect((result as any).stats).toBeDefined();
      expect(prisma.period.findFirst).toHaveBeenCalledWith({
        where: { isCurrent: true },
        include: {
          _count: {
            select: { preThesisTopics: true, verificationBatches: true },
          },
        },
      });
    });

    it('should return null if no current period', async () => {
      prisma.period.findFirst.mockResolvedValue(null);

      const result = await service.findCurrent();

      expect(result).toBeNull();
    });
  });

  // =========================================================================
  // findOne
  // =========================================================================
  describe('findOne', () => {
    it('should return the period when found', async () => {
      const period = makePeriod();
      prisma.period.findUnique.mockResolvedValue(period);

      const result = await service.findOne('period-1');

      expect(result).toEqual(period);
      expect(prisma.period.findUnique).toHaveBeenCalledWith({
        where: { id: 'period-1' },
        include: {
          _count: {
            select: { preThesisTopics: true, verificationBatches: true },
          },
        },
      });
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.findOne('missing')).rejects.toThrow(
        'Period with ID missing not found',
      );
    });
  });

  // =========================================================================
  // findByCode
  // =========================================================================
  describe('findByCode', () => {
    it('should return the period when found by code', async () => {
      const period = makePeriod();
      prisma.period.findUnique.mockResolvedValue(period);

      const result = await service.findByCode('SEM1-2526');

      expect(result).toEqual(period);
      expect(prisma.period.findUnique).toHaveBeenCalledWith({
        where: { code: 'SEM1-2526' },
        include: {
          _count: {
            select: { preThesisTopics: true, verificationBatches: true },
          },
        },
      });
    });

    it('should throw NotFoundException when code not found', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.findByCode('SEM9-9999')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.findByCode('SEM9-9999')).rejects.toThrow(
        'Period with code SEM9-9999 not found',
      );
    });
  });

  // =========================================================================
  // update
  // =========================================================================
  describe('update', () => {
    it('should update a period in PLANNING status', async () => {
      const period = makePeriod({ status: 'PLANNING' });
      prisma.period.findUnique.mockResolvedValue(period);
      const updated = makePeriod({ maxApplicationsPerStudent: 5 });
      prisma.period.update.mockResolvedValue(updated);

      const result = await service.update('period-1', {
        maxApplicationsPerStudent: 5,
      });

      expect(result).toEqual(updated);
      expect(prisma.period.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'period-1' },
          data: { maxApplicationsPerStudent: 5 },
          include: {
            _count: {
              select: { preThesisTopics: true, verificationBatches: true },
            },
          },
        }),
      );
    });

    it('should update a period in REGISTRATION status', async () => {
      const period = makePeriod({ status: 'REGISTRATION' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.period.update.mockResolvedValue(
        makePeriod({ status: 'REGISTRATION' }),
      );

      await service.update('period-1', { maxApplicationsPerStudent: 5 });

      expect(prisma.period.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'period-1' },
          data: expect.objectContaining({ maxApplicationsPerStudent: 5 }),
        }),
      );
    });

    it('should update a period in REVIEW status', async () => {
      const period = makePeriod({ status: 'REVIEW' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.period.update.mockResolvedValue(makePeriod({ status: 'REVIEW' }));

      await service.update('period-1', { maxApplicationsPerStudent: 5 });

      expect(prisma.period.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'period-1' },
          data: expect.objectContaining({ maxApplicationsPerStudent: 5 }),
        }),
      );
    });

    it('should update a period in VERIFICATION status', async () => {
      const period = makePeriod({ status: 'VERIFICATION' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.period.update.mockResolvedValue(
        makePeriod({ status: 'VERIFICATION' }),
      );

      await service.update('period-1', { maxApplicationsPerStudent: 5 });

      expect(prisma.period.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'period-1' },
          data: expect.objectContaining({ maxApplicationsPerStudent: 5 }),
        }),
      );
    });

    it('should throw BadRequestException when updating EXECUTION period', async () => {
      const period = makePeriod({ status: 'EXECUTION' });
      prisma.period.findUnique.mockResolvedValue(period);

      await expect(
        service.update('period-1', { maxApplicationsPerStudent: 5 }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.update('period-1', { maxApplicationsPerStudent: 5 }),
      ).rejects.toThrow('Cannot update a period in execution phase');
    });

    it('should throw BadRequestException when updating ARCHIVED period', async () => {
      const period = makePeriod({ status: 'ARCHIVED' });
      prisma.period.findUnique.mockResolvedValue(period);

      await expect(
        service.update('period-1', { maxApplicationsPerStudent: 5 }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.update('period-1', { maxApplicationsPerStudent: 5 }),
      ).rejects.toThrow('Cannot update a period in archived phase');
    });

    it('should normalize date fields to midnight UTC', async () => {
      const period = makePeriod({ status: 'PLANNING' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.period.update.mockResolvedValue(makePeriod());

      await service.update('period-1', {
        planningStartDate: '2025-01-01T14:30:00.000Z',
        planningEndDate: '2025-01-15T18:00:00.000Z',
        registrationStartDate: '2025-02-01T09:15:00.000Z',
        registrationEndDate: '2025-02-14T23:59:59.000Z',
        reviewDeadline: '2025-02-21T22:00:00.000Z',
        verificationDate: '2025-02-28T10:00:00.000Z',
        submissionDeadline: '2025-06-01T11:45:00.000Z',
      });

      const updateCall = prisma.period.update.mock.calls[0][0];
      const data = updateCall.data;

      const dateFields = [
        'planningStartDate',
        'registrationStartDate',
        'reviewDeadline',
        'submissionDeadline',
      ];

      for (const field of dateFields) {
        const d = data[field] as Date;
        expect(d.getUTCHours()).toBe(0);
        expect(d.getUTCMinutes()).toBe(0);
        expect(d.getUTCSeconds()).toBe(0);
        expect(d.getUTCMilliseconds()).toBe(0);
      }
    });

    it('should only include provided fields in data', async () => {
      const period = makePeriod({ status: 'PLANNING' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.period.update.mockResolvedValue(makePeriod());

      await service.update('period-1', {
        maxApplicationsPerStudent: 5,
        autoTransition: false,
      });

      const data = prisma.period.update.mock.calls[0][0].data;
      expect(data).toEqual({
        maxApplicationsPerStudent: 5,
        autoTransition: false,
      });
    });

    it('should update autoTransition', async () => {
      const period = makePeriod({ status: 'PLANNING' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.period.update.mockResolvedValue(makePeriod());

      await service.update('period-1', { autoTransition: false });

      const data = prisma.period.update.mock.calls[0][0].data;
      expect(data).toEqual({ autoTransition: false });
    });

    it('should handle planningEndDate and registrationEndDate', async () => {
      const period = makePeriod({ status: 'PLANNING' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.period.update.mockResolvedValue(makePeriod());

      await service.update('period-1', {
        planningStartDate: '2025-01-01T00:00:00Z',
        planningEndDate: '2025-01-31T15:00:00Z',
        registrationStartDate: '2025-02-01T09:30:00Z',
        registrationEndDate: '2025-02-14T23:59:59Z',
        reviewDeadline: '2025-02-21T15:00:00Z',
        verificationDate: '2025-02-28T18:30:00Z',
      });

      const data = prisma.period.update.mock.calls[0][0].data;
      expect(data.planningEndDate).toBeInstanceOf(Date);
      expect((data.planningEndDate as Date).getUTCHours()).toBe(0);
      expect(data.registrationEndDate).toBeInstanceOf(Date);
      expect(data.verificationDate).toBeInstanceOf(Date);
    });

    it('should throw NotFoundException when period does not exist', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(
        service.update('missing', { maxApplicationsPerStudent: 5 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // =========================================================================
  // transition
  // =========================================================================
  describe('transition', () => {
    describe('PLANNING -> REGISTRATION', () => {
      it('should transition successfully with valid prerequisites', async () => {
        const period = makePeriod({ status: 'PLANNING' });
        prisma.period.findUnique.mockResolvedValue(period);
        prisma.preThesisTopic.count
          .mockResolvedValueOnce(5) // topicCount > 0
          .mockResolvedValueOnce(0); // inactiveTopics === 0
        const updated = makePeriod({ status: 'REGISTRATION' });
        prisma.period.update.mockResolvedValue(updated);

        const result = await service.transition(
          'period-1',
          'REGISTRATION' as any,
        );

        expect(result).toEqual(updated);
        expect(prisma.period.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: 'period-1' },
            data: { status: 'REGISTRATION' },
          }),
        );
      });

      it('should emit PERIOD_TRANSITIONED event', async () => {
        const period = makePeriod({ status: 'PLANNING' });
        prisma.period.findUnique.mockResolvedValue(period);
        prisma.preThesisTopic.count
          .mockResolvedValueOnce(5)
          .mockResolvedValueOnce(0);
        const updated = makePeriod({
          status: 'REGISTRATION',
          code: 'SEM1-2526',
          name: 'Semester 1',
        });
        prisma.period.update.mockResolvedValue(updated);

        await service.transition('period-1', 'REGISTRATION' as any);

        expect(eventEmitter.emit).toHaveBeenCalledWith(
          NOTIFICATION_EVENTS.PERIOD_TRANSITIONED,
          expect.objectContaining({
            periodId: updated.id,
            periodCode: updated.code,
            periodName: updated.name,
            newStatus: 'REGISTRATION',
          }),
        );
      });

      it('should throw when no topics exist', async () => {
        const period = makePeriod({ status: 'PLANNING' });
        prisma.period.findUnique.mockResolvedValue(period);
        prisma.preThesisTopic.count.mockResolvedValue(0);

        await expect(
          service.transition('period-1', 'REGISTRATION' as any),
        ).rejects.toThrow(BadRequestException);
        await expect(
          service.transition('period-1', 'REGISTRATION' as any),
        ).rejects.toThrow('No topics have been created');
      });

      it('should throw when inactive topics exist', async () => {
        const period = makePeriod({ status: 'PLANNING' });
        prisma.period.findUnique.mockResolvedValue(period);
        prisma.preThesisTopic.count
          .mockResolvedValueOnce(5) // topicCount > 0
          .mockResolvedValueOnce(2) // inactiveTopics > 0
          .mockResolvedValueOnce(5) // topicCount > 0 (second call)
          .mockResolvedValueOnce(2); // inactiveTopics > 0 (second call)

        await expect(
          service.transition('period-1', 'REGISTRATION' as any),
        ).rejects.toThrow(BadRequestException);
        await expect(
          service.transition('period-1', 'REGISTRATION' as any),
        ).rejects.toThrow('topic(s) are still inactive');
      });

      it('should throw when registration dates are not set', async () => {
        const period = makePeriod({
          status: 'PLANNING',
          registrationStartDate: null,
          registrationEndDate: null,
        });
        prisma.period.findUnique.mockResolvedValue(period);
        prisma.preThesisTopic.count.mockResolvedValue(5);

        await expect(
          service.transition('period-1', 'REGISTRATION' as any),
        ).rejects.toThrow(BadRequestException);
        await expect(
          service.transition('period-1', 'REGISTRATION' as any),
        ).rejects.toThrow('Registration dates must be set');
      });

      it('should throw when only registrationStartDate is missing', async () => {
        const period = makePeriod({
          status: 'PLANNING',
          registrationStartDate: null,
          registrationEndDate: new Date('2025-02-14'),
        });
        prisma.period.findUnique.mockResolvedValue(period);
        prisma.preThesisTopic.count
          .mockResolvedValueOnce(3)
          .mockResolvedValueOnce(0);

        await expect(
          service.transition('period-1', 'REGISTRATION' as any),
        ).rejects.toThrow('Registration dates must be set');
      });
    });

    describe('REGISTRATION -> REVIEW', () => {
      it('should transition successfully', async () => {
        const period = makePeriod({ status: 'REGISTRATION' });
        prisma.period.findUnique.mockResolvedValue(period);
        prisma.preThesisApplication.count.mockResolvedValue(0);
        const updated = makePeriod({ status: 'REVIEW' });
        prisma.period.update.mockResolvedValue(updated);

        const result = await service.transition('period-1', 'REVIEW' as any);

        expect(result).toEqual(updated);
      });

      it('should log warning but not block when pending reviews exist', async () => {
        const period = makePeriod({ status: 'REGISTRATION' });
        prisma.period.findUnique.mockResolvedValue(period);
        prisma.preThesisApplication.count.mockResolvedValue(3); // pending reviews
        const updated = makePeriod({ status: 'REVIEW' });
        prisma.period.update.mockResolvedValue(updated);

        const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();

        const result = await service.transition('period-1', 'REVIEW' as any);

        expect(result).toEqual(updated);
        expect(consoleWarnSpy).toHaveBeenCalledWith(
          expect.stringContaining('3 pending reviews'),
        );

        consoleWarnSpy.mockRestore();
      });
    });

    describe('REVIEW -> VERIFICATION', () => {
      it('should transition when accepted applications exist', async () => {
        const period = makePeriod({ status: 'REVIEW' });
        prisma.period.findUnique.mockResolvedValue(period);
        // First call: eligible count (accepted + verified statuses), second call: still accepted
        prisma.preThesisApplication.count
          .mockResolvedValueOnce(5) // eligible
          .mockResolvedValueOnce(5); // still accepted (warns)
        const updated = makePeriod({ status: 'VERIFICATION' });
        prisma.period.update.mockResolvedValue(updated);

        const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
        const result = await service.transition(
          'period-1',
          'VERIFICATION' as any,
        );

        expect(result).toEqual(updated);
        expect(prisma.preThesisApplication.count).toHaveBeenCalledWith({
          where: {
            periodId: 'period-1',
            status: {
              in: [
                'INSTRUCTOR_ACCEPTED',
                'VERIFIED',
                'INVALID_CREDITS',
                'NOT_ENROLLED_EDUSOFT',
                'PENDING_CREDIT_UPDATE',
              ],
            },
          },
        });

        consoleWarnSpy.mockRestore();
      });

      it('should transition when applications are already verified (early EDUSoft upload)', async () => {
        const period = makePeriod({ status: 'REVIEW' });
        prisma.period.findUnique.mockResolvedValue(period);
        // All applications already verified during REVIEW, none still INSTRUCTOR_ACCEPTED
        prisma.preThesisApplication.count
          .mockResolvedValueOnce(5) // eligible (verified)
          .mockResolvedValueOnce(0); // none still accepted (no warning)
        const updated = makePeriod({ status: 'VERIFICATION' });
        prisma.period.update.mockResolvedValue(updated);

        const result = await service.transition(
          'period-1',
          'VERIFICATION' as any,
        );

        expect(result).toEqual(updated);
      });

      it('should throw when no accepted or verified applications exist', async () => {
        const period = makePeriod({ status: 'REVIEW' });
        prisma.period.findUnique.mockResolvedValue(period);
        prisma.preThesisApplication.count.mockResolvedValue(0);

        await expect(
          service.transition('period-1', 'VERIFICATION' as any),
        ).rejects.toThrow(BadRequestException);
        await expect(
          service.transition('period-1', 'VERIFICATION' as any),
        ).rejects.toThrow('No accepted or verified applications found');
      });
    });

    describe('VERIFICATION -> EXECUTION', () => {
      it('should transition successfully', async () => {
        const period = makePeriod({ status: 'VERIFICATION' });
        prisma.period.findUnique.mockResolvedValue(period);
        const updated = makePeriod({ status: 'EXECUTION' });
        prisma.period.update.mockResolvedValue(updated);

        const result = await service.transition('period-1', 'EXECUTION' as any);

        expect(result).toEqual(updated);
      });
    });

    describe('invalid transitions', () => {
      it('should reject PLANNING -> VERIFICATION', async () => {
        const period = makePeriod({ status: 'PLANNING' });
        prisma.period.findUnique.mockResolvedValue(period);

        await expect(
          service.transition('period-1', 'VERIFICATION' as any),
        ).rejects.toThrow(BadRequestException);
        await expect(
          service.transition('period-1', 'VERIFICATION' as any),
        ).rejects.toThrow('Cannot transition from PLANNING to VERIFICATION');
      });

      it('should reject PLANNING -> EXECUTION', async () => {
        const period = makePeriod({ status: 'PLANNING' });
        prisma.period.findUnique.mockResolvedValue(period);

        await expect(
          service.transition('period-1', 'EXECUTION' as any),
        ).rejects.toThrow(BadRequestException);
      });

      it('should reject PLANNING -> REVIEW', async () => {
        const period = makePeriod({ status: 'PLANNING' });
        prisma.period.findUnique.mockResolvedValue(period);

        await expect(
          service.transition('period-1', 'REVIEW' as any),
        ).rejects.toThrow(BadRequestException);
      });

      it('should reject REGISTRATION -> EXECUTION', async () => {
        const period = makePeriod({ status: 'REGISTRATION' });
        prisma.period.findUnique.mockResolvedValue(period);

        await expect(
          service.transition('period-1', 'EXECUTION' as any),
        ).rejects.toThrow(BadRequestException);
      });

      it('should block any transition from ARCHIVED', async () => {
        const period = makePeriod({ status: 'ARCHIVED' });
        prisma.period.findUnique.mockResolvedValue(period);

        for (const target of [
          'PLANNING',
          'REGISTRATION',
          'REVIEW',
          'VERIFICATION',
          'EXECUTION',
        ]) {
          await expect(
            service.transition('period-1', target as any),
          ).rejects.toThrow(BadRequestException);
        }
      });

      it('should include valid transitions in error message', async () => {
        const period = makePeriod({ status: 'PLANNING' });
        prisma.period.findUnique.mockResolvedValue(period);

        await expect(
          service.transition('period-1', 'EXECUTION' as any),
        ).rejects.toThrow('Valid transitions from PLANNING: REGISTRATION');
      });

      it('should show none for ARCHIVED valid transitions', async () => {
        const period = makePeriod({ status: 'ARCHIVED' });
        prisma.period.findUnique.mockResolvedValue(period);

        await expect(
          service.transition('period-1', 'PLANNING' as any),
        ).rejects.toThrow('none');
      });
    });

    it('should throw NotFoundException when period does not exist', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(
        service.transition('missing', 'REGISTRATION' as any),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // =========================================================================
  // setCurrent
  // =========================================================================
  describe('setCurrent', () => {
    const expectOnlyCurrent = (id: string) => {
      expect(prisma.period.updateMany).toHaveBeenCalledWith({
        where: { isCurrent: true },
        data: { isCurrent: false },
      });
      expect(prisma.period.update).toHaveBeenCalledWith({
        where: { id },
        data: { isCurrent: true },
      });
    };

    it('should set a REGISTRATION period as current', async () => {
      const period = makePeriod({ status: 'REGISTRATION' });
      // First call: findOne in setCurrent, second call: findOne at end
      prisma.period.findUnique
        .mockResolvedValueOnce(period)
        .mockResolvedValueOnce({ ...period, isCurrent: true });
      prisma.period.findFirst.mockResolvedValue(null); // no current period
      prisma.period.updateMany.mockResolvedValue({ count: 0 });
      prisma.period.update.mockResolvedValue({ ...period, isCurrent: true });

      const result = await service.setCurrent('period-1');

      expect(result).toEqual(expect.objectContaining({ isCurrent: true }));
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('should set a REVIEW period as current', async () => {
      const period = makePeriod({ status: 'REVIEW' });
      prisma.period.findUnique
        .mockResolvedValueOnce(period)
        .mockResolvedValueOnce({ ...period, isCurrent: true });
      prisma.period.findFirst.mockResolvedValue(null);
      prisma.period.updateMany.mockResolvedValue({ count: 0 });
      prisma.period.update.mockResolvedValue({ ...period, isCurrent: true });

      await service.setCurrent('period-1');

      expectOnlyCurrent('period-1');
    });

    it('should set a VERIFICATION period as current', async () => {
      const period = makePeriod({ status: 'VERIFICATION' });
      prisma.period.findUnique
        .mockResolvedValueOnce(period)
        .mockResolvedValueOnce({ ...period, isCurrent: true });
      prisma.period.findFirst.mockResolvedValue(null);
      prisma.period.updateMany.mockResolvedValue({ count: 0 });
      prisma.period.update.mockResolvedValue({ ...period, isCurrent: true });

      await service.setCurrent('period-1');

      expectOnlyCurrent('period-1');
    });

    it('should unset previous current period and set new one', async () => {
      const period = makePeriod({ status: 'REGISTRATION' });
      const previousCurrent = makePeriod({
        id: 'period-old',
        status: 'REVIEW',
        isCurrent: true,
      });

      prisma.period.findUnique
        .mockResolvedValueOnce(period)
        .mockResolvedValueOnce({ ...period, isCurrent: true });
      prisma.period.findFirst.mockResolvedValue(previousCurrent);
      prisma.period.updateMany.mockResolvedValue({ count: 1 });
      prisma.period.update.mockResolvedValue({ ...period, isCurrent: true });

      await service.setCurrent('period-1');

      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('should throw BadRequestException for EXECUTION period', async () => {
      const period = makePeriod({ status: 'EXECUTION' });
      prisma.period.findUnique.mockResolvedValue(period);

      await expect(service.setCurrent('period-1')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.setCurrent('period-1')).rejects.toThrow(
        'Cannot set a period in execution phase as current',
      );
    });

    it('should throw BadRequestException for ARCHIVED period', async () => {
      const period = makePeriod({ status: 'ARCHIVED' });
      prisma.period.findUnique.mockResolvedValue(period);

      await expect(service.setCurrent('period-1')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.setCurrent('period-1')).rejects.toThrow(
        'Cannot set a period in archived phase as current',
      );
    });

    it('should throw BadRequestException for PLANNING period', async () => {
      const period = makePeriod({ status: 'PLANNING' });
      prisma.period.findUnique.mockResolvedValue(period);

      await expect(service.setCurrent('period-1')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.setCurrent('period-1')).rejects.toThrow(
        'Only periods in REGISTRATION, REVIEW, or VERIFICATION can be set as current',
      );
    });

    it('should throw when trying to replace REGISTRATION current with non-REGISTRATION period', async () => {
      const period = makePeriod({
        id: 'period-new',
        code: 'SEM2-2526',
        status: 'REVIEW',
      });
      const currentRegPeriod = makePeriod({
        id: 'period-old',
        code: 'SEM1-2526',
        status: 'REGISTRATION',
        isCurrent: true,
      });

      prisma.period.findUnique.mockResolvedValue(period);
      prisma.period.findFirst.mockResolvedValue(currentRegPeriod);

      await expect(service.setCurrent('period-new')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.setCurrent('period-new')).rejects.toThrow(
        'current REGISTRATION period',
      );
    });

    it('should allow replacing REGISTRATION current with another REGISTRATION period', async () => {
      const period = makePeriod({
        id: 'period-new',
        code: 'SEM2-2526',
        status: 'REGISTRATION',
      });
      const currentRegPeriod = makePeriod({
        id: 'period-old',
        code: 'SEM1-2526',
        status: 'REGISTRATION',
        isCurrent: true,
      });

      prisma.period.findUnique
        .mockResolvedValueOnce(period)
        .mockResolvedValueOnce({ ...period, isCurrent: true });
      prisma.period.findFirst.mockResolvedValue(currentRegPeriod);
      prisma.period.updateMany.mockResolvedValue({ count: 1 });
      prisma.period.update.mockResolvedValue({ ...period, isCurrent: true });

      await service.setCurrent('period-new');

      expectOnlyCurrent('period-new');
    });

    it('should allow setting when same period is already current', async () => {
      const period = makePeriod({
        id: 'period-1',
        status: 'REGISTRATION',
        isCurrent: true,
      });

      prisma.period.findUnique
        .mockResolvedValueOnce(period)
        .mockResolvedValueOnce(period);
      prisma.period.findFirst.mockResolvedValue(period); // same id
      prisma.period.updateMany.mockResolvedValue({ count: 1 });
      prisma.period.update.mockResolvedValue(period);

      // Should not throw because currentPeriod.id === id
      await service.setCurrent('period-1');

      expectOnlyCurrent('period-1');
    });

    it('should throw NotFoundException when period does not exist', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.setCurrent('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // =========================================================================
  // archive
  // =========================================================================
  describe('archive', () => {
    it('should archive an EXECUTION period with all theses completed', async () => {
      const period = makePeriod({ status: 'EXECUTION' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.thesis.count.mockResolvedValue(0); // no incomplete theses
      const archived = makePeriod({ status: 'ARCHIVED' });
      prisma.period.update.mockResolvedValue(archived);

      const result = await service.archive('period-1');

      expect(result).toEqual(archived);
      expect(prisma.period.update).toHaveBeenCalledWith({
        where: { id: 'period-1' },
        data: { status: 'ARCHIVED' },
        include: {
          _count: {
            select: { preThesisTopics: true, verificationBatches: true },
          },
        },
      });
    });

    it('should throw when period is not in EXECUTION status', async () => {
      for (const status of [
        'PLANNING',
        'REGISTRATION',
        'REVIEW',
        'VERIFICATION',
        'ARCHIVED',
      ]) {
        prisma.period.findUnique.mockResolvedValue(makePeriod({ status }));

        await expect(service.archive('period-1')).rejects.toThrow(
          BadRequestException,
        );
        await expect(service.archive('period-1')).rejects.toThrow(
          `Cannot archive a period in ${status} phase`,
        );
      }
    });

    it('should throw when incomplete theses exist', async () => {
      const period = makePeriod({ status: 'EXECUTION' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.thesis.count.mockResolvedValue(3);

      await expect(service.archive('period-1')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.archive('period-1')).rejects.toThrow(
        'Cannot archive period: 3 thesis/theses are not in a terminal state',
      );
    });

    it('should check thesis completion with correct query', async () => {
      const period = makePeriod({ status: 'EXECUTION' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.thesis.count.mockResolvedValue(0);
      prisma.period.update.mockResolvedValue(
        makePeriod({ status: 'ARCHIVED' }),
      );

      await service.archive('period-1');

      expect(prisma.thesis.count).toHaveBeenCalledWith({
        where: {
          periodId: 'period-1',
          status: {
            notIn: ['COMPLETED', 'FAILED', 'DROPPED', 'NOT_ELIGIBLE'],
          },
        },
      });
    });

    it('should throw NotFoundException when period does not exist', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.archive('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // =========================================================================
  // delete
  // =========================================================================
  describe('delete', () => {
    it('should delete a PLANNING period with no topics', async () => {
      const period = makePeriod({ status: 'PLANNING' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.preThesisTopic.count.mockResolvedValue(0);
      prisma.period.delete.mockResolvedValue(period);

      const result = await service.delete('period-1');

      expect(result).toEqual({ message: 'Period deleted successfully' });
      expect(prisma.period.delete).toHaveBeenCalledWith({
        where: { id: 'period-1' },
      });
    });

    it('should throw when period is not in PLANNING status', async () => {
      for (const status of [
        'REGISTRATION',
        'REVIEW',
        'VERIFICATION',
        'EXECUTION',
        'ARCHIVED',
      ]) {
        prisma.period.findUnique.mockResolvedValue(makePeriod({ status }));

        await expect(service.delete('period-1')).rejects.toThrow(
          BadRequestException,
        );
        await expect(service.delete('period-1')).rejects.toThrow(
          'Can only delete periods in PLANNING status',
        );
      }
    });

    it('should throw when period has topics', async () => {
      const period = makePeriod({ status: 'PLANNING' });
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.preThesisTopic.count.mockResolvedValue(4);

      await expect(service.delete('period-1')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.delete('period-1')).rejects.toThrow(
        '4 topic(s) are linked to this period',
      );
    });

    it('should throw NotFoundException when period does not exist', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.delete('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // =========================================================================
  // getStats
  // =========================================================================
  describe('getStats', () => {
    it('should return correct stats grouped by status', async () => {
      const period = makePeriod();
      prisma.period.findUnique.mockResolvedValue(period);

      prisma.preThesisTopic.groupBy.mockResolvedValue([
        { status: 'ACTIVE', _count: { status: 10 } },
        { status: 'FULL', _count: { status: 3 } },
        { status: 'INACTIVE', _count: { status: 2 } },
      ]);

      prisma.preThesisApplication.groupBy.mockResolvedValue([
        { status: 'PENDING_INSTRUCTOR_REVIEW', _count: { status: 5 } },
        { status: 'INSTRUCTOR_ACCEPTED', _count: { status: 8 } },
        { status: 'INSTRUCTOR_DENIED', _count: { status: 2 } },
        { status: 'VERIFIED', _count: { status: 4 } },
        { status: 'INVALID_CREDITS', _count: { status: 1 } },
        { status: 'NOT_ENROLLED_EDUSOFT', _count: { status: 1 } },
        { status: 'ADMIN_REVOKED', _count: { status: 0 } },
      ]);

      prisma.thesis.groupBy.mockResolvedValue([
        {
          enrollmentStatus: 'PENDING_VERIFICATION',
          _count: { enrollmentStatus: 6 },
        },
        { enrollmentStatus: 'VERIFIED', _count: { enrollmentStatus: 3 } },
        {
          enrollmentStatus: 'INVALID_CREDITS',
          _count: { enrollmentStatus: 1 },
        },
      ]);

      const result = await service.getStats('period-1');

      expect(result.period).toEqual(period);
      expect(result.stats).toEqual({
        topics: {
          total: 15,
          active: 10,
          full: 3,
          inactive: 2,
        },
        applications: {
          total: 21,
          pending: 5,
          accepted: 8,
          denied: 2,
          verified: 4,
          invalidCredits: 1,
          notEnrolled: 1,
          pendingCreditUpdate: 0,
          revoked: 0,
        },
        enrollments: {
          total: 10,
          pendingVerification: 6,
          verified: 3,
          invalidCredits: 1,
          notEnrolled: 0,
          pendingCreditUpdate: 0,
          revoked: 0,
        },
      });
    });

    it('should return zeros when no data exists', async () => {
      const period = makePeriod();
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.preThesisTopic.groupBy.mockResolvedValue([]);
      prisma.preThesisApplication.groupBy.mockResolvedValue([]);
      prisma.thesis.groupBy.mockResolvedValue([]);

      const result = await service.getStats('period-1');

      expect(result.stats).toEqual({
        topics: { total: 0, active: 0, full: 0, inactive: 0 },
        applications: {
          total: 0,
          pending: 0,
          accepted: 0,
          denied: 0,
          verified: 0,
          invalidCredits: 0,
          notEnrolled: 0,
          pendingCreditUpdate: 0,
          revoked: 0,
        },
        enrollments: {
          total: 0,
          pendingVerification: 0,
          verified: 0,
          invalidCredits: 0,
          notEnrolled: 0,
          pendingCreditUpdate: 0,
          revoked: 0,
        },
      });
    });

    it('should correctly sum totals from groupBy results', async () => {
      const period = makePeriod();
      prisma.period.findUnique.mockResolvedValue(period);

      prisma.preThesisTopic.groupBy.mockResolvedValue([
        { status: 'ACTIVE', _count: { status: 100 } },
      ]);
      prisma.preThesisApplication.groupBy.mockResolvedValue([
        { status: 'VERIFIED', _count: { status: 50 } },
        { status: 'INSTRUCTOR_ACCEPTED', _count: { status: 25 } },
      ]);
      prisma.thesis.groupBy.mockResolvedValue([
        {
          enrollmentStatus: 'PENDING_VERIFICATION',
          _count: { enrollmentStatus: 20 },
        },
        { enrollmentStatus: 'VERIFIED', _count: { enrollmentStatus: 10 } },
      ]);

      const result = await service.getStats('period-1');

      expect(result.stats.topics.total).toBe(100);
      expect(result.stats.applications.total).toBe(75);
      expect(result.stats.enrollments.total).toBe(30);
    });

    it('should call groupBy with correct filters', async () => {
      const period = makePeriod();
      prisma.period.findUnique.mockResolvedValue(period);
      prisma.preThesisTopic.groupBy.mockResolvedValue([]);
      prisma.preThesisApplication.groupBy.mockResolvedValue([]);
      prisma.thesis.groupBy.mockResolvedValue([]);

      await service.getStats('period-1');

      expect(prisma.preThesisTopic.groupBy).toHaveBeenCalledWith({
        by: ['status'],
        where: { periodId: 'period-1' },
        _count: { status: true },
      });
      expect(prisma.preThesisApplication.groupBy).toHaveBeenCalledWith({
        by: ['status'],
        where: { periodId: 'period-1' },
        _count: { status: true },
      });
      expect(prisma.thesis.groupBy).toHaveBeenCalledWith({
        by: ['enrollmentStatus'],
        where: { periodId: 'period-1' },
        _count: { enrollmentStatus: true },
      });
    });

    it('should throw NotFoundException when period does not exist', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.getStats('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
