import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { PreThesisTopicsService } from './pre-thesis-topics.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';

const OWNER = 'instructor-1';

describe('PreThesisTopicsService', () => {
  let service: PreThesisTopicsService;
  let prisma: MockPrismaService;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    prisma = createMockPrismaService();
    eventEmitter = { emit: jest.fn() };
    const module = await Test.createTestingModule({
      providers: [
        PreThesisTopicsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();
    service = module.get(PreThesisTopicsService);
  });

  const storedTopic = (overrides: Record<string, unknown> = {}) => {
    prisma.preThesisTopic.findUnique.mockResolvedValue({
      id: 'topic-1',
      topicCode: 'SEM1-2526-THESIS-001',
      title: 'Smart Campus',
      instructorId: OWNER,
      instructor: { id: OWNER, fullName: 'Dr. Owner' },
      status: 'ACTIVE',
      maxStudents: 3,
      currentStudents: 2,
      period: { id: 'period-1', status: 'PLANNING' },
      applications: [],
      _count: { applications: 0 },
      ...overrides,
    });
  };

  describe('create', () => {
    const dto = {
      periodId: 'period-1',
      topicType: 'THESIS' as const,
      title: 'Smart Campus',
      description: 'A topic',
      maxStudents: 2,
    };

    const setup = ({
      status = 'PLANNING',
      count = 0,
      takenCodes = [],
    } = {}) => {
      prisma.period.findUnique.mockResolvedValue({
        id: 'period-1',
        code: 'SEM1-2526',
        status,
      });
      prisma.preThesisTopic.count.mockResolvedValue(count);
      prisma.preThesisTopic.findUnique.mockImplementation(async ({ where }) =>
        takenCodes.includes(where.topicCode) ? { id: 'other' } : null,
      );
      prisma.preThesisTopic.create.mockImplementation(async ({ data }) => ({
        ...data,
        domains: (data.domains?.create ?? []).map(({ domainId }) => ({
          domain: { id: domainId },
        })),
      }));
    };

    it('should create an empty topic owned by the instructor with the next code', async () => {
      setup({ count: 4 });

      expect(await service.create(OWNER, dto)).toMatchObject({
        topicCode: 'SEM1-2526-THESIS-005',
        instructorId: OWNER,
        periodId: 'period-1',
        currentStudents: 0,
      });
    });

    it('should skip codes still in use after earlier topics were deleted', async () => {
      setup({
        count: 1,
        takenCodes: ['SEM1-2526-THESIS-002', 'SEM1-2526-THESIS-003'],
      });

      expect(await service.create(OWNER, dto)).toMatchObject({
        topicCode: 'SEM1-2526-THESIS-004',
      });
    });

    it.each([
      'REGISTRATION',
      'REVIEW',
      'VERIFICATION',
      'EXECUTION',
      'ARCHIVED',
    ])(
      'should refuse a new topic while the period is in %s',
      async (status) => {
        setup({ status });

        await expect(service.create(OWNER, dto)).rejects.toThrow(
          ForbiddenException,
        );
        expect(prisma.preThesisTopic.create).not.toHaveBeenCalled();
      },
    );

    it('should refuse an unknown period', async () => {
      prisma.period.findUnique.mockResolvedValue(null);

      await expect(service.create(OWNER, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should save the chosen domains', async () => {
      setup();
      prisma.domain.findMany.mockResolvedValue([{ id: 'ai' }, { id: 'iot' }]);

      const topic = await service.create(OWNER, {
        ...dto,
        domainIds: ['ai', 'iot'],
      });

      expect(topic.domains).toEqual([{ id: 'ai' }, { id: 'iot' }]);
    });

    it('should refuse an inactive or unknown domain', async () => {
      setup();
      prisma.domain.findMany.mockResolvedValue([{ id: 'ai' }]);

      await expect(
        service.create(OWNER, { ...dto, domainIds: ['ai', 'retired'] }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.preThesisTopic.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    beforeEach(() =>
      prisma.preThesisTopic.update.mockResolvedValue({ domains: [] }),
    );

    it('should save changes from the owner', async () => {
      storedTopic();

      await service.update('topic-1', OWNER, { title: 'New title' });

      expect(prisma.preThesisTopic.update.mock.calls[0][0]).toMatchObject({
        where: { id: 'topic-1' },
        data: { title: 'New title' },
      });
      expect(prisma.preThesisTopicDomain.deleteMany).not.toHaveBeenCalled();
    });

    it("should refuse to change another instructor's topic", async () => {
      storedTopic();

      await expect(
        service.update('topic-1', 'instructor-2', { title: 'New title' }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.preThesisTopic.update).not.toHaveBeenCalled();
    });

    it('should allow lowering the limit to the number of enrolled students', async () => {
      storedTopic({ currentStudents: 2 });

      await service.update('topic-1', OWNER, { maxStudents: 2 });

      expect(prisma.preThesisTopic.update.mock.calls[0][0].data).toEqual({
        maxStudents: 2,
      });
    });

    it.each([
      [
        'a limit below the number of enrolled students',
        { currentStudents: 2 },
        { maxStudents: 1 },
      ],
      [
        'any change in an archived period',
        { period: { id: 'period-1', status: 'ARCHIVED' } },
        { title: 'New title' },
      ],
    ])('should refuse %s', async (_reason, overrides, dto) => {
      storedTopic(overrides);

      await expect(service.update('topic-1', OWNER, dto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.preThesisTopic.update).not.toHaveBeenCalled();
    });

    it('should replace the domains when a new list is given', async () => {
      storedTopic();
      prisma.domain.findMany.mockResolvedValue([{ id: 'ai' }]);

      await service.update('topic-1', OWNER, { domainIds: ['ai'] });

      expect(prisma.preThesisTopicDomain.deleteMany).toHaveBeenCalledWith({
        where: { topicId: 'topic-1' },
      });
      expect(prisma.preThesisTopicDomain.createMany).toHaveBeenCalledWith({
        data: [{ topicId: 'topic-1', domainId: 'ai' }],
      });
    });
  });

  describe('remove', () => {
    it("should delete the owner's topic when nobody applied", async () => {
      storedTopic();

      await service.remove('topic-1', OWNER);

      expect(prisma.preThesisTopic.delete).toHaveBeenCalledWith({
        where: { id: 'topic-1' },
      });
    });

    it.each([
      ['it belongs to another instructor', 'instructor-2', 0],
      ['students have applied', OWNER, 1],
    ])(
      'should refuse to delete a topic when %s',
      async (_reason, instructorId, applications) => {
        storedTopic({ _count: { applications } });

        await expect(service.remove('topic-1', instructorId)).rejects.toThrow(
          ForbiddenException,
        );
        expect(prisma.preThesisTopic.delete).not.toHaveBeenCalled();
      },
    );
  });

  describe('adminUpdate', () => {
    beforeEach(() =>
      prisma.preThesisTopic.update.mockResolvedValue({ domains: [] }),
    );

    it('should allow lowering the limit to the number of enrolled students', async () => {
      storedTopic({ currentStudents: 2 });

      await service.adminUpdate('topic-1', { maxStudents: 2 });

      expect(prisma.preThesisTopic.update.mock.calls[0][0].data).toEqual({
        maxStudents: 2,
      });
    });

    it.each([
      ['below the number of enrolled students', { currentStudents: 2 }, 1],
      ['in an archived period', { period: { status: 'ARCHIVED' } }, 5],
    ])('should refuse a limit %s', async (_reason, overrides, maxStudents) => {
      storedTopic(overrides);

      await expect(
        service.adminUpdate('topic-1', { maxStudents }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.preThesisTopic.update).not.toHaveBeenCalled();
    });
  });

  describe('adminDeactivate', () => {
    it('should deactivate the topic and notify its instructor', async () => {
      storedTopic();

      await service.adminDeactivate('topic-1');

      expect(prisma.preThesisTopic.update.mock.calls[0][0]).toMatchObject({
        where: { id: 'topic-1' },
        data: { status: 'INACTIVE' },
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.TOPIC_DEACTIVATED,
        expect.objectContaining({ topicId: 'topic-1', instructorId: OWNER }),
      );
    });

    it('should refuse a topic that is already inactive', async () => {
      storedTopic({ status: 'INACTIVE' });

      await expect(service.adminDeactivate('topic-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('adminRemove', () => {
    it.each([
      'PENDING_INSTRUCTOR_REVIEW',
      'INSTRUCTOR_DENIED',
      'ADMIN_REVOKED',
    ])(
      'should delete a topic whose applications are only %s',
      async (status) => {
        storedTopic({ applications: [{ id: 'app-1', status }] });

        await service.adminRemove('topic-1');

        expect(prisma.preThesisTopic.delete).toHaveBeenCalledWith({
          where: { id: 'topic-1' },
        });
        expect(eventEmitter.emit).toHaveBeenCalledWith(
          NOTIFICATION_EVENTS.TOPIC_DELETED,
          expect.objectContaining({ instructorId: OWNER }),
        );
      },
    );

    it.each([
      'INSTRUCTOR_ACCEPTED',
      'VERIFIED',
      'INVALID_CREDITS',
      'NOT_ENROLLED_EDUSOFT',
      'PENDING_CREDIT_UPDATE',
    ])('should keep a topic that has an %s application', async (status) => {
      storedTopic({ applications: [{ id: 'app-1', status }] });

      await expect(service.adminRemove('topic-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.preThesisTopic.delete).not.toHaveBeenCalled();
    });
  });
});
