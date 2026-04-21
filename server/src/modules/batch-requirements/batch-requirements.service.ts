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

  private static readonly ALL_MAJORS = ['CE', 'CS', 'DS', 'IT', 'NE'];

  private static readonly DEFAULT_CREDITS: Record<
    string,
    { totalRequiredCredits: number }
  > = {
    CE: { totalRequiredCredits: 126 },
    CS: { totalRequiredCredits: 126 },
    DS: { totalRequiredCredits: 126 },
    IT: { totalRequiredCredits: 126 },
    NE: { totalRequiredCredits: 126 },
  };

  async create(dto: CreateBatchRequirementDto, createdBy: string) {
    // Check if requirement already exists for this batch year and major
    const existing = await this.prisma.batchCreditRequirement.findFirst({
      where: {
        batchYear: dto.batchYear,
        major: dto.major,
      },
    });

    if (existing) {
      throw new ConflictException(
        `Batch credit requirement already exists for ${dto.major} batch ${dto.batchYear}`,
      );
    }

    return this.prisma.batchCreditRequirement.create({
      data: {
        batchYear: dto.batchYear,
        major: dto.major,
        totalRequiredCredits:
          dto.totalRequiredCredits ??
          BatchRequirementsService.DEFAULT_CREDITS[dto.major]
            ?.totalRequiredCredits ??
          126,
        thesisCourseCredits: dto.thesisCourseCredits ?? 10,
        minimumPercentage: dto.minimumPercentage ?? 0.9,
        curriculumVersion: dto.curriculumVersion,
        notes: dto.notes,
        createdBy,
      },
    });
  }

  async createBatch(batchYear: number, createdBy: string) {
    // Check if any requirements already exist for this batch year
    const existing = await this.prisma.batchCreditRequirement.findMany({
      where: { batchYear },
      select: { major: true },
    });

    if (existing.length > 0) {
      const existingMajors = existing.map((e) => e.major).join(', ');
      throw new ConflictException(
        `Batch credit requirements already exist for batch ${batchYear} (majors: ${existingMajors}). Delete the existing batch first.`,
      );
    }

    const data = BatchRequirementsService.ALL_MAJORS.map((major) => ({
      batchYear,
      major,
      totalRequiredCredits:
        BatchRequirementsService.DEFAULT_CREDITS[major].totalRequiredCredits,
      thesisCourseCredits: 10,
      minimumPercentage: 0.9,
      createdBy,
    }));

    await this.prisma.batchCreditRequirement.createMany({ data });

    return this.prisma.batchCreditRequirement.findMany({
      where: { batchYear },
      orderBy: { major: 'asc' },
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

  private async findOne(id: string) {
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

  async update(id: string, dto: UpdateBatchRequirementDto) {
    // Check if requirement exists
    await this.findOne(id);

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

  async removeBatch(batchYear: number) {
    const result = await this.prisma.batchCreditRequirement.deleteMany({
      where: { batchYear },
    });

    if (result.count === 0) {
      throw new NotFoundException(
        `No batch credit requirements found for batch ${batchYear}`,
      );
    }

    return { deleted: result.count, batchYear };
  }
}
