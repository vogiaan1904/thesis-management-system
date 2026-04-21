import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainsService } from './domains.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../test/helpers/prisma.mock';

describe('DomainsService', () => {
  let service: DomainsService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DomainsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
      ],
    }).compile();

    service = module.get<DomainsService>(DomainsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // create()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('create', () => {
    const dto = { name: 'AI & Machine Learning' };

    it('should create a domain when name is unique', async () => {
      prisma.domain.findUnique.mockResolvedValue(null);
      prisma.domain.create.mockResolvedValue({
        id: 'd1',
        ...dto,
        isActive: true,
      });

      const result = await service.create(dto);

      expect(prisma.domain.findUnique).toHaveBeenCalledWith({
        where: { name: dto.name },
      });
      expect(prisma.domain.create).toHaveBeenCalledWith({ data: dto });
      expect(result.name).toBe(dto.name);
    });

    it('should throw ConflictException when name already exists', async () => {
      prisma.domain.findUnique.mockResolvedValue({
        id: 'existing',
        name: dto.name,
      });

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
      expect(prisma.domain.create).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // findAll()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('findAll', () => {
    const domains = [
      { id: 'd1', name: 'AI', isActive: true, _count: { instructors: 3 } },
      { id: 'd2', name: 'SE', isActive: true, _count: { instructors: 1 } },
    ];

    it('should return only active domains by default', async () => {
      prisma.domain.findMany.mockResolvedValue(domains);
      prisma.domain.count.mockResolvedValue(2);

      const result = await service.findAll();

      expect(prisma.domain.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { isActive: true } }),
      );
      expect(result.data).toHaveLength(2);
      expect(result.meta).toBeDefined();
    });

    it('should return all domains when includeInactive is true', async () => {
      prisma.domain.findMany.mockResolvedValue(domains);
      prisma.domain.count.mockResolvedValue(2);

      await service.findAll({ includeInactive: true } as any);

      expect(prisma.domain.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: {} }),
      );
    });

    it('should filter by search term', async () => {
      prisma.domain.findMany.mockResolvedValue([domains[0]]);
      prisma.domain.count.mockResolvedValue(1);

      await service.findAll({ search: 'AI', includeInactive: true } as any);

      expect(prisma.domain.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { name: { contains: 'AI', mode: 'insensitive' } },
        }),
      );
    });

    it('should filter by status', async () => {
      prisma.domain.findMany.mockResolvedValue(domains);
      prisma.domain.count.mockResolvedValue(2);

      await service.findAll({ status: 'active' } as any);

      expect(prisma.domain.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { isActive: true } }),
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // findOne()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('findOne', () => {
    it('should return domain with instructors', async () => {
      const domain = { id: 'd1', name: 'AI', instructors: [] };
      prisma.domain.findUnique.mockResolvedValue(domain);

      const result = await service.findOne('d1');

      expect(result).toEqual(domain);
    });

    it('should throw NotFoundException when domain not found', async () => {
      prisma.domain.findUnique.mockResolvedValue(null);

      await expect(service.findOne('invalid')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // update()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('update', () => {
    it('should update domain when no name conflict', async () => {
      prisma.domain.findUnique.mockResolvedValue({
        id: 'd1',
        name: 'Old Name',
        instructors: [],
      });
      prisma.domain.findFirst.mockResolvedValue(null);
      prisma.domain.update.mockResolvedValue({ id: 'd1', name: 'New Name' });

      const result = await service.update('d1', { name: 'New Name' });

      expect(result.name).toBe('New Name');
    });

    it('should throw ConflictException when new name already exists', async () => {
      prisma.domain.findUnique.mockResolvedValue({
        id: 'd1',
        name: 'Old',
        instructors: [],
      });
      prisma.domain.findFirst.mockResolvedValue({ id: 'd2', name: 'Taken' });

      await expect(service.update('d1', { name: 'Taken' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('should throw NotFoundException for non-existent domain', async () => {
      prisma.domain.findUnique.mockResolvedValue(null);

      await expect(service.update('invalid', { name: 'X' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // remove()
  // ═══════════════════════════════════════════════════════════════════════════

  describe('remove', () => {
    it('should soft-delete by setting isActive to false', async () => {
      prisma.domain.findUnique.mockResolvedValue({
        id: 'd1',
        name: 'AI',
        instructors: [],
      });
      prisma.domain.update.mockResolvedValue({ id: 'd1', isActive: false });

      const result = await service.remove('d1');

      expect(prisma.domain.update).toHaveBeenCalledWith({
        where: { id: 'd1' },
        data: { isActive: false },
      });
      expect(result.isActive).toBe(false);
    });

    it('should throw NotFoundException for non-existent domain', async () => {
      prisma.domain.findUnique.mockResolvedValue(null);

      await expect(service.remove('invalid')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
