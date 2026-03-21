import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ThesisEnrollmentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type {
  EnrollmentRevokedEvent,
  VerificationCompleteEvent,
} from '../notifications/notification-events';
import {
  createPaginationMeta,
  getPaginationParams,
  getSortParams,
} from '../../common/utils/pagination.util';
import { VerifyEnrollmentDto } from './dto/verify-enrollment.dto';
import { EnrollmentFilterDto } from './dto/enrollment-filter.dto';
import { BatchVerifyDto } from './dto/batch-verify.dto';
import { assertPeriodStatus } from '../../common/utils/period-status.util';

@Injectable()
export class ThesisEnrollmentsService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  /**
   * Find all thesis enrollments with filters (admin)
   */
  async findAll(filters?: EnrollmentFilterDto) {
    const where: Prisma.ThesisEnrollmentWhereInput = {};

    if (filters?.periodId) {
      where.periodId = filters.periodId;
    }

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.studentId) {
      where.studentId = filters.studentId;
    }

    if (filters?.search) {
      where.OR = [
        { student: { fullName: { contains: filters.search, mode: 'insensitive' } } },
        { student: { userId: { contains: filters.search, mode: 'insensitive' } } },
        { thesis: { thesisTitle: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }

    const { skip, take } = getPaginationParams(filters);

    // Build sort params — map 'studentName' to nested student.fullName
    let orderBy: Record<string, unknown> | Record<string, unknown>[];
    if (filters?.sortBy === 'studentName') {
      orderBy = { student: { fullName: filters.sortOrder ?? 'asc' } };
    } else {
      orderBy = getSortParams(
        filters,
        ['status', 'createdAt', 'verifiedAt'],
        'createdAt',
        'desc',
      );
    }

    const [enrollments, total] = await Promise.all([
      this.prisma.thesisEnrollment.findMany({
        where,
        skip,
        take,
        include: {
          student: {
            select: {
              id: true,
              userId: true,
              fullName: true,
              email: true,
              program: true,
              major: true,
            },
          },
          period: {
            select: {
              id: true,
              code: true,
              name: true,
              academicYear: true,
            },
          },
          thesis: {
            select: {
              id: true,
              thesisTitle: true,
              instructor: {
                select: {
                  id: true,
                  userId: true,
                  fullName: true,
                  email: true,
                },
              },
            },
          },
        },
        orderBy,
      }),
      this.prisma.thesisEnrollment.count({ where }),
    ]);

    return {
      data: enrollments,
      meta: createPaginationMeta(total, filters),
    };
  }

  /**
   * Get enrollment statistics for a period
   */
  async getStats(periodId: string) {
    const [total, pendingVerification, verified, notEnrolled, invalidCredits, revoked, pendingCreditUpdate] =
      await Promise.all([
        this.prisma.thesisEnrollment.count({ where: { periodId } }),
        this.prisma.thesisEnrollment.count({ where: { periodId, status: ThesisEnrollmentStatus.PENDING_VERIFICATION } }),
        this.prisma.thesisEnrollment.count({ where: { periodId, status: ThesisEnrollmentStatus.VERIFIED } }),
        this.prisma.thesisEnrollment.count({ where: { periodId, status: ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT } }),
        this.prisma.thesisEnrollment.count({ where: { periodId, status: ThesisEnrollmentStatus.INVALID_CREDITS } }),
        this.prisma.thesisEnrollment.count({ where: { periodId, status: ThesisEnrollmentStatus.ADMIN_REVOKED } }),
        this.prisma.thesisEnrollment.count({ where: { periodId, status: ThesisEnrollmentStatus.PENDING_CREDIT_UPDATE } }),
      ]);

    return { total, pendingVerification, verified, notEnrolled, invalidCredits, revoked, pendingCreditUpdate };
  }

  /**
   * Bulk revoke thesis enrollments
   */
  async bulkRevoke(ids: string[], adminId: string, comment?: string) {
    const enrollments = await this.prisma.thesisEnrollment.findMany({
      where: { id: { in: ids } },
      include: {
        thesis: { select: { thesisTitle: true, instructorId: true } },
      },
    });

    // Validate periods are not archived
    const periodIds = [...new Set(enrollments.map((e) => e.periodId))];
    const periods = await this.prisma.period.findMany({
      where: { id: { in: periodIds } },
    });
    for (const period of periods) {
      assertPeriodStatus(
        period,
        ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
        'revoke enrollment',
      );
    }

    await this.prisma.thesisEnrollment.updateMany({
      where: { id: { in: ids } },
      data: {
        status: ThesisEnrollmentStatus.ADMIN_REVOKED,
        adminComment: comment,
        verifiedBy: adminId,
        verifiedAt: new Date(),
      },
    });

    // Emit events for each enrollment
    for (const enrollment of enrollments) {
      this.eventEmitter.emit(NOTIFICATION_EVENTS.ENROLLMENT_REVOKED, {
        enrollmentId: enrollment.id,
        studentId: enrollment.studentId,
        instructorId: enrollment.thesis?.instructorId,
        thesisTitle: enrollment.thesis?.thesisTitle,
        comment,
      } as EnrollmentRevokedEvent);
    }

    return { revoked: enrollments.length };
  }

  /**
   * Export enrollments for a period (returns all matching data)
   */
  async exportEnrollments(periodId: string, status?: ThesisEnrollmentStatus) {
    const where: Prisma.ThesisEnrollmentWhereInput = { periodId };
    if (status) where.status = status;

    return this.prisma.thesisEnrollment.findMany({
      where,
      include: {
        student: { select: { userId: true, fullName: true, major: true } },
        thesis: { select: { thesisTitle: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Find enrollments by period ID
   */
  async findByPeriod(periodId: string) {
    // Verify period exists
    const period = await this.prisma.period.findUnique({
      where: { id: periodId },
    });

    if (!period) {
      throw new NotFoundException('Period not found');
    }

    return this.prisma.thesisEnrollment.findMany({
      where: { periodId },
      include: {
        student: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            program: true,
            major: true,
          },
        },
        thesis: {
          select: {
            id: true,
            thesisTitle: true,
            instructor: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Find enrollments for a specific thesis
   * Accessible by instructor (if they own the thesis) or admin
   */
  async findByThesis(thesisId: string, userId: string, userRole: string) {
    // Verify thesis exists
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        instructor: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Check authorization: instructor must own the thesis (unless admin)
    if (userRole !== 'ADMIN' && thesis.instructorId !== userId) {
      throw new ForbiddenException(
        'Not authorized to view enrollments for this thesis',
      );
    }

    return this.prisma.thesisEnrollment.findMany({
      where: { thesisId },
      include: {
        student: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            program: true,
            major: true,
          },
        },
        period: {
          select: {
            id: true,
            code: true,
            name: true,
            academicYear: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Verify a single enrollment (admin only)
   */
  async verify(id: string, dto: VerifyEnrollmentDto, adminId: string) {
    // Check if enrollment exists
    const enrollment = await this.prisma.thesisEnrollment.findUnique({
      where: { id },
      include: {
        student: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
          },
        },
        thesis: {
          select: {
            id: true,
            thesisTitle: true,
          },
        },
      },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    // Validate period status
    const period = await this.prisma.period.findUnique({
      where: { id: enrollment.periodId },
    });
    if (period) {
      assertPeriodStatus(period, ['REVIEW', 'VERIFICATION'], 'verify enrollment');
    }

    // Update enrollment with verification details
    const updated = await this.prisma.thesisEnrollment.update({
      where: { id },
      data: {
        status: dto.status,
        adminComment: dto.adminComment,
        creditsVerified: dto.creditsVerified,
        verifiedBy: adminId,
        verifiedAt: new Date(),
      },
      include: {
        student: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            program: true,
            major: true,
          },
        },
        period: {
          select: {
            id: true,
            code: true,
            name: true,
            academicYear: true,
          },
        },
        thesis: {
          select: {
            id: true,
            thesisTitle: true,
            instructor: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    // Notify student of verification result
    this.eventEmitter.emit(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE, {
      enrollmentId: updated.id,
      studentId: updated.student.id,
      instructorId: updated.thesis.instructor.id,
      status: dto.status,
      thesisTitle: updated.thesis.thesisTitle,
      courseType: 'THESIS',
    } as VerificationCompleteEvent);

    return updated;
  }

  /**
   * Batch verify enrollments from EDUSoft data (admin only)
   */
  async verifyBatch(dto: BatchVerifyDto, adminId: string) {
    // Verify period exists
    const period = await this.prisma.period.findUnique({
      where: { id: dto.periodId },
    });

    if (!period) {
      throw new NotFoundException('Period not found');
    }

    assertPeriodStatus(period, ['REVIEW', 'VERIFICATION'], 'batch verify enrollments');

    // Verify all enrollments exist and belong to the period
    const enrollmentIds = dto.enrollmentData.map((data) => data.enrollmentId);
    const enrollments = await this.prisma.thesisEnrollment.findMany({
      where: {
        id: { in: enrollmentIds },
        periodId: dto.periodId,
      },
      include: {
        student: { select: { id: true } },
        thesis: {
          select: {
            thesisTitle: true,
            instructor: { select: { id: true } },
          },
        },
      },
    });

    if (enrollments.length !== enrollmentIds.length) {
      throw new BadRequestException(
        'Some enrollments not found or do not belong to the specified period',
      );
    }

    // Perform batch update
    const results = {
      total: dto.enrollmentData.length,
      verified: 0,
      notEnrolled: 0,
      invalidCredits: 0,
      revoked: 0,
      errors: [] as string[],
    };

    const enrollmentMap = new Map(enrollments.map((e) => [e.id, e]));

    const updatePromises = dto.enrollmentData.map(async (data) => {
      try {
        await this.prisma.thesisEnrollment.update({
          where: { id: data.enrollmentId },
          data: {
            status: data.status,
            adminComment: data.adminComment,
            creditsVerified: data.creditsVerified,
            verifiedBy: adminId,
            verifiedAt: new Date(),
          },
        });

        // Notify student of verification result (skip ADMIN_REVOKED — has its own event)
        if (data.status !== ThesisEnrollmentStatus.ADMIN_REVOKED) {
          const enrollment = enrollmentMap.get(data.enrollmentId);
          if (enrollment) {
            this.eventEmitter.emit(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE, {
              enrollmentId: data.enrollmentId,
              studentId: enrollment.student.id,
              instructorId: enrollment.thesis?.instructor?.id,
              status: data.status,
              thesisTitle: enrollment.thesis?.thesisTitle,
              courseType: 'THESIS',
            } as VerificationCompleteEvent);
          }
        }

        // Count by status
        switch (data.status) {
          case ThesisEnrollmentStatus.VERIFIED:
            results.verified++;
            break;
          case ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT:
            results.notEnrolled++;
            break;
          case ThesisEnrollmentStatus.INVALID_CREDITS:
            results.invalidCredits++;
            break;
          case ThesisEnrollmentStatus.ADMIN_REVOKED:
            results.revoked++;
            break;
        }
      } catch (error) {
        results.errors.push(
          `Failed to update enrollment ${data.enrollmentId}: ${error.message}`,
        );
      }
    });

    await Promise.all(updatePromises);

    return {
      message: 'Batch verification completed',
      results,
    };
  }

  /**
   * Revoke a single thesis enrollment (Admin only)
   */
  async revoke(id: string, adminId: string, comment?: string) {
    const enrollment = await this.prisma.thesisEnrollment.findUnique({
      where: { id },
    });

    if (!enrollment) {
      throw new NotFoundException(`Enrollment ${id} not found`);
    }

    // Validate period is not archived
    const period = await this.prisma.period.findUnique({
      where: { id: enrollment.periodId },
    });
    if (period) {
      assertPeriodStatus(
        period,
        ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
        'revoke enrollment',
      );
    }

    const updated = await this.prisma.thesisEnrollment.update({
      where: { id },
      data: {
        status: ThesisEnrollmentStatus.ADMIN_REVOKED,
        adminComment: comment,
        verifiedBy: adminId,
        verifiedAt: new Date(),
      },
      include: {
        thesis: {
          select: { thesisTitle: true, instructorId: true },
        },
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.ENROLLMENT_REVOKED, {
      enrollmentId: updated.id,
      studentId: updated.studentId,
      instructorId: updated.thesis.instructorId,
      thesisTitle: updated.thesis.thesisTitle,
      comment,
    } as EnrollmentRevokedEvent);

    return updated;
  }
}
