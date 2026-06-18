import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AiDomainClassifierService } from './ai-domain-classifier.service';
import { AiService } from './ai.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

describe('AiDomainClassifierService', () => {
  let service: AiDomainClassifierService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  let aiService: { isConfigured: boolean; generateContent: jest.Mock };
  let eventEmitter: { emit: jest.Mock };

  const mockGroups = [
    {
      id: 'g1',
      name: 'Artificial Intelligence',
      members: [
        { domain: { name: 'Machine Learning' } },
        { domain: { name: 'Deep Learning' } },
      ],
    },
    {
      id: 'g2',
      name: 'Distributed Systems',
      members: [
        { domain: { name: 'Cloud Computing' } },
        { domain: { name: 'Edge Computing' } },
      ],
    },
  ];

  beforeEach(async () => {
    prisma = createMockPrismaService();
    aiService = {
      isConfigured: true,
      generateContent: jest.fn(),
    };
    eventEmitter = { emit: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiDomainClassifierService,
        { provide: PrismaService, useValue: prisma },
        { provide: AiService, useValue: aiService },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get<AiDomainClassifierService>(AiDomainClassifierService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('classifyPendingDomains', () => {
    it('should return empty array when AI is not configured', async () => {
      aiService.isConfigured = false;

      const result = await service.classifyPendingDomains();

      expect(result).toEqual([]);
      expect(prisma.domain.findMany).not.toHaveBeenCalled();
    });

    it('should return empty array when no pending domains', async () => {
      prisma.domain.findMany.mockResolvedValue([]);

      const result = await service.classifyPendingDomains();

      expect(result).toEqual([]);
      expect(prisma.domainGroup.findMany).not.toHaveBeenCalled();
    });

    it('should return empty array when no domain groups exist', async () => {
      prisma.domain.findMany.mockResolvedValue([
        { id: 'd1', name: 'Federated Learning' },
      ]);
      prisma.domainGroup.findMany.mockResolvedValue([]);

      const result = await service.classifyPendingDomains();

      expect(result).toEqual([]);
    });

    it('should classify a domain into matching groups', async () => {
      prisma.domain.findMany.mockResolvedValue([
        { id: 'd1', name: 'Federated Learning' },
      ]);
      prisma.domainGroup.findMany.mockResolvedValue(mockGroups);
      aiService.generateContent.mockResolvedValue('["g1", "g2"]');
      prisma.domainGroupMember.createMany.mockResolvedValue({ count: 2 });
      prisma.domain.update.mockResolvedValue({});

      const result = await service.classifyPendingDomains();

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        domainId: 'd1',
        domainName: 'Federated Learning',
        assignedGroups: ['Artificial Intelligence', 'Distributed Systems'],
        skipped: false,
      });

      // Should create group memberships
      expect(prisma.domainGroupMember.createMany).toHaveBeenCalledWith({
        data: [
          { groupId: 'g1', domainId: 'd1' },
          { groupId: 'g2', domainId: 'd1' },
        ],
        skipDuplicates: true,
      });

      // Should clear the flag
      expect(prisma.domain.update).toHaveBeenCalledWith({
        where: { id: 'd1' },
        data: { needsGroupClassification: false },
      });

      // Should emit notification
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        NOTIFICATION_EVENTS.DOMAIN_AUTO_CLASSIFIED,
        expect.objectContaining({
          domainId: 'd1',
          domainName: 'Federated Learning',
          groupNames: ['Artificial Intelligence', 'Distributed Systems'],
          groupCount: 2,
        }),
      );
    });

    it('should persist memberships and clear the flag inside a single transaction', async () => {
      prisma.domain.findMany.mockResolvedValue([
        { id: 'd1', name: 'Federated Learning' },
      ]);
      prisma.domainGroup.findMany.mockResolvedValue(mockGroups);
      aiService.generateContent.mockResolvedValue('["g1", "g2"]');
      prisma.domainGroupMember.createMany.mockResolvedValue({ count: 2 });
      prisma.domain.update.mockResolvedValue({});

      await service.classifyPendingDomains();

      // Both writes must run in one interactive transaction so a crash between
      // them can't leave the domain flagged-but-already-classified.
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function));
    });

    it('should handle AI returning empty array', async () => {
      prisma.domain.findMany.mockResolvedValue([
        { id: 'd1', name: 'Obscure Topic' },
      ]);
      prisma.domainGroup.findMany.mockResolvedValue(mockGroups);
      aiService.generateContent.mockResolvedValue('[]');
      prisma.domain.update.mockResolvedValue({});

      const result = await service.classifyPendingDomains();

      expect(result[0].assignedGroups).toEqual([]);
      expect(result[0].skipped).toBe(false);

      // Should NOT create any memberships
      expect(prisma.domainGroupMember.createMany).not.toHaveBeenCalled();

      // Should still clear the flag
      expect(prisma.domain.update).toHaveBeenCalledWith({
        where: { id: 'd1' },
        data: { needsGroupClassification: false },
      });
    });

    it('should skip domain when AI call returns null', async () => {
      prisma.domain.findMany.mockResolvedValue([
        { id: 'd1', name: 'Federated Learning' },
      ]);
      prisma.domainGroup.findMany.mockResolvedValue(mockGroups);
      aiService.generateContent.mockResolvedValue(null);

      const result = await service.classifyPendingDomains();

      expect(result[0]).toEqual({
        domainId: 'd1',
        domainName: 'Federated Learning',
        assignedGroups: [],
        skipped: true,
        error: 'AI call failed',
      });

      // Should NOT update anything
      expect(prisma.domainGroupMember.createMany).not.toHaveBeenCalled();
      expect(prisma.domain.update).not.toHaveBeenCalled();
    });

    it('should skip domain when AI returns invalid JSON', async () => {
      prisma.domain.findMany.mockResolvedValue([
        { id: 'd1', name: 'Test Domain' },
      ]);
      prisma.domainGroup.findMany.mockResolvedValue(mockGroups);
      aiService.generateContent.mockResolvedValue('not valid json');

      const result = await service.classifyPendingDomains();

      expect(result[0].skipped).toBe(true);
      expect(result[0].error).toBe('Invalid AI response format');
      expect(prisma.domain.update).not.toHaveBeenCalled();
    });

    it('should filter out invalid group IDs from AI response', async () => {
      prisma.domain.findMany.mockResolvedValue([
        { id: 'd1', name: 'Test Domain' },
      ]);
      prisma.domainGroup.findMany.mockResolvedValue(mockGroups);
      // AI returns one valid and one invalid group ID
      aiService.generateContent.mockResolvedValue('["g1", "invalid-id"]');
      prisma.domainGroupMember.createMany.mockResolvedValue({ count: 1 });
      prisma.domain.update.mockResolvedValue({});

      const result = await service.classifyPendingDomains();

      expect(result[0].assignedGroups).toEqual(['Artificial Intelligence']);
      expect(prisma.domainGroupMember.createMany).toHaveBeenCalledWith({
        data: [{ groupId: 'g1', domainId: 'd1' }],
        skipDuplicates: true,
      });
    });

    it('should process multiple pending domains', async () => {
      prisma.domain.findMany.mockResolvedValue([
        { id: 'd1', name: 'Domain A' },
        { id: 'd2', name: 'Domain B' },
      ]);
      prisma.domainGroup.findMany.mockResolvedValue(mockGroups);
      aiService.generateContent
        .mockResolvedValueOnce('["g1"]')
        .mockResolvedValueOnce('["g2"]');
      prisma.domainGroupMember.createMany.mockResolvedValue({ count: 1 });
      prisma.domain.update.mockResolvedValue({});

      const result = await service.classifyPendingDomains();

      expect(result).toHaveLength(2);
      expect(result[0].assignedGroups).toEqual(['Artificial Intelligence']);
      expect(result[1].assignedGroups).toEqual(['Distributed Systems']);
      expect(aiService.generateContent).toHaveBeenCalledTimes(2);
    });

    it('should filter out non-string values from AI response', async () => {
      prisma.domain.findMany.mockResolvedValue([{ id: 'd1', name: 'Test' }]);
      prisma.domainGroup.findMany.mockResolvedValue(mockGroups);
      aiService.generateContent.mockResolvedValue('["g1", 123, null, true]');
      prisma.domainGroupMember.createMany.mockResolvedValue({ count: 1 });
      prisma.domain.update.mockResolvedValue({});

      const result = await service.classifyPendingDomains();

      expect(result[0].assignedGroups).toEqual(['Artificial Intelligence']);
    });
  });
});
