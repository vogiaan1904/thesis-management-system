import { Test, TestingModule } from '@nestjs/testing';
import { ReportsService } from './reports.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';

describe('ReportsService', () => {
  let service: ReportsService;
  let prisma: ReturnType<typeof createMockPrismaService>;

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [ReportsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getSummary', () => {
    it('should aggregate topic, thesis, and user counts', async () => {
      // counts are consumed positionally by Promise.all in the service
      prisma.preThesisTopic.count
        .mockResolvedValueOnce(10) // total topics
        .mockResolvedValueOnce(6) // active
        .mockResolvedValueOnce(4); // full
      prisma.thesis.count
        .mockResolvedValueOnce(8) // total theses
        .mockResolvedValueOnce(5) // in progress
        .mockResolvedValueOnce(3); // completed
      prisma.user.count
        .mockResolvedValueOnce(100) // students
        .mockResolvedValueOnce(12); // instructors

      const result = await service.getSummary();

      expect(result).toEqual({
        topics: { total: 10, active: 6, full: 4 },
        theses: { total: 8, inProgress: 5, completed: 3 },
        users: { students: 100, instructors: 12 },
      });
    });
  });

  describe('getInstructorLoad', () => {
    it('should aggregate load with a single topics query (no N+1)', async () => {
      prisma.user.findMany.mockResolvedValue([
        { id: 'i1', userId: 'INST1', fullName: 'Alice', email: 'a@x.edu' },
        { id: 'i2', userId: 'INST2', fullName: 'Bob', email: 'b@x.edu' },
      ]);
      prisma.preThesisTopic.findMany.mockResolvedValue([
        {
          id: 't1',
          topicCode: 'C1',
          title: 'Topic 1',
          maxStudents: 2,
          currentStudents: 1,
          status: 'ACTIVE',
          instructorId: 'i1',
        },
        {
          id: 't2',
          topicCode: 'C2',
          title: 'Topic 2',
          maxStudents: 3,
          currentStudents: 3,
          status: 'FULL',
          instructorId: 'i1',
        },
        {
          id: 't3',
          topicCode: 'C3',
          title: 'Topic 3',
          maxStudents: 1,
          currentStudents: 0,
          status: 'ACTIVE',
          instructorId: 'i2',
        },
      ]);

      const result = await service.getInstructorLoad();

      // One query for all instructors' topics — not one per instructor.
      expect(prisma.preThesisTopic.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.preThesisTopic.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { instructorId: { in: ['i1', 'i2'] } },
        }),
      );

      expect(result).toHaveLength(2);

      // Instructor 1: two topics, slots summed correctly.
      expect(result[0].topicsCount).toBe(2);
      expect(result[0].totalSlots).toBe(5);
      expect(result[0].occupiedSlots).toBe(4);

      // Output topic shape must NOT leak the grouping key.
      expect(result[0].topics[0]).not.toHaveProperty('instructorId');
      expect(result[0].topics[0]).toEqual({
        id: 't1',
        topicCode: 'C1',
        title: 'Topic 1',
        maxStudents: 2,
        currentStudents: 1,
        status: 'ACTIVE',
      });

      // Instructor 2: one topic.
      expect(result[1].topicsCount).toBe(1);
      expect(result[1].totalSlots).toBe(1);
      expect(result[1].occupiedSlots).toBe(0);
    });

    it('should return empty topics for an instructor with no topics', async () => {
      prisma.user.findMany.mockResolvedValue([
        { id: 'i1', userId: 'INST1', fullName: 'Alice', email: 'a@x.edu' },
      ]);
      prisma.preThesisTopic.findMany.mockResolvedValue([]);

      const result = await service.getInstructorLoad();

      expect(result).toHaveLength(1);
      expect(result[0].topicsCount).toBe(0);
      expect(result[0].totalSlots).toBe(0);
      expect(result[0].occupiedSlots).toBe(0);
      expect(result[0].topics).toEqual([]);
    });
  });
});
