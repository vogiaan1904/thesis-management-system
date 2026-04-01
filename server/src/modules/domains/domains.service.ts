import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CreateDomainDto } from './dto/create-domain.dto';
import { UpdateDomainDto } from './dto/update-domain.dto';

@Injectable()
export class DomainsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateDomainDto) {
    const existing = await this.prisma.domain.findUnique({
      where: { name: dto.name },
    });

    if (existing) {
      throw new ConflictException(`Domain "${dto.name}" already exists`);
    }

    return this.prisma.domain.create({
      data: dto,
    });
  }

  async findAll(includeInactive = false, search?: string) {
    const where: any = includeInactive ? {} : { isActive: true };

    if (search) {
      where.name = { contains: search, mode: 'insensitive' };
    }

    return this.prisma.domain.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { instructors: true },
        },
      },
      ...(search ? { take: 20 } : {}),
    });
  }

  async findOne(id: string) {
    const domain = await this.prisma.domain.findUnique({
      where: { id },
      include: {
        instructors: {
          include: {
            instructor: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
                academicTitle: true,
              },
            },
          },
        },
      },
    });

    if (!domain) {
      throw new NotFoundException(`Domain with ID ${id} not found`);
    }

    return domain;
  }

  async update(id: string, dto: UpdateDomainDto) {
    await this.findOne(id);

    if (dto.name) {
      const existing = await this.prisma.domain.findFirst({
        where: { name: dto.name, NOT: { id } },
      });
      if (existing) {
        throw new ConflictException(`Domain "${dto.name}" already exists`);
      }
    }

    return this.prisma.domain.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    // Soft delete — set isActive to false
    return this.prisma.domain.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
