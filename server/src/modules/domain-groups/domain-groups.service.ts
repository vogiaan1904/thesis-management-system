import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CreateDomainGroupDto } from './dto/create-domain-group.dto';
import { UpdateDomainGroupDto } from './dto/update-domain-group.dto';
import { DomainGroupFilterDto } from './dto/domain-group-filter.dto';
import {
  getPaginationParams,
  createPaginationMeta,
  getSortParams,
} from '../../common/utils/pagination.util';

@Injectable()
export class DomainGroupsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateDomainGroupDto) {
    const existing = await this.prisma.domainGroup.findUnique({
      where: { name: dto.name },
    });
    if (existing) {
      throw new ConflictException(`Domain group "${dto.name}" already exists`);
    }

    return this.prisma.domainGroup.create({
      data: {
        name: dto.name,
        description: dto.description,
        members: dto.domainIds?.length
          ? {
              create: dto.domainIds.map((domainId) => ({ domainId })),
            }
          : undefined,
      },
      include: {
        _count: { select: { members: true } },
      },
    });
  }

  async findAll(filterDto?: DomainGroupFilterDto) {
    const where: any = {};

    if (filterDto?.search) {
      where.name = { contains: filterDto.search, mode: 'insensitive' };
    }

    const { skip, take } = getPaginationParams(filterDto);
    const orderBy = getSortParams(
      filterDto,
      ['name', 'createdAt'],
      'name',
      'asc',
    );

    const [data, total] = await Promise.all([
      this.prisma.domainGroup.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          _count: { select: { members: true } },
        },
      }),
      this.prisma.domainGroup.count({ where }),
    ]);

    return {
      data,
      meta: createPaginationMeta(total, filterDto),
    };
  }

  async findOne(id: string) {
    const group = await this.prisma.domainGroup.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            domain: { select: { id: true, name: true, isActive: true } },
          },
          orderBy: { domain: { name: 'asc' } },
        },
      },
    });

    if (!group) {
      throw new NotFoundException(`Domain group with ID ${id} not found`);
    }

    return group;
  }

  async update(id: string, dto: UpdateDomainGroupDto) {
    await this.findOne(id);

    if (dto.name) {
      const existing = await this.prisma.domainGroup.findFirst({
        where: { name: dto.name, NOT: { id } },
      });
      if (existing) {
        throw new ConflictException(
          `Domain group "${dto.name}" already exists`,
        );
      }
    }

    // If domainIds provided, replace all memberships
    if (dto.domainIds) {
      await this.prisma.$transaction([
        this.prisma.domainGroupMember.deleteMany({ where: { groupId: id } }),
        this.prisma.domainGroupMember.createMany({
          data: dto.domainIds.map((domainId) => ({ groupId: id, domainId })),
        }),
        this.prisma.domainGroup.update({
          where: { id },
          data: {
            name: dto.name,
            description: dto.description,
          },
        }),
        // Clear AI classification flag for manually assigned domains
        this.prisma.domain.updateMany({
          where: { id: { in: dto.domainIds }, needsGroupClassification: true },
          data: { needsGroupClassification: false },
        }),
      ]);
    } else {
      await this.prisma.domainGroup.update({
        where: { id },
        data: {
          name: dto.name,
          description: dto.description,
        },
      });
    }

    return this.findOne(id);
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.domainGroup.delete({ where: { id } });
  }

  async addDomains(groupId: string, domainIds: string[]) {
    await this.findOne(groupId);

    const data = domainIds.map((domainId) => ({ groupId, domainId }));
    await this.prisma.domainGroupMember.createMany({
      data,
      skipDuplicates: true,
    });

    // Clear AI classification flag for manually assigned domains
    await this.prisma.domain.updateMany({
      where: { id: { in: domainIds }, needsGroupClassification: true },
      data: { needsGroupClassification: false },
    });

    return this.findOne(groupId);
  }

  async removeDomains(groupId: string, domainIds: string[]) {
    await this.findOne(groupId);

    await this.prisma.domainGroupMember.deleteMany({
      where: {
        groupId,
        domainId: { in: domainIds },
      },
    });

    return this.findOne(groupId);
  }
}
