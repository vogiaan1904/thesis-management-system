import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSemesterDto, UpdateSemesterDto, SemesterStatus } from './dto';
import { Prisma, SemesterStatus as PrismaSemesterStatus } from '@prisma/client';

@Injectable()
export class SemestersService {
  constructor(private prisma: PrismaService) {}

  // Valid status transitions
  private readonly validTransitions: Record<
    PrismaSemesterStatus,
    PrismaSemesterStatus[]
  > = {
    PLANNING: ['REGISTRATION'],
    REGISTRATION: ['REVIEW'],
    REVIEW: ['VERIFICATION'],
    VERIFICATION: ['EXECUTION'],
    EXECUTION: [],
  };

  async create(dto: CreateSemesterDto) {
    // Check if semester code already exists
    const existing = await this.prisma.semester.findUnique({
      where: { code: dto.code },
    });

    if (existing) {
      throw new ConflictException(
        `Semester with code ${dto.code} already exists`,
      );
    }

    return this.prisma.semester.create({
      data: {
        code: dto.code,
        name: dto.name,
        academicYear: dto.academicYear,
        status: 'PLANNING',
        planningStartDate: dto.planningStartDate
          ? new Date(dto.planningStartDate)
          : null,
        planningEndDate: dto.planningEndDate
          ? new Date(dto.planningEndDate)
          : null,
        registrationStartDate: dto.registrationStartDate
          ? new Date(dto.registrationStartDate)
          : null,
        registrationEndDate: dto.registrationEndDate
          ? new Date(dto.registrationEndDate)
          : null,
        reviewDeadline: dto.reviewDeadline
          ? new Date(dto.reviewDeadline)
          : null,
        verificationDate: dto.verificationDate
          ? new Date(dto.verificationDate)
          : null,
        phase1Deadline: dto.phase1Deadline
          ? new Date(dto.phase1Deadline)
          : null,
        phase2Deadline: dto.phase2Deadline
          ? new Date(dto.phase2Deadline)
          : null,
        maxApplicationsPerStudent: dto.maxApplicationsPerStudent ?? 3,
        isActive: false,
      },
      include: {
        _count: {
          select: {
            topics: true,
            verificationBatches: true,
          },
        },
      },
    });
  }

