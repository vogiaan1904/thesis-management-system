import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createPaginationMeta,
  getPaginationParams,
} from '../../common/utils/pagination.util';
import { CreatePreThesisTopicDto } from './dto/create-topic.dto';
import { UpdatePreThesisTopicDto } from './dto/update-topic.dto';
import { PreThesisTopicFilterDto } from './dto/topic-filter.dto';
import { Prisma, PeriodStatus, TopicType } from '@prisma/client';

@Injectable()
export class PreThesisTopicsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Auto-generate a unique topic code: {periodCode}-{TYPE}-{NNN}
   * e.g., HK12627-DATN-001
   */
  private async generateTopicCode(
    periodId: string,
    periodCode: string,
    topicType: TopicType,
  ): Promise<string> {
    const count = await this.prisma.preThesisTopic.count({
      where: { periodId, topicType },
    });

    const nextNumber = String(count + 1).padStart(3, '0');
    let topicCode = `${periodCode}-${topicType}-${nextNumber}`;

    // Handle edge case: if code already exists (e.g., after deletions), increment until unique
    let existing = await this.prisma.preThesisTopic.findUnique({
      where: { topicCode },
    });
    let attempt = count + 1;
    while (existing) {
      attempt++;
      topicCode = `${periodCode}-${topicType}-${String(attempt).padStart(3, '0')}`;
      existing = await this.prisma.preThesisTopic.findUnique({
        where: { topicCode },
      });
    }

    return topicCode;
  }

  async create(
    instructorId: string,
    createPreThesisTopicDto: CreatePreThesisTopicDto,
  ) {
    const {
      periodId,
      semester: providedSemester,
      topicCode: providedTopicCode,
      extraInstructors,
      ...restDto
    } = createPreThesisTopicDto;

    // Validate that the semester exists
    const semesterRecord = await this.prisma.period.findUnique({
      where: { id: periodId },
    });

    if (!semesterRecord) {
      throw new NotFoundException(`Semester with ID ${periodId} not found`);
    }

    // Validate semester is in PLANNING status (topics can only be created during planning)
    if (semesterRecord.status !== PeriodStatus.PLANNING) {
      throw new ForbiddenException(
        `Cannot create topics for semester "${semesterRecord.code}" - it is in ${semesterRecord.status} status. Topics can only be created during PLANNING phase.`,
      );
    }

    // Auto-generate topic code if not provided
    const topicCode =
      providedTopicCode?.trim() ||
      (await this.generateTopicCode(
        periodId,
        semesterRecord.code,
        restDto.topicType,
      ));

    // Check if topic code already exists
    const existingTopic = await this.prisma.preThesisTopic.findUnique({
      where: { topicCode },
    });

    if (existingTopic) {
      throw new ConflictException('Topic code already exists');
    }

    return this.prisma.preThesisTopic.create({
      data: {
        ...restDto,
        topicCode,
        periodId: periodId,
        instructorId,
        currentStudents: 0,
        extraInstructors: extraInstructors as unknown as Prisma.InputJsonValue,
      },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
          },
        },
        period: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
          },
        },
      },
    });
  }

  async findAll(filterDto: PreThesisTopicFilterDto) {
    const { topicType, status, search, periodId } = filterDto;

    const where: Prisma.PreThesisTopicWhereInput = {};

    // Support both semester code and periodId
    if (periodId) {
      where.periodId = periodId;
    }

    if (topicType) {
      where.topicType = topicType;
    }

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const { skip, take } = getPaginationParams(filterDto);

    const [topics, total] = await Promise.all([
      this.prisma.preThesisTopic.findMany({
        where,
        skip,
        take,
        include: {
          instructor: {
            select: {
              id: true,
              userId: true,
              fullName: true,
              email: true,
            },
          },
          period: {
            select: {
              id: true,
              code: true,
              name: true,
              status: true,
              registrationStartDate: true,
              registrationEndDate: true,
            },
          },
          template: {
            select: {
              id: true,
              title: true,
            },
          },
          _count: {
            select: {
              applications: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.preThesisTopic.count({ where }),
    ]);

    return {
      data: topics,
      meta: createPaginationMeta(total, filterDto),
    };
  }

  async findOne(id: string) {
    const topic = await this.prisma.preThesisTopic.findUnique({
      where: { id },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
          },
        },
        period: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            registrationStartDate: true,
            registrationEndDate: true,
          },
        },
        template: {
          select: {
            id: true,
            title: true,
          },
        },
        applications: {
          include: {
            student: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
                program: true,
              },
            },
          },
        },
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    return topic;
  }

  async findByInstructor(instructorId: string, periodId?: string) {
    const where: Prisma.PreThesisTopicWhereInput = { instructorId };

    if (periodId) {
      where.periodId = periodId;
    }

    return this.prisma.preThesisTopic.findMany({
      where,
      include: {
        period: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
          },
        },
        _count: {
          select: {
            applications: true,
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  async update(
    id: string,
    instructorId: string,
    updateTopicDto: UpdatePreThesisTopicDto,
  ) {
    const topic = await this.prisma.preThesisTopic.findUnique({
      where: { id },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    // Check if the instructor owns this topic
    if (topic.instructorId !== instructorId) {
      throw new ForbiddenException('You can only update your own topics');
    }

    // If updating topic code, check for conflicts
    if (
      updateTopicDto.topicCode &&
      updateTopicDto.topicCode !== topic.topicCode
    ) {
      const existingTopic = await this.prisma.preThesisTopic.findUnique({
        where: { topicCode: updateTopicDto.topicCode },
      });

      if (existingTopic) {
        throw new ConflictException('Topic code already exists');
      }
    }

    // Extract extraInstructors for special handling
    const { extraInstructors, ...restData } = updateTopicDto;

    return this.prisma.preThesisTopic.update({
      where: { id },
      data: {
        ...restData,
        ...(extraInstructors !== undefined && {
          extraInstructors: extraInstructors as unknown as Prisma.InputJsonValue,
        }),
      },
      include: {
        instructor: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  }

  async remove(id: string, instructorId: string) {
    const topic = await this.prisma.preThesisTopic.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            applications: true,
          },
        },
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    // Check if the instructor owns this topic
    if (topic.instructorId !== instructorId) {
      throw new ForbiddenException('You can only delete your own topics');
    }

    // Prevent deletion if there are applications
    if (topic._count.applications > 0) {
      throw new ForbiddenException(
        'Cannot delete topic with existing applications',
      );
    }

    await this.prisma.preThesisTopic.delete({
      where: { id },
    });

    return { message: 'Topic deleted successfully' };
  }
}
