import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CreatePeriodDto, UpdatePeriodDto } from './dto';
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

  private generateCodeAndName(academicYear: string, semester: number) {
    const [y1Str, y2Str] = academicYear.split('-');
    const code = `SEM${semester}${y1Str.substring(2)}${y2Str.substring(2)}`;
    const name = semester === 3 ? 'Summer Semester' : `Semester ${semester}`;
    return { code, name };
  }

  private normalizeDateToMidnight(dateStr: string | undefined): Date | null {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    d.setUTCHours(0, 0, 0, 0);
    return d;
  }

  private validateDateOrdering(dates: {
    planningStartDate?: string | null;
    planningEndDate?: string | null;
    registrationStartDate?: string | null;
    registrationEndDate?: string | null;
    reviewDeadline?: string | null;
    verificationDate?: string | null;
    submissionDeadline?: string | null;
  }): void {
    const parse = (d: string | null | undefined): Date | null =>
      d ? new Date(d) : null;

    const ps = parse(dates.planningStartDate);
    const pe = parse(dates.planningEndDate);
    const rs = parse(dates.registrationStartDate);
    const re = parse(dates.registrationEndDate);
    const rd = parse(dates.reviewDeadline);
    const vd = parse(dates.verificationDate);
    const sd = parse(dates.submissionDeadline);

    const check = (
      a: Date | null,
      b: Date | null,
      aLabel: string,
      bLabel: string,
    ) => {
      if (a && b && a > b) {
        throw new BadRequestException(
          `Date ordering violation: ${aLabel} (${a.toISOString().split('T')[0]}) must be ≤ ${bLabel} (${b.toISOString().split('T')[0]})`,
        );
      }
    };

    check(ps, pe, 'planningStartDate', 'planningEndDate');
    check(pe, rs, 'planningEndDate', 'registrationStartDate');
    check(rs, re, 'registrationStartDate', 'registrationEndDate');
    check(re, rd, 'registrationEndDate', 'reviewDeadline');
    check(rd, vd, 'reviewDeadline', 'verificationDate');
    check(vd, sd, 'verificationDate', 'submissionDeadline');

    // Registration window must be >= 7 days
    if (rs && re) {
      const diffDays = (re.getTime() - rs.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays < 7) {
        throw new BadRequestException(
          `Registration window must be at least 7 days (current: ${Math.floor(diffDays)} day(s))`,
        );
      }
    }
  }

  private async validatePeriodCreation(
    dto: CreatePeriodDto,
  ): Promise<string[]> {
    const warnings: string[] = [];

    // Check A: Academic year must have consecutive years (Y2 = Y1 + 1)
    const [y1Str, y2Str] = dto.academicYear.split('-');
    const y1 = parseInt(y1Str);
    const y2 = parseInt(y2Str);
    if (y2 !== y1 + 1) {
      throw new BadRequestException(
        `Academic year "${dto.academicYear}" is invalid — Y2 must be Y1 + 1 (expected "${y1 + 1}")`,
      );
    }

    // Check B: (removed — code is now auto-generated from academicYear + semester)

    // Check C: Date ordering
    this.validateDateOrdering(dto);

    // Check D: Batch credit requirements coverage
    const relevantBatchYears = Array.from({ length: 6 }, (_, i) => y1 - 7 + i);
    const MAJORS = ['CE', 'CS', 'DS', 'IT', 'NE'];

    const existing = await this.prisma.batchCreditRequirement.findMany({
      where: { batchYear: { in: relevantBatchYears } },
      select: { batchYear: true, major: true },
    });

    const coveredKeys = new Set(
      existing.map((r) => `${r.batchYear}-${r.major}`),
    );
    const missingPairs: { year: number; major: string }[] = [];
    for (const year of relevantBatchYears) {
      for (const major of MAJORS) {
        if (!coveredKeys.has(`${year}-${major}`)) {
          missingPairs.push({ year, major });
        }
      }
    }

    if (missingPairs.length > 0) {
      const missingStr = missingPairs
        .map((p) => `${p.year}-${p.major}`)
        .join(', ');
      if (dto.force !== true) {
        throw new BadRequestException(
          `Missing batch credit requirements for ${missingPairs.length} cohort(s). ` +
            `The following (batchYear, major) pairs have no credit requirements: ` +
            missingStr +
            '. ' +
            'Add the missing requirements first, or pass force=true to create the period anyway.',
        );
      } else {
        warnings.push(
          `WARNING: ${missingPairs.length} batch cohort(s) have no credit requirements: ` +
            missingStr +
            '. ' +
            'Students from these cohorts will fail credit verification unless requirements are added.',
        );
      }
    }

    // Check E: Duplicate semester warning (soft)
    const duplicatePeriod = await this.prisma.period.findFirst({
      where: {
        academicYear: dto.academicYear,
        status: { not: 'ARCHIVED' },
      },
    });
    if (duplicatePeriod) {
      const existingSemester =
        duplicatePeriod.semester ??
        parseInt(duplicatePeriod.code.replace(/^(SEM|HK)/, '')[0]);
      if (existingSemester === dto.semester) {
        warnings.push(
          `A period for Semester ${dto.semester} of academic year ${dto.academicYear} already exists (code: ${duplicatePeriod.code}). Consider whether a duplicate is intended.`,
        );
      }
    }

    return warnings;
  }

  async create(dto: CreatePeriodDto) {
    // Auto-generate code and name from academicYear + semester
    const { code, name } = this.generateCodeAndName(
      dto.academicYear,
      dto.semester,
    );

    // Check if period code already exists
    const existing = await this.prisma.period.findUnique({
      where: { code },
    });

    if (existing) {
      throw new ConflictException(`Period with code ${code} already exists`);
    }

    // Run deep validation (may throw for hard blocks)
    const warnings = await this.validatePeriodCreation(dto);

    const period = await this.prisma.period.create({
      data: {
        code,
        name,
        academicYear: dto.academicYear,
        semester: dto.semester,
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
        submissionDeadline: this.normalizeDateToMidnight(
          dto.submissionDeadline,
        ),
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

    return { period, warnings };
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

    // Fetch application and enrollment stats for all periods in a single query
    const periodIds = periods.map((p) => p.id);

    let periodAppCounts: Record<string, number> = {};
    let periodEnrollmentCounts: Record<string, number> = {};

    if (periodIds.length > 0) {
      const [applicationCounts, enrollmentCounts] = await Promise.all([
        this.prisma.preThesisApplication.groupBy({
          by: ['periodId'],
          where: { periodId: { in: periodIds } },
          _count: true,
        }),
        this.prisma.thesis.groupBy({
          by: ['periodId'],
          where: { periodId: { in: periodIds } },
          _count: true,
        }),
      ]);

      for (const c of applicationCounts) {
        periodAppCounts[c.periodId] = c._count;
      }
      for (const c of enrollmentCounts) {
        periodEnrollmentCounts[c.periodId] = c._count;
      }
    }

    // Attach stats to each period
    const periodsWithStats = periods.map((period) => ({
      ...period,
      stats: {
        totalTopics: period._count?.preThesisTopics || 0,
        totalApplications: periodAppCounts[period.id] || 0,
        totalThesisEnrollments: periodEnrollmentCounts[period.id] || 0,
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
    const period = await this.prisma.period.findFirst({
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

    if (!period) return null;

    const [topicStats, applicationStats, enrollmentStats, thesisStats] =
      await Promise.all([
        this.prisma.preThesisTopic.groupBy({
          by: ['status'],
          where: { periodId: period.id },
          _count: { status: true },
        }),
        this.prisma.preThesisApplication.groupBy({
          by: ['status'],
          where: { periodId: period.id },
          _count: { status: true },
        }),
        this.prisma.thesis.groupBy({
          by: ['enrollmentStatus'],
          where: { periodId: period.id },
          _count: { enrollmentStatus: true },
        }),
        this.prisma.thesis.groupBy({
          by: ['status'],
          where: { periodId: period.id },
          _count: { status: true },
        }),
      ]);

    const sumStatusCounts = (rows: { _count: { status: number } }[]): number =>
      rows.reduce((sum, r) => sum + r._count.status, 0);

    const findStatusCount = (
      rows: { status: string; _count: { status: number } }[],
      status: string,
    ): number => rows.find((r) => r.status === status)?._count.status || 0;

    const sumEnrollmentCounts = (
      rows: { _count: { enrollmentStatus: number } }[],
    ): number => rows.reduce((sum, r) => sum + r._count.enrollmentStatus, 0);

    const findEnrollmentCount = (
      rows: {
        enrollmentStatus: string;
        _count: { enrollmentStatus: number };
      }[],
      status: string,
    ): number =>
      rows.find((r) => r.enrollmentStatus === status)?._count
        .enrollmentStatus || 0;

    return {
      ...period,
      stats: {
        topics: {
          total: sumStatusCounts(topicStats),
          active: findStatusCount(topicStats, 'ACTIVE'),
          full: findStatusCount(topicStats, 'FULL'),
        },
        applications: {
          total: sumStatusCounts(applicationStats),
          pending: findStatusCount(
            applicationStats,
            'PENDING_INSTRUCTOR_REVIEW',
          ),
          verified: findStatusCount(applicationStats, 'VERIFIED'),
        },
        thesisEnrollments: {
          total: sumEnrollmentCounts(enrollmentStats),
          verified: findEnrollmentCount(enrollmentStats, 'VERIFIED'),
          pending: findEnrollmentCount(enrollmentStats, 'PENDING_VERIFICATION'),
        },
        theses: {
          total: sumStatusCounts(thesisStats),
          inProgress: findStatusCount(thesisStats, 'IN_PROGRESS'),
          completed: findStatusCount(thesisStats, 'COMPLETED'),
        },
      },
    };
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
    if (dto.submissionDeadline !== undefined) {
      data.submissionDeadline = this.normalizeDateToMidnight(
        dto.submissionDeadline,
      );
    }

    // Validate date ordering by merging existing dates with the incoming patch
    const effectiveDates = {
      planningStartDate:
        dto.planningStartDate ?? period.planningStartDate?.toISOString(),
      planningEndDate:
        dto.planningEndDate ?? period.planningEndDate?.toISOString(),
      registrationStartDate:
        dto.registrationStartDate ??
        period.registrationStartDate?.toISOString(),
      registrationEndDate:
        dto.registrationEndDate ?? period.registrationEndDate?.toISOString(),
      reviewDeadline:
        dto.reviewDeadline ?? period.reviewDeadline?.toISOString(),
      verificationDate:
        dto.verificationDate ?? period.verificationDate?.toISOString(),
      submissionDeadline:
        dto.submissionDeadline ?? period.submissionDeadline?.toISOString(),
    };
    this.validateDateOrdering(effectiveDates);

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
      academicYear: string;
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

      // Check batch credit requirements for the relevant cohorts
      const Y1 = parseInt(period.academicYear.split('-')[0]);
      const relevantYears = Array.from({ length: 6 }, (_, i) => Y1 - 7 + i);
      const MAJORS = ['CE', 'CS', 'DS', 'IT', 'NE'];

      const existingReqs = await this.prisma.batchCreditRequirement.findMany({
        where: { batchYear: { in: relevantYears } },
        select: { batchYear: true, major: true },
      });

      const coveredKeys = new Set(
        existingReqs.map((r) => `${r.batchYear}-${r.major}`),
      );
      const missing: string[] = [];
      for (const year of relevantYears) {
        for (const major of MAJORS) {
          if (!coveredKeys.has(`${year}-${major}`)) {
            missing.push(`${year}/${major}`);
          }
        }
      }

      if (missing.length > 0) {
        throw new BadRequestException(
          `Cannot open registration: ${missing.length} batch cohort(s) are missing credit requirements: ` +
            missing.join(', ') +
            '. Add requirements via POST /batch-requirements/batch or individually.',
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
      // Check that there are applications that went through acceptance
      // (either still awaiting verification OR already verified during REVIEW phase)
      const eligibleCount = await this.prisma.preThesisApplication.count({
        where: {
          periodId: period.id,
          status: {
            in: [
              'INSTRUCTOR_ACCEPTED',
              'VERIFIED',
              'INVALID_CREDITS',
              'NOT_ENROLLED_EDUSOFT',
              'PENDING_CREDIT_UPDATE',
            ],
          },
        },
      });

      if (eligibleCount === 0) {
        throw new BadRequestException(
          'Cannot start verification: No accepted or verified applications found',
        );
      }

      // Warn if some accepted apps haven't been verified yet
      const stillAccepted = await this.prisma.preThesisApplication.count({
        where: {
          periodId: period.id,
          status: 'INSTRUCTOR_ACCEPTED',
        },
      });

      if (stillAccepted > 0) {
        console.warn(
          `Warning: ${stillAccepted} application(s) are still INSTRUCTOR_ACCEPTED ` +
            `and have not been verified via EDUSoft upload`,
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

    // Check all theses are in a terminal state (COMPLETED, FAILED, DROPPED, NOT_ELIGIBLE)
    const nonTerminalTheses = await this.prisma.thesis.count({
      where: {
        periodId: id,
        status: {
          notIn: ['COMPLETED', 'FAILED', 'DROPPED', 'NOT_ELIGIBLE'],
        },
      },
    });

    if (nonTerminalTheses > 0) {
      throw new BadRequestException(
        `Cannot archive period: ${nonTerminalTheses} thesis/theses are not in a terminal state (must be COMPLETED, FAILED, DROPPED, or NOT_ELIGIBLE)`,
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
      this.prisma.thesis.groupBy({
        by: ['enrollmentStatus'],
        where: { periodId: id },
        _count: { enrollmentStatus: true },
      }),
    ]);

    const totalTopics = topicStats.reduce((sum, s) => sum + s._count.status, 0);
    const totalApplications = applicationStats.reduce(
      (sum, s) => sum + s._count.status,
      0,
    );
    const totalEnrollments = enrollmentStats.reduce(
      (sum, s) => sum + s._count.enrollmentStatus,
      0,
    );

    const getAppCount = (status: string) =>
      applicationStats.find((s) => s.status === status)?._count.status || 0;

    const getEnrollmentCount = (status: string) =>
      enrollmentStats.find((s) => s.enrollmentStatus === status)?._count
        .enrollmentStatus || 0;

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
          pendingCreditUpdate: getAppCount('PENDING_CREDIT_UPDATE'),
          revoked: getAppCount('ADMIN_REVOKED'),
        },
        enrollments: {
          total: totalEnrollments,
          pendingVerification: getEnrollmentCount('PENDING_VERIFICATION'),
          verified: getEnrollmentCount('VERIFIED'),
          invalidCredits: getEnrollmentCount('INVALID_CREDITS'),
          notEnrolled: getEnrollmentCount('NOT_ENROLLED_EDUSOFT'),
          pendingCreditUpdate: getEnrollmentCount('PENDING_CREDIT_UPDATE'),
          revoked: getEnrollmentCount('ADMIN_REVOKED'),
        },
      },
    };
  }
}