  async findAll(
    status?: PrismaSemesterStatus,
    includeStats = false,
    page = 1,
    limit = 10,
  ) {
    const where: Prisma.SemesterWhereInput = {};

    if (status) {
      where.status = status;
    }

    // Get total count for pagination
    const total = await this.prisma.semester.count({ where });

    // If limit is 0, return all items (no pagination)
    const skip = limit > 0 ? (page - 1) * limit : undefined;
    const take = limit > 0 ? limit : undefined;

    const semesters = await this.prisma.semester.findMany({
      where,
      orderBy: [{ isActive: 'desc' }, { code: 'desc' }],
      skip,
      take,
      include: {
        _count: {
          select: {
            topics: true,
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
        data: semesters,
        pagination: {
          page,
          limit: limit > 0 ? limit : total,
          total,
          totalPages,
          hasMore,
        },
      };
    }

    // Fetch registration stats for all semesters in a single query
    const semesterIds = semesters.map((s) => s.id);

    // Get registration counts per semester (only if we have semesters)
    let semesterRegCounts: Record<string, number> = {};

    if (semesterIds.length > 0) {
      // Get registration counts per semester
      const registrationCountsBySemester =
        await this.prisma.registration.groupBy({
          by: ['topicId'],
          where: {
            topic: {
              semesterId: { in: semesterIds },
            },
          },
          _count: true,
        });

      // Get topic to semester mapping
      const topicSemesterMap = await this.prisma.topic.findMany({
        where: { semesterId: { in: semesterIds } },
        select: { id: true, semesterId: true },
      });

      // Build a map of semester -> registration count
      for (const topic of topicSemesterMap) {
        const regCount =
          registrationCountsBySemester.find((r) => r.topicId === topic.id)
            ?._count || 0;
        semesterRegCounts[topic.semesterId] =
          (semesterRegCounts[topic.semesterId] || 0) + regCount;
      }
    }

    // Attach stats to each semester
    const semestersWithStats = semesters.map((semester) => ({
      ...semester,
      stats: {
        totalTopics: semester._count?.topics || 0,
        totalRegistrations: semesterRegCounts[semester.id] || 0,
      },
    }));

    return {
      data: semestersWithStats,
      pagination: {
        page,
        limit: limit > 0 ? limit : total,
        total,
        totalPages,
        hasMore,
      },
    };
  }

  async findActive() {
    return this.prisma.semester.findFirst({
      where: { isActive: true },
      include: {
        _count: {
          select: {
            topics: true,
            verificationBatches: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const semester = await this.prisma.semester.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            topics: true,
            verificationBatches: true,
          },
        },
      },
    });

    if (!semester) {
      throw new NotFoundException(`Semester with ID ${id} not found`);
    }

    return semester;
  }

  async findByCode(code: string) {
    const semester = await this.prisma.semester.findUnique({
      where: { code },
      include: {
        _count: {
          select: {
            topics: true,
            verificationBatches: true,
          },
        },
      },
    });

    if (!semester) {
      throw new NotFoundException(`Semester with code ${code} not found`);
    }

    return semester;
  }

  async update(id: string, dto: UpdateSemesterDto) {
    const semester = await this.findOne(id);

    // Cannot update semesters in execution phase
    if (semester.status === 'EXECUTION') {
      throw new BadRequestException('Cannot update a semester in execution phase');
    }

    const data: Prisma.SemesterUpdateInput = {};

    if (dto.name !== undefined) data.name = dto.name;
    if (dto.academicYear !== undefined) data.academicYear = dto.academicYear;
    if (dto.planningStartDate !== undefined) {
      data.planningStartDate = dto.planningStartDate
        ? new Date(dto.planningStartDate)
        : null;
    }
    if (dto.planningEndDate !== undefined) {
      data.planningEndDate = dto.planningEndDate
        ? new Date(dto.planningEndDate)
        : null;
    }
    if (dto.registrationStartDate !== undefined) {
      data.registrationStartDate = dto.registrationStartDate
        ? new Date(dto.registrationStartDate)
        : null;
    }
    if (dto.registrationEndDate !== undefined) {
      data.registrationEndDate = dto.registrationEndDate
        ? new Date(dto.registrationEndDate)
        : null;
    }
    if (dto.reviewDeadline !== undefined) {
      data.reviewDeadline = dto.reviewDeadline
        ? new Date(dto.reviewDeadline)
        : null;
    }
    if (dto.verificationDate !== undefined) {
      data.verificationDate = dto.verificationDate
        ? new Date(dto.verificationDate)
        : null;
    }
    if (dto.maxApplicationsPerStudent !== undefined) {
      data.maxApplicationsPerStudent = dto.maxApplicationsPerStudent;
    }
    if (dto.phase1Deadline !== undefined) {
      data.phase1Deadline = dto.phase1Deadline
        ? new Date(dto.phase1Deadline)
        : null;
    }
    if (dto.phase2Deadline !== undefined) {
      data.phase2Deadline = dto.phase2Deadline
        ? new Date(dto.phase2Deadline)
        : null;
    }

    return this.prisma.semester.update({
      where: { id },
      data,
      include: {
        _count: {
          select: {
            topics: true,
            verificationBatches: true,
          },
        },
      },
    });
  }

  async transition(id: string, targetStatus: PrismaSemesterStatus) {
    const semester = await this.findOne(id);

    // Validate transition
    const allowedTransitions = this.validTransitions[semester.status];
    if (!allowedTransitions.includes(targetStatus)) {
      throw new BadRequestException(
        `Cannot transition from ${semester.status} to ${targetStatus}. ` +
          `Valid transitions from ${semester.status}: ${allowedTransitions.join(', ') || 'none'}`,
      );
    }

    // Perform transition-specific validations
    await this.validateTransition(semester, targetStatus);

    // Update semester status
    return this.prisma.semester.update({
      where: { id },
      data: { status: targetStatus },
      include: {
        _count: {
          select: {
            topics: true,
            verificationBatches: true,
          },
        },
      },
    });
  }

  private async validateTransition(
    semester: {
      id: string;
      status: PrismaSemesterStatus;
      registrationStartDate: Date | null;
      registrationEndDate: Date | null;
    },
    targetStatus: PrismaSemesterStatus,
  ) {
    if (targetStatus === 'REGISTRATION') {
      // Validate that there are topics and dates are set
      const topicCount = await this.prisma.topic.count({
        where: { semesterId: semester.id },
      });

      if (topicCount === 0) {
        throw new BadRequestException(
          'Cannot open registration: No topics have been created for this semester',
        );
      }

      if (!semester.registrationStartDate || !semester.registrationEndDate) {
        throw new BadRequestException(
          'Cannot open registration: Registration dates must be set',
        );
      }

      // Check for inactive topics
      const inactiveTopics = await this.prisma.topic.count({
        where: {
          semesterId: semester.id,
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
      const pendingReviews = await this.prisma.registration.count({
        where: {
          topic: { semesterId: semester.id },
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
      // Check that review phase has some accepted registrations
      const acceptedCount = await this.prisma.registration.count({
        where: {
          topic: { semesterId: semester.id },
          status: 'INSTRUCTOR_ACCEPTED',
        },
      });

      if (acceptedCount === 0) {
        throw new BadRequestException(
          'Cannot start verification: No accepted registrations found',
        );
      }
    }
  }

  async activate(id: string) {
    const semester = await this.findOne(id);

    // Cannot activate semesters in execution phase
    if (semester.status === 'EXECUTION') {
      throw new BadRequestException('Cannot activate a semester in execution phase');
    }

    // Deactivate all other semesters and activate this one
    await this.prisma.$transaction([
      this.prisma.semester.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      }),
      this.prisma.semester.update({
        where: { id },
        data: { isActive: true },
      }),
    ]);

    return this.findOne(id);
  }

  async delete(id: string) {
    const semester = await this.findOne(id);

    // Can only delete PLANNING semesters with no topics
    if (semester.status !== 'PLANNING') {
      throw new BadRequestException(
        'Can only delete semesters in PLANNING status',
      );
    }

    const topicCount = await this.prisma.topic.count({
      where: { semesterId: id },
    });

    if (topicCount > 0) {
      throw new BadRequestException(
        `Cannot delete semester: ${topicCount} topic(s) are linked to this semester`,
      );
    }

    await this.prisma.semester.delete({
      where: { id },
    });

    return { message: 'Semester deleted successfully' };
  }

  async getStats(id: string) {
    const semester = await this.findOne(id);

    const [topicStats, registrationStats] = await Promise.all([
      this.prisma.topic.groupBy({
        by: ['status'],
        where: { semesterId: id },
        _count: { status: true },
      }),
      this.prisma.registration.groupBy({
        by: ['status'],
        where: { topic: { semesterId: id } },
        _count: { status: true },
      }),
    ]);

    const totalTopics = topicStats.reduce((sum, s) => sum + s._count.status, 0);
    const totalRegistrations = registrationStats.reduce(
      (sum, s) => sum + s._count.status,
      0,
    );

    const getRegCount = (status: string) =>
      registrationStats.find((s) => s.status === status)?._count.status || 0;

    return {
      semester,
      stats: {
        topics: {
          total: totalTopics,
          active:
            topicStats.find((s) => s.status === 'ACTIVE')?._count.status || 0,
          full: topicStats.find((s) => s.status === 'FULL')?._count.status || 0,
          inactive:
            topicStats.find((s) => s.status === 'INACTIVE')?._count.status || 0,
        },
        registrations: {
          total: totalRegistrations,
          pending: getRegCount('PENDING_INSTRUCTOR_REVIEW'),
          accepted: getRegCount('INSTRUCTOR_ACCEPTED'),
          denied: getRegCount('INSTRUCTOR_DENIED'),
          verified: getRegCount('VERIFIED'),
          invalidCredits: getRegCount('INVALID_CREDITS'),
          notEnrolled: getRegCount('NOT_ENROLLED_EDUSOFT'),
          revoked: getRegCount('DEPARTMENT_REVOKED'),
        },
      },
    };
  }
}
