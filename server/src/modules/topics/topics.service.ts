import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CreateTopicDto } from './dto/create-topic.dto';
import { UpdateTopicDto } from './dto/update-topic.dto';
import { TopicFilterDto } from './dto/topic-filter.dto';
import { Prisma, PeriodStatus } from '@prisma/client';

@Injectable()
export class TopicsService {
  constructor(private prisma: PrismaService) {}

  async create(instructorId: string, createTopicDto: CreateTopicDto) {
    const {
      periodId,
      semester: providedSemester,
      extraInstructors,
      ...restDto
    } = createTopicDto;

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

    // Check if topic code already exists
    const existingTopic = await this.prisma.topic.findUnique({
      where: { topicCode: createTopicDto.topicCode },
    });

    if (existingTopic) {
      throw new ConflictException('Topic code already exists');
    }

    // Auto-populate the legacy semester field from Semester.code if not provided
    const semesterCode = providedSemester || semesterRecord.code;

    return this.prisma.topic.create({
      data: {
        ...restDto,
        semester: semesterCode,
        periodId: periodId,
        instructorId,
        currentStudents: 0,
        extraInstructors: extraInstructors as any, // Prisma Json field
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
        periodRef: {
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

  async findAll(filterDto: TopicFilterDto) {
    const { page, limit, semester, topicType, status, search, programType } =
      filterDto;
    const periodId = (filterDto as any).periodId;

    const where: Prisma.TopicWhereInput = {};

    // Support both semester code and periodId
    if (periodId) {
      where.periodId = periodId;
    } else if (semester) {
      where.semester = semester;
    }

    if (topicType) {
      where.topicType = topicType;
    }

    if (status) {
      where.status = status;
    }

    if (programType) {
      where.programTypes = {
        has: programType,
      };
    }

    if (search) {
      where.OR = [
        { titleVn: { contains: search, mode: 'insensitive' } },
        { titleEn: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [topics, total] = await Promise.all([
      this.prisma.topic.findMany({
        where,
        skip: filterDto.skip,
        take: limit,
        include: {
          instructor: {
            select: {
              id: true,
              userId: true,
              fullName: true,
              email: true,
            },
          },
          periodRef: {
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
              titleVn: true,
            },
          },
          _count: {
            select: {
              registrations: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.topic.count({ where }),
    ]);

    return {
      data: topics,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const topic = await this.prisma.topic.findUnique({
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
        periodRef: {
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
            titleVn: true,
          },
        },
        registrations: {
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
    const where: Prisma.TopicWhereInput = { instructorId };

    if (periodId) {
      where.periodId = periodId;
    }

    return this.prisma.topic.findMany({
      where,
      include: {
        periodRef: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
          },
        },
        _count: {
          select: {
            registrations: true,
          },
        },
      },
      orderBy: [{ semester: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async update(
    id: string,
    instructorId: string,
    updateTopicDto: UpdateTopicDto,
  ) {
    const topic = await this.prisma.topic.findUnique({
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
      const existingTopic = await this.prisma.topic.findUnique({
        where: { topicCode: updateTopicDto.topicCode },
      });

      if (existingTopic) {
        throw new ConflictException('Topic code already exists');
      }
    }

    // Extract extraInstructors for special handling
    const { extraInstructors, ...restData } = updateTopicDto;

    return this.prisma.topic.update({
      where: { id },
      data: {
        ...restData,
        ...(extraInstructors !== undefined && {
          extraInstructors: extraInstructors as any,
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
    const topic = await this.prisma.topic.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            registrations: true,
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

    // Prevent deletion if there are registrations
    if (topic._count.registrations > 0) {
      throw new ForbiddenException(
        'Cannot delete topic with existing registrations',
      );
    }

    await this.prisma.topic.delete({
      where: { id },
    });

    return { message: 'Topic deleted successfully' };
  }
}
