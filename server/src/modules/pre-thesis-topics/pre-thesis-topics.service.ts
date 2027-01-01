import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  createPaginationMeta,
  getPaginationParams,
  getSortParams,
} from '../../common/utils/pagination.util';
import { assertPeriodStatus } from '../../common/utils/period-status.util';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type {
  TopicDeactivatedEvent,
  TopicDeletedEvent,
} from '../notifications/notification-events';
import { CreatePreThesisTopicDto } from './dto/create-topic.dto';
import { UpdatePreThesisTopicDto } from './dto/update-topic.dto';
import { PreThesisTopicFilterDto } from './dto/topic-filter.dto';
import { AdminTopicFilterDto } from './dto/admin-topic-filter.dto';
import { AdminUpdateTopicDto } from './dto/admin-update-topic.dto';
import {
  Prisma,
  PeriodStatus,
  TopicType,
  TopicStatus,
  PreThesisApplicationStatus,
} from '@prisma/client';

@Injectable()
export class PreThesisTopicsService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  /**
   * Auto-generate a unique topic code: {periodCode}-{TYPE}-{NNN}
   * e.g., SEM1-2627-DATN-001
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
    const { periodId, semester, extraInstructors, domainIds, ...restDto } =
      createPreThesisTopicDto;

    void semester;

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

    // Always auto-generate topic code
    const topicCode = await this.generateTopicCode(
      periodId,
      semesterRecord.code,
      restDto.topicType,
    );

    // Check if topic code already exists
    const existingTopic = await this.prisma.preThesisTopic.findUnique({
      where: { topicCode },
    });

    if (existingTopic) {
      throw new ConflictException('Topic code already exists');
    }

    // Validate domain IDs if provided
    if (domainIds?.length) {
      const validDomains = await this.prisma.domain.findMany({
        where: { id: { in: domainIds }, isActive: true },
        select: { id: true },
      });
      if (validDomains.length !== domainIds.length) {
        throw new BadRequestException(
          'One or more domain IDs are invalid or inactive',
        );
      }
    }

    const topic = await this.prisma.preThesisTopic.create({
      data: {
        ...restDto,
        topicCode,
        periodId: periodId,
        instructorId,
        currentStudents: 0,
        extraInstructors: extraInstructors as unknown as Prisma.InputJsonValue,
        ...(domainIds?.length && {
          domains: {
            create: domainIds.map((domainId) => ({ domainId })),
          },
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
        period: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
          },
        },
        domains: {
          include: { domain: { select: { id: true, name: true } } },
        },
      },
    });

    return {
      ...topic,
      domains: topic.domains.map((d) => d.domain),
    };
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
          domains: {
            include: { domain: { select: { id: true, name: true } } },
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
      data: topics.map((t) => ({
        ...t,
        domains: t.domains.map((d) => d.domain),
      })),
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
        domains: {
          include: { domain: { select: { id: true, name: true } } },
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

    return {
      ...topic,
      domains: topic.domains.map((d) => d.domain),
    };
  }

  async findByInstructor(instructorId: string, periodId?: string) {
    const where: Prisma.PreThesisTopicWhereInput = { instructorId };

    if (periodId) {
      where.periodId = periodId;
    }

    const topics = await this.prisma.preThesisTopic.findMany({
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
        domains: {
          include: { domain: { select: { id: true, name: true } } },
        },
        _count: {
          select: {
            applications: true,
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    return topics.map((t) => ({
      ...t,
      domains: t.domains.map((d) => d.domain),
    }));
  }

  /** Rules for every topic edit, whether by its instructor or an admin. */
  private assertTopicUpdateAllowed(
    topic: {
      currentStudents: number;
      period: { id: string; status: string };
    },
    maxStudents?: number,
  ) {
    assertPeriodStatus(
      topic.period,
      ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
      'update topic',
    );

    // Validate maxStudents is not less than currentStudents
    if (maxStudents !== undefined && maxStudents < topic.currentStudents) {
      throw new BadRequestException(
        `Cannot set maxStudents to ${maxStudents} — topic already has ${topic.currentStudents} enrolled students`,
      );
    }
  }

  async update(
    id: string,
    instructorId: string,
    updateTopicDto: UpdatePreThesisTopicDto,
  ) {
    const topic = await this.prisma.preThesisTopic.findUnique({
      where: { id },
      include: {
        period: { select: { id: true, status: true } },
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    // Check if the instructor owns this topic
    if (topic.instructorId !== instructorId) {
      throw new ForbiddenException('You can only update your own topics');
    }

    this.assertTopicUpdateAllowed(topic, updateTopicDto.maxStudents);

    // Extract extraInstructors and domainIds for special handling
    const { extraInstructors, domainIds, ...restData } = updateTopicDto;

    // Validate domain IDs if provided
    if (domainIds !== undefined) {
      if (domainIds.length > 0) {
        const validDomains = await this.prisma.domain.findMany({
          where: { id: { in: domainIds }, isActive: true },
          select: { id: true },
        });
        if (validDomains.length !== domainIds.length) {
          throw new BadRequestException(
            'One or more domain IDs are invalid or inactive',
          );
        }
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      // Replace domains if provided
      if (domainIds !== undefined) {
        await tx.preThesisTopicDomain.deleteMany({ where: { topicId: id } });
        if (domainIds.length > 0) {
          await tx.preThesisTopicDomain.createMany({
            data: domainIds.map((domainId) => ({ topicId: id, domainId })),
          });
        }
      }

      return tx.preThesisTopic.update({
        where: { id },
        data: {
          ...restData,
          ...(extraInstructors !== undefined && {
            extraInstructors:
              extraInstructors as unknown as Prisma.InputJsonValue,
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
          domains: {
            include: { domain: { select: { id: true, name: true } } },
          },
        },
      });
    });

    return {
      ...updated,
      domains: updated.domains.map((d) => d.domain),
    };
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

  // ============ ADMIN ENDPOINTS ============

  /**
   * Admin: list all topics with filters, pagination, and sorting
   */
  async adminFindAll(filterDto: AdminTopicFilterDto) {
    const { topicType, status, search, periodId, instructorId } = filterDto;

    const where: Prisma.PreThesisTopicWhereInput = {};

    if (periodId) {
      where.periodId = periodId;
    }

    if (topicType) {
      where.topicType = topicType;
    }

    if (status) {
      where.status = status;
    }

    if (instructorId) {
      where.instructorId = instructorId;
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { topicCode: { contains: search, mode: 'insensitive' } },
        { instructor: { fullName: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const { skip, take } = getPaginationParams(filterDto);
    const orderBy = getSortParams(
      filterDto,
      ['createdAt', 'title', 'status', 'topicCode', 'currentStudents'],
      'createdAt',
      'desc',
    );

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
            },
          },
          domains: {
            include: { domain: { select: { id: true, name: true } } },
          },
          _count: {
            select: {
              applications: true,
              preTheses: true,
            },
          },
        },
        orderBy,
      }),
      this.prisma.preThesisTopic.count({ where }),
    ]);

    return {
      data: topics.map((t) => ({
        ...t,
        domains: t.domains.map((d) => d.domain),
      })),
      meta: createPaginationMeta(total, filterDto),
    };
  }

  /**
   * Admin: topic statistics for a period
   */
  async adminGetStats(periodId: string) {
    const where = { periodId };
    const [total, active, inactive, full, thesisType, capstoneType] =
      await Promise.all([
        this.prisma.preThesisTopic.count({ where }),
        this.prisma.preThesisTopic.count({
          where: { ...where, status: TopicStatus.ACTIVE },
        }),
        this.prisma.preThesisTopic.count({
          where: { ...where, status: TopicStatus.INACTIVE },
        }),
        this.prisma.preThesisTopic.count({
          where: { ...where, status: TopicStatus.FULL },
        }),
        this.prisma.preThesisTopic.count({
          where: { ...where, topicType: 'THESIS' },
        }),
        this.prisma.preThesisTopic.count({
          where: { ...where, topicType: 'CAPSTONE' },
        }),
      ]);

    return { total, active, inactive, full, thesisType, capstoneType };
  }

  /**
   * Admin: update a topic (no ownership check)
   */
  async adminUpdate(id: string, dto: AdminUpdateTopicDto) {
    const topic = await this.prisma.preThesisTopic.findUnique({
      where: { id },
      include: {
        period: { select: { id: true, status: true } },
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    this.assertTopicUpdateAllowed(topic, dto.maxStudents);

    const { extraInstructors, domainIds, ...restData } = dto;

    // Validate domain IDs if provided
    if (domainIds !== undefined && domainIds.length > 0) {
      const validDomains = await this.prisma.domain.findMany({
        where: { id: { in: domainIds }, isActive: true },
        select: { id: true },
      });
      if (validDomains.length !== domainIds.length) {
        throw new BadRequestException(
          'One or more domain IDs are invalid or inactive',
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (domainIds !== undefined) {
        await tx.preThesisTopicDomain.deleteMany({ where: { topicId: id } });
        if (domainIds.length > 0) {
          await tx.preThesisTopicDomain.createMany({
            data: domainIds.map((domainId) => ({ topicId: id, domainId })),
          });
        }
      }

      return tx.preThesisTopic.update({
        where: { id },
        data: {
          ...restData,
          ...(extraInstructors !== undefined && {
            extraInstructors:
              extraInstructors as unknown as Prisma.InputJsonValue,
          }),
        },
        include: {
          instructor: {
            select: { id: true, userId: true, fullName: true, email: true },
          },
          domains: {
            include: { domain: { select: { id: true, name: true } } },
          },
        },
      });
    });

    return {
      ...updated,
      domains: updated.domains.map((d) => d.domain),
    };
  }

  /**
   * Admin: deactivate a topic (set INACTIVE) — safe alternative to delete
   */
  async adminDeactivate(id: string) {
    const topic = await this.prisma.preThesisTopic.findUnique({
      where: { id },
      include: {
        period: { select: { id: true, status: true } },
        instructor: { select: { id: true, fullName: true } },
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    if (topic.status === TopicStatus.INACTIVE) {
      throw new BadRequestException('Topic is already inactive');
    }

    assertPeriodStatus(
      topic.period,
      ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
      'deactivate topic',
    );

    const updated = await this.prisma.preThesisTopic.update({
      where: { id },
      data: { status: TopicStatus.INACTIVE },
      include: {
        instructor: {
          select: { id: true, userId: true, fullName: true, email: true },
        },
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.TOPIC_DEACTIVATED, {
      topicId: topic.id,
      topicCode: topic.topicCode,
      topicTitle: topic.title,
      instructorId: topic.instructor.id,
    } as TopicDeactivatedEvent);

    return updated;
  }

  /**
   * Admin: delete a topic — blocked if any verified/accepted applications exist
   */
  async adminRemove(id: string) {
    const topic = await this.prisma.preThesisTopic.findUnique({
      where: { id },
      include: {
        period: { select: { id: true, status: true } },
        instructor: { select: { id: true, fullName: true } },
        applications: {
          select: { id: true, status: true },
        },
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    assertPeriodStatus(
      topic.period,
      ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
      'delete topic',
    );

    // Block if any applications are in accepted or verified states
    const blockingStatuses: PreThesisApplicationStatus[] = [
      PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      PreThesisApplicationStatus.VERIFIED,
      PreThesisApplicationStatus.INVALID_CREDITS,
      PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
      PreThesisApplicationStatus.PENDING_CREDIT_UPDATE,
    ];

    const hasBlockingApplications = topic.applications.some((app) =>
      blockingStatuses.includes(app.status),
    );

    if (hasBlockingApplications) {
      throw new BadRequestException(
        'Cannot delete topic with accepted or verified applications. Deactivate the topic instead, or revoke the applications first.',
      );
    }

    // Safe to delete — only PENDING_INSTRUCTOR_REVIEW, INSTRUCTOR_DENIED, or ADMIN_REVOKED applications
    await this.prisma.preThesisTopic.delete({
      where: { id },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.TOPIC_DELETED, {
      topicCode: topic.topicCode,
      topicTitle: topic.title,
      instructorId: topic.instructor.id,
    } as TopicDeletedEvent);

    return { message: 'Topic deleted successfully' };
  }
}
