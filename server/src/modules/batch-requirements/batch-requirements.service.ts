import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CreateBatchRequirementDto } from './dto/create-batch-requirement.dto';
import { UpdateBatchRequirementDto } from './dto/update-batch-requirement.dto';
import { FilterBatchRequirementsDto } from './dto/filter-batch-requirements.dto';

@Injectable()
export class BatchRequirementsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateBatchRequirementDto, createdBy: string) {
    // Check if requirement already exists
    const existing = await this.prisma.batchCreditRequirement.findUnique({
      where: {
        batchYear_major: {
          batchYear: dto.batchYear,
          major: dto.major,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Batch credit requirement already exists for ${dto.major} batch ${dto.batchYear}`,
      );
    }

    // Validate that totalRequiredCredits > thesisCourseCredits
    const thesisCourseCredits = dto.thesisCourseCredits ?? 10;
    if (dto.totalRequiredCredits <= thesisCourseCredits) {
      throw new BadRequestException(
        `Total required credits (${dto.totalRequiredCredits}) must be greater than thesis course credits (${thesisCourseCredits})`,
      );
    }

    return this.prisma.batchCreditRequirement.create({
      data: {
        ...dto,
        createdBy,
      },
    });
  }

  async findAll(filters?: FilterBatchRequirementsDto) {
    return this.prisma.batchCreditRequirement.findMany({
      where: {
        ...(filters?.batchYear && { batchYear: filters.batchYear }),
        ...(filters?.major && { major: filters.major }),
      },
      orderBy: [{ batchYear: 'desc' }, { major: 'asc' }],
    });
  }

  async findOne(id: string) {
    const requirement = await this.prisma.batchCreditRequirement.findUnique({
      where: { id },
    });

    if (!requirement) {
      throw new NotFoundException(
        `Batch credit requirement with ID ${id} not found`,
      );
    }

    return requirement;
  }

  async lookup(batchYear: number, major: string, program: string) {
    const requirement = await this.prisma.batchCreditRequirement.findUnique({
      where: {
        batchYear_major: {
          batchYear,
          major,
        },
      },
    });

    if (!requirement) {
      throw new NotFoundException(
        `No credit requirement found for ${major} ${program} batch ${batchYear}`,
      );
    }

    return requirement;
  }

  async update(id: string, dto: UpdateBatchRequirementDto) {
    // Check if requirement exists
    await this.findOne(id);

    // If updating core fields, check for conflicts
    if (dto.batchYear || dto.major) {
      const current = await this.prisma.batchCreditRequirement.findUnique({
        where: { id },
      });

      const newBatchYear = dto.batchYear ?? current.batchYear;
      const newMajor = dto.major ?? current.major;

      // Check if new combination already exists (excluding current record)
      const existing = await this.prisma.batchCreditRequirement.findUnique({
        where: {
          batchYear_major: {
            batchYear: newBatchYear,
            major: newMajor,
          },
        },
      });

      if (existing && existing.id !== id) {
        throw new ConflictException(
          `Batch credit requirement already exists for ${newMajor} batch ${newBatchYear}`,
        );
      }
    }

    // Validate credits if provided
    if (dto.totalRequiredCredits || dto.thesisCourseCredits) {
      const current = await this.prisma.batchCreditRequirement.findUnique({
        where: { id },
      });

      const totalCredits =
        dto.totalRequiredCredits ?? current.totalRequiredCredits;
      const thesisCredits =
        dto.thesisCourseCredits ?? current.thesisCourseCredits;

      if (totalCredits <= thesisCredits) {
        throw new BadRequestException(
          `Total required credits (${totalCredits}) must be greater than thesis course credits (${thesisCredits})`,
        );
      }
    }

    return this.prisma.batchCreditRequirement.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    // Check if requirement exists
    await this.findOne(id);

    return this.prisma.batchCreditRequirement.delete({
      where: { id },
    });
  }
}
