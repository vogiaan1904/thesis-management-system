import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CreatePeriodDto, UpdatePeriodDto, PeriodStatus } from './dto';
import { Prisma, PeriodStatus as PrismaPeriodStatus } from '@prisma/client';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type { PeriodTransitionedEvent } from '../notifications/notification-events';

@Injectable()
export class PeriodsService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  // Valid status transitions
  private readonly validTransitions: Record<
    PrismaPeriodStatus,
    PrismaPeriodStatus[]
  > = {
    PLANNING: ['REGISTRATION'],
    REGISTRATION: ['REVIEW'],
    REVIEW: ['VERIFICATION'],
    VERIFICATION: ['EXECUTION'],
    EXECUTION: ['ARCHIVED'],
    ARCHIVED: [], // Terminal state
  };

  private normalizeDateToMidnight(
    dateStr: string | undefined,
  ): Date | null {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    d.setUTCHours(0, 0, 0, 0);
    return d;
  }

  async create(dto: CreatePeriodDto) {
    // Check if period code already exists
    const existing = await this.prisma.period.findUnique({
      where: { code: dto.code },
    });

    if (existing) {
      throw new ConflictException(
        `Period with code ${dto.code} already exists`,
      );
    }

    return this.prisma.period.create({
      data: {
        code: dto.code,
        name: dto.name,
        academicYear: dto.academicYear,
        status: 'PLANNING',
        planningStartDate: this.normalizeDateToMidnight(dto.planningStartDate),
        planningEndDate: this.normalizeDateToMidnight(dto.planningEndDate),
        registrationStartDate: this.normalizeDateToMidnight(
          dto.registrationStartDate,
        ),
        registrationEndDate: this.normalizeDateToMidnight(
          dto.registrationEndDate,
        ),
        reviewDeadline: this.normalizeDateToMidnight(dto.reviewDeadline),
        verificationDate: this.normalizeDateToMidnight(dto.verificationDate),
        phase1Deadline: this.normalizeDateToMidnight(dto.phase1Deadline),
        phase2Deadline: this.normalizeDateToMidnight(dto.phase2Deadline),
        maxApplicationsPerStudent: dto.maxApplicationsPerStudent ?? 3,
        autoTransition: dto.autoTransition ?? true,
        isCurrent: false,
      },
      include: {
        _count: {
          select: {
            preThesisTopics: true,
            verificationBatches: true,
          },
        },
      },
    });
  }

  async findAll(
    status?: PrismaPeriodStatus,
    includeStats = false,
    page = 1,
    limit = 10,
  ) {
    const where: Prisma.PeriodWhereInput = {};

    if (status) {
      where.status = status;
    }

    // Get total count for pagination
    const total = await this.prisma.period.count({ where });

    // If limit is 0, return all items (no pagination)
    const skip = limit > 0 ? (page - 1) * limit : undefined;
    const take = limit > 0 ? limit : undefined;

    const periods = await this.prisma.period.findMany({
      where,
      orderBy: [{ isCurrent: 'desc' }, { code: 'desc' }],
      skip,
      take,
      include: {
        _count: {
          select: {
            preThesisTopics: true,
            verificationBatches: true,
          },
        },
      },
    });

    // Calculate pagination metadata
    const totalPages = limit > 0 ? Math.ceil(total / limit) : 1;
    const hasMore = limit > 0 ? page < totalPages : false;

    // If stats not requested, return paginated result
    if (!includeStats) {
      return {
        data: periods,
        pagination: {
          page,
          limit: limit > 0 ? limit : total,
          total,
          totalPages,
          hasMore,
        },
      };
    }

    // Fetch application stats for all periods in a single query
    const periodIds = periods.map((p) => p.id);

    // Get application counts per period (only if we have periods)
    let periodAppCounts: Record<string, number> = {};

    if (periodIds.length > 0) {
      // Get application counts directly per period (no need to go through topics)
      const applicationCountsByPeriod =
        await this.prisma.preThesisApplication.groupBy({
          by: ['periodId'],
          where: {
            periodId: { in: periodIds },
          },
          _count: true,
        });

      // Build a map of period -> application count
      for (const appCount of applicationCountsByPeriod) {
        periodAppCounts[appCount.periodId] = appCount._count;
      }
    }

    // Attach stats to each period
    const periodsWithStats = periods.map((period) => ({
      ...period,
      stats: {
        totalTopics: period._count?.preThesisTopics || 0,
        totalApplications: periodAppCounts[period.id] || 0,
      },
    }));

    return {
      data: periodsWithStats,
      pagination: {
        page,
        limit: limit > 0 ? limit : total,
        total,
        totalPages,
        hasMore,
      },
    };
  }

  async findCurrent() {
    return this.prisma.period.findFirst({
      where: { isCurrent: true },
      include: {
        _count: {
          select: {
            preThesisTopics: true,
            verificationBatches: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const period = await this.prisma.period.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            preThesisTopics: true,
            verificationBatches: true,
          },
        },
      },
    });

    if (!period) {
      throw new NotFoundException(`Period with ID ${id} not found`);
    }

    return period;
  }

  async findByCode(code: string) {
    const period = await this.prisma.period.findUnique({
      where: { code },
      include: {
        _count: {
          select: {
            preThesisTopics: true,
            verificationBatches: true,
          },
        },
      },
    });

    if (!period) {
      throw new NotFoundException(`Period with code ${code} not found`);
    }

    return period;
  }

  async update(id: string, dto: UpdatePeriodDto) {
    const period = await this.findOne(id);

    // Cannot update periods in execution or archived phase
    if (period.status === 'EXECUTION' || period.status === 'ARCHIVED') {
      throw new BadRequestException(
        `Cannot update a period in ${period.status.toLowerCase()} phase`,
      );
    }

    const data: Prisma.PeriodUpdateInput = {};

    if (dto.name !== undefined) data.name = dto.name;
    if (dto.academicYear !== undefined) data.academicYear = dto.academicYear;
    if (dto.planningStartDate !== undefined) {
      data.planningStartDate = this.normalizeDateToMidnight(
        dto.planningStartDate,
      );
    }
    if (dto.planningEndDate !== undefined) {
      data.planningEndDate = this.normalizeDateToMidnight(dto.planningEndDate);
    }
    if (dto.registrationStartDate !== undefined) {
      data.registrationStartDate = this.normalizeDateToMidnight(
        dto.registrationStartDate,
      );
    }
    if (dto.registrationEndDate !== undefined) {
      data.registrationEndDate = this.normalizeDateToMidnight(
        dto.registrationEndDate,
      );
    }
    if (dto.reviewDeadline !== undefined) {
      data.reviewDeadline = this.normalizeDateToMidnight(dto.reviewDeadline);
    }
    if (dto.verificationDate !== undefined) {
      data.verificationDate = this.normalizeDateToMidnight(
        dto.verificationDate,
      );
    }
    if (dto.maxApplicationsPerStudent !== undefined) {
      data.maxApplicationsPerStudent = dto.maxApplicationsPerStudent;
    }
    if (dto.autoTransition !== undefined) {
      data.autoTransition = dto.autoTransition;
    }
    if (dto.phase1Deadline !== undefined) {
      data.phase1Deadline = this.normalizeDateToMidnight(dto.phase1Deadline);
    }
    if (dto.phase2Deadline !== undefined) {
      data.phase2Deadline = this.normalizeDateToMidnight(dto.phase2Deadline);
    }

    return this.prisma.period.update({
      where: { id },
      data,
      include: {
        _count: {
          select: {
            preThesisTopics: true,
            verificationBatches: true,
          },
        },
      },
    });
  }

  async transition(id: string, targetStatus: PrismaPeriodStatus) {
    const period = await this.findOne(id);

    // Validate transition
    const allowedTransitions = this.validTransitions[period.status];
    if (!allowedTransitions.includes(targetStatus)) {
      throw new BadRequestException(
        `Cannot transition from ${period.status} to ${targetStatus}. ` +
          `Valid transitions from ${period.status}: ${allowedTransitions.join(', ') || 'none'}`,
      );
    }

    // Perform transition-specific validations
    await this.validateTransition(period, targetStatus);

    // Update period status
    const updated = await this.prisma.period.update({
      where: { id },
      data: { status: targetStatus },
      include: {
        _count: {
          select: {
            preThesisTopics: true,
            verificationBatches: true,
          },
        },
      },
    });

    // Emit notification event
    this.eventEmitter.emit(NOTIFICATION_EVENTS.PERIOD_TRANSITIONED, {
      periodId: updated.id,
      periodCode: updated.code,
      periodName: updated.name,
      newStatus: targetStatus,
    } as PeriodTransitionedEvent);

    return updated;
  }

  private async validateTransition(
    period: {
      id: string;
      status: PrismaPeriodStatus;
      registrationStartDate: Date | null;
      registrationEndDate: Date | null;
    },
    targetStatus: PrismaPeriodStatus,
  ) {
    if (targetStatus === 'REGISTRATION') {
      // Validate that there are topics and dates are set
      const topicCount = await this.prisma.preThesisTopic.count({
        where: { periodId: period.id },
      });

      if (topicCount === 0) {
        throw new BadRequestException(
          'Cannot open registration: No topics have been created for this period',
        );
      }

      if (!period.registrationStartDate || !period.registrationEndDate) {
        throw new BadRequestException(
          'Cannot open registration: Registration dates must be set',
        );
      }

      // Check for inactive topics
      const inactiveTopics = await this.prisma.preThesisTopic.count({
        where: {
          periodId: period.id,
          status: 'INACTIVE',
        },
      });

      if (inactiveTopics > 0) {
        throw new BadRequestException(
          `Cannot open registration: ${inactiveTopics} topic(s) are still inactive`,
        );
      }
    }

    if (targetStatus === 'REVIEW') {
      // Just a warning - don't block
      const pendingReviews = await this.prisma.preThesisApplication.count({
        where: {
          periodId: period.id,
          status: 'PENDING_INSTRUCTOR_REVIEW',
        },
      });

      if (pendingReviews > 0) {
        // Log warning but don't block
        console.warn(
          `Warning: ${pendingReviews} pending reviews when transitioning to REVIEW`,
        );
      }
    }

    if (targetStatus === 'VERIFICATION') {
      // Check that review phase has some accepted applications
      const acceptedCount = await this.prisma.preThesisApplication.count({
        where: {
          periodId: period.id,
          status: 'INSTRUCTOR_ACCEPTED',
        },
      });

      if (acceptedCount === 0) {
        throw new BadRequestException(
          'Cannot start verification: No accepted applications found',
        );
      }
    }
  }

  async setCurrent(id: string) {
    const period = await this.findOne(id);

    // Rule 1: Cannot set periods in EXECUTION or ARCHIVED phase as current
    if (period.status === 'EXECUTION' || period.status === 'ARCHIVED') {
      throw new BadRequestException(
        `Cannot set a period in ${period.status.toLowerCase()} phase as current`,
      );
    }

    // Rule 2: Only allow setting periods in REGISTRATION, REVIEW, or VERIFICATION as current
    const allowedStatuses: PrismaPeriodStatus[] = [
      'REGISTRATION',
      'REVIEW',
      'VERIFICATION',
    ];
    if (!allowedStatuses.includes(period.status)) {
      throw new BadRequestException(
        `Cannot set a period in ${period.status} phase as current. ` +
          'Only periods in REGISTRATION, REVIEW, or VERIFICATION can be set as current.',
      );
    }

    // Rule 3: Prevent unsetting a REGISTRATION period for a non-REGISTRATION one
    const currentPeriod = await this.prisma.period.findFirst({
      where: { isCurrent: true },
    });

    if (currentPeriod && currentPeriod.id !== id) {
      if (
        currentPeriod.status === 'REGISTRATION' &&
        period.status !== 'REGISTRATION'
      ) {
        throw new BadRequestException(
          `Cannot set ${period.code} (${period.status}) as current ` +
            `while ${currentPeriod.code} is the current REGISTRATION period. ` +
            'This would leave no REGISTRATION period as current for student enrollment.',
        );
      }
    }

    // Unset all other periods and set this one as current
    await this.prisma.$transaction([
      this.prisma.period.updateMany({
        where: { isCurrent: true },
        data: { isCurrent: false },
      }),
      this.prisma.period.update({
        where: { id },
        data: { isCurrent: true },
      }),
    ]);

    return this.findOne(id);
  }

  async archive(id: string) {
    const period = await this.findOne(id);

    // Can only archive EXECUTION periods
    if (period.status !== 'EXECUTION') {
      throw new BadRequestException(
        `Cannot archive a period in ${period.status} phase. ` +
          'Only periods in EXECUTION phase can be archived.',
      );
    }

    // Check if all theses are completed (NEW SCHEMA: Use periodId directly)
    const incompleteTheses = await this.prisma.thesis.count({
      where: {
        periodId: id,
        status: { not: 'COMPLETED' },
      },
    });

    if (incompleteTheses > 0) {
      throw new BadRequestException(
        `Cannot archive period: ${incompleteTheses} thesis/theses are not yet completed`,
      );
    }

    // Archive the period
    return this.prisma.period.update({
      where: { id },
      data: { status: 'ARCHIVED' },
      include: {
        _count: {
          select: {
            preThesisTopics: true,
            verificationBatches: true,
          },
        },
      },
    });
  }

  async delete(id: string) {
    const period = await this.findOne(id);

    // Can only delete PLANNING periods with no topics
    if (period.status !== 'PLANNING') {
      throw new BadRequestException(
        'Can only delete periods in PLANNING status',
      );
    }

    const topicCount = await this.prisma.preThesisTopic.count({
      where: { periodId: id },
    });

    if (topicCount > 0) {
      throw new BadRequestException(
        `Cannot delete period: ${topicCount} topic(s) are linked to this period`,
      );
    }

    await this.prisma.period.delete({
      where: { id },
    });

    return { message: 'Period deleted successfully' };
  }

  async getStats(id: string) {
    const period = await this.findOne(id);

    const [topicStats, applicationStats, enrollmentStats] = await Promise.all([
      this.prisma.preThesisTopic.groupBy({
        by: ['status'],
        where: { periodId: id },
        _count: { status: true },
      }),
      this.prisma.preThesisApplication.groupBy({
        by: ['status'],
        where: { periodId: id },
        _count: { status: true },
      }),
      this.prisma.thesisEnrollment.groupBy({
        by: ['status'],
        where: { periodId: id },
        _count: { status: true },
      }),
    ]);

    const totalTopics = topicStats.reduce((sum, s) => sum + s._count.status, 0);
    const totalApplications = applicationStats.reduce(
      (sum, s) => sum + s._count.status,
      0,
    );
    const totalEnrollments = enrollmentStats.reduce(
      (sum, s) => sum + s._count.status,
      0,
    );

    const getAppCount = (status: string) =>
      applicationStats.find((s) => s.status === status)?._count.status || 0;

    const getEnrollmentCount = (status: string) =>
      enrollmentStats.find((s) => s.status === status)?._count.status || 0;

    return {
      period,
      stats: {
        topics: {
          total: totalTopics,
          active:
            topicStats.find((s) => s.status === 'ACTIVE')?._count.status || 0,
          full: topicStats.find((s) => s.status === 'FULL')?._count.status || 0,
          inactive:
            topicStats.find((s) => s.status === 'INACTIVE')?._count.status || 0,
        },
        applications: {
          total: totalApplications,
          pending: getAppCount('PENDING_INSTRUCTOR_REVIEW'),
          accepted: getAppCount('INSTRUCTOR_ACCEPTED'),
          denied: getAppCount('INSTRUCTOR_DENIED'),
          verified: getAppCount('VERIFIED'),
          invalidCredits: getAppCount('INVALID_CREDITS'),
          notEnrolled: getAppCount('NOT_ENROLLED_EDUSOFT'),
          revoked: getAppCount('ADMIN_REVOKED'),
        },
        enrollments: {
          total: totalEnrollments,
          active: getEnrollmentCount('ACTIVE'),
          completed: getEnrollmentCount('COMPLETED'),
          dropped: getEnrollmentCount('DROPPED'),
        },
      },
    };
  }
}
