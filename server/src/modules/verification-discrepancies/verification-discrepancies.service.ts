import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  CourseType,
  DiscrepancyType,
  DiscrepancyStatus,
  DiscrepancyAction,
  PreThesisApplicationStatus,
  ThesisEnrollmentStatus,
  ThesisStatus,
  TopicStatus,
} from '@prisma/client';
import {
  getPaginationParams,
  createPaginationMeta,
  getSortParams,
} from '../../common/utils/pagination.util';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type {
  ApplicationRevokedEvent,
  EnrollmentRevokedEvent,
} from '../notifications/notification-events';

@Injectable()
export class VerificationDiscrepanciesService {
  private readonly logger = new Logger(VerificationDiscrepanciesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async detectDiscrepancies(batchId: string): Promise<void> {
    this.logger.log(`Detecting discrepancies for batch ${batchId}`);

    const batch = await this.prisma.enrollmentBatch.findUnique({
      where: { id: batchId },
      include: { enrollments: true },
    });

    if (!batch) {
      throw new BadRequestException('Batch not found');
    }

    const { periodId, courseType, enrollments } = batch;

    // Get TMS applications/enrollments based on course type
    let tmsRecords: Array<{
      studentId: string;
      studentName: string;
      id: string;
    }> = [];

    if (courseType === CourseType.PRE_THESIS) {
      const applications = await this.prisma.preThesisApplication.findMany({
        where: { periodId },
        include: { student: true },
      });
      tmsRecords = applications.map((app) => ({
        studentId: app.student.userId,
        studentName: app.student.fullName,
        id: app.id,
      }));
    } else if (courseType === CourseType.THESIS) {
      const theses = await this.prisma.thesis.findMany({
        where: { periodId },
      });
      tmsRecords = theses.map((t) => ({
        studentId: t.studentUserId,
        studentName: t.studentName,
        id: t.id,
      }));
    }

    this.logger.log(
      `Found ${enrollments.length} enrollments and ${tmsRecords.length} TMS records`,
    );

    // Convert to Maps for efficient lookup
    const edusoftStudents = new Map(enrollments.map((e) => [e.studentId, e]));
    const tmsStudents = new Map(tmsRecords.map((r) => [r.studentId, r]));

    const discrepanciesToCreate = [];

    // Case A: Students in EDUSoft but NOT in TMS
    for (const [studentId, enrollment] of edusoftStudents) {
      if (!tmsStudents.has(studentId)) {
        discrepanciesToCreate.push({
          periodId,
          courseType,
          batchId,
          discrepancyType: DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS,
          studentId,
          studentName: enrollment.studentName,
          relatedEntityId: null,
          status: DiscrepancyStatus.PENDING,
        });
      }
    }

    // Case B: Students in TMS but NOT in EDUSoft
    for (const [studentId, record] of tmsStudents) {
      if (!edusoftStudents.has(studentId)) {
        discrepanciesToCreate.push({
          periodId,
          courseType,
          batchId,
          discrepancyType: DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT,
          studentId,
          studentName: record.studentName,
          relatedEntityId: record.id,
          status: DiscrepancyStatus.PENDING,
        });

        // Auto-flag based on course type
        if (courseType === CourseType.PRE_THESIS) {
          await this.prisma.preThesisApplication.update({
            where: { id: record.id },
            data: {
              status: PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
              adminComment: 'Student not found in EDUSoft enrollment data',
            },
          });
        } else if (courseType === CourseType.THESIS) {
          await this.prisma.thesis.update({
            where: { id: record.id },
            data: {
              enrollmentStatus: ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
              enrollmentAdminComment:
                'Student not found in EDUSoft enrollment data',
            },
          });
        }
      }
    }

    this.logger.log(`Found ${discrepanciesToCreate.length} discrepancies`);

    // Bulk create discrepancies (delete existing for this period+courseType first)
    await this.prisma.$transaction([
      this.prisma.verificationDiscrepancy.deleteMany({
        where: { periodId, courseType },
      }),
      this.prisma.verificationDiscrepancy.createMany({
        data: discrepanciesToCreate,
      }),
    ]);

    this.logger.log('Discrepancies created successfully');
  }

  async findAll(
    filters: {
      periodId?: string;
      courseType?: CourseType;
      status?: DiscrepancyStatus;
      discrepancyType?: DiscrepancyType;
      search?: string;
    },
    pagination?: PaginationDto,
  ) {
    const where = {
      periodId: filters.periodId,
      courseType: filters.courseType,
      status: filters.status,
      discrepancyType: filters.discrepancyType,
      ...(filters.search
        ? {
            OR: [
              {
                studentId: {
                  contains: filters.search,
                  mode: 'insensitive' as const,
                },
              },
              {
                studentName: {
                  contains: filters.search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };

    const { skip, take } = getPaginationParams(pagination);

    const include = {
      batch: {
        select: {
          id: true,
          fileName: true,
          uploadedAt: true,
        },
      },
      resolver: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
    };

    const [data, total] = await Promise.all([
      this.prisma.verificationDiscrepancy.findMany({
        where,
        orderBy: getSortParams(
          pagination,
          ['createdAt', 'studentId', 'discrepancyType', 'status'],
          'createdAt',
          'desc',
        ),
        include,
        skip,
        take,
      }),
      this.prisma.verificationDiscrepancy.count({ where }),
    ]);

    return {
      data,
      meta: createPaginationMeta(total, pagination),
    };
  }

  async getStatistics(periodId: string) {
    const [total, typeA, typeB, pending, resolved, ignored] = await Promise.all(
      [
        this.prisma.verificationDiscrepancy.count({
          where: { periodId },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: {
            periodId,
            discrepancyType: DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS,
          },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: {
            periodId,
            discrepancyType: DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT,
          },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: { periodId, status: DiscrepancyStatus.PENDING },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: { periodId, status: DiscrepancyStatus.RESOLVED },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: { periodId, status: DiscrepancyStatus.IGNORED },
        }),
      ],
    );

    return {
      total,
      typeA,
      typeB,
      pending,
      resolved,
      ignored,
    };
  }

  async resolve(id: string, resolution: string, resolvedBy: string) {
    return this.resolveWithAction(
      id,
      DiscrepancyAction.RESOLVE,
      resolution,
      resolvedBy,
    );
  }

  async ignore(id: string, resolvedBy: string) {
    return this.resolveWithAction(
      id,
      DiscrepancyAction.IGNORE,
      undefined,
      resolvedBy,
    );
  }

  /**
   * Resolve a discrepancy with a specific action that may affect the linked entity.
   */
  async resolveWithAction(
    id: string,
    action: DiscrepancyAction,
    resolution: string | undefined,
    adminId: string,
  ) {
    const discrepancy = await this.prisma.verificationDiscrepancy.findUnique({
      where: { id },
    });
    if (!discrepancy) {
      throw new NotFoundException(`Discrepancy ${id} not found`);
    }
    if (discrepancy.status !== DiscrepancyStatus.PENDING) {
      throw new BadRequestException(
        'Discrepancy is already resolved or ignored',
      );
    }

    // Validate action is appropriate for discrepancy type
    this.validateActionForType(action, discrepancy.discrepancyType);

    // Determine new status based on action
    const newStatus = this.getStatusForAction(action);

    // Update discrepancy
    const updated = await this.prisma.verificationDiscrepancy.update({
      where: { id },
      data: {
        status: newStatus,
        action,
        resolution: resolution || null,
        resolvedBy: adminId,
        resolvedAt:
          action === DiscrepancyAction.AWAITING_STUDENT ? null : new Date(),
      },
    });

    // Perform side effects on linked entity
    await this.applyActionToLinkedEntity(
      discrepancy,
      action,
      resolution,
      adminId,
    );

    return updated;
  }

  /**
   * Bulk resolve discrepancies with a specific action.
   */
  async bulkResolveWithAction(
    ids: string[],
    action: DiscrepancyAction,
    resolution: string | undefined,
    adminId: string,
  ) {
    const discrepancies = await this.prisma.verificationDiscrepancy.findMany({
      where: { id: { in: ids }, status: DiscrepancyStatus.PENDING },
    });

    if (discrepancies.length === 0) {
      throw new BadRequestException('No pending discrepancies found');
    }

    // Validate all discrepancies are compatible with the action
    for (const d of discrepancies) {
      this.validateActionForType(action, d.discrepancyType);
    }

    const newStatus = this.getStatusForAction(action);

    // Update all discrepancies
    await this.prisma.verificationDiscrepancy.updateMany({
      where: { id: { in: discrepancies.map((d) => d.id) } },
      data: {
        status: newStatus,
        action,
        resolution: resolution || null,
        resolvedBy: adminId,
        resolvedAt:
          action === DiscrepancyAction.AWAITING_STUDENT ? null : new Date(),
      },
    });

    // Apply side effects for each discrepancy
    for (const d of discrepancies) {
      await this.applyActionToLinkedEntity(d, action, resolution, adminId);
    }

    return { count: discrepancies.length };
  }

  // Legacy bulk methods — delegate to bulkResolveWithAction
  async bulkResolve(ids: string[], resolution: string, adminId: string) {
    const result = await this.bulkResolveWithAction(
      ids,
      DiscrepancyAction.RESOLVE,
      resolution,
      adminId,
    );
    return { resolved: result.count };
  }

  async bulkIgnore(ids: string[], adminId: string) {
    const result = await this.bulkResolveWithAction(
      ids,
      DiscrepancyAction.IGNORE,
      undefined,
      adminId,
    );
    return { ignored: result.count };
  }

  // ── Private helpers ──────────────────────────────────────────────────

  private validateActionForType(
    action: DiscrepancyAction,
    discrepancyType: DiscrepancyType,
  ) {
    const typeBActions: DiscrepancyAction[] = [
      DiscrepancyAction.REMOVE_APPLICATION,
      DiscrepancyAction.GRANT_EXEMPTION,
      DiscrepancyAction.AWAITING_STUDENT,
    ];
    const typeAActions: DiscrepancyAction[] = [
      DiscrepancyAction.RESOLVE,
      DiscrepancyAction.IGNORE,
    ];

    if (
      discrepancyType === DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS &&
      typeBActions.includes(action)
    ) {
      throw new BadRequestException(
        `Action ${action} is not valid for Type A discrepancies (student in EDUSoft, not in TMS)`,
      );
    }
    if (
      discrepancyType === DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT &&
      typeAActions.includes(action)
    ) {
      throw new BadRequestException(
        `Action ${action} is not valid for Type B discrepancies (student in TMS, not in EDUSoft). Use REMOVE_APPLICATION, GRANT_EXEMPTION, or AWAITING_STUDENT instead`,
      );
    }
  }

  private getStatusForAction(action: DiscrepancyAction): DiscrepancyStatus {
    switch (action) {
      case DiscrepancyAction.AWAITING_STUDENT:
        return DiscrepancyStatus.PENDING;
      case DiscrepancyAction.IGNORE:
        return DiscrepancyStatus.IGNORED;
      default:
        return DiscrepancyStatus.RESOLVED;
    }
  }

  /**
   * Apply the action's side effects to the linked PreThesisApplication or ThesisEnrollment.
   */
  private async applyActionToLinkedEntity(
    discrepancy: {
      relatedEntityId: string | null;
      courseType: CourseType;
      discrepancyType: DiscrepancyType;
    },
    action: DiscrepancyAction,
    resolution: string | undefined,
    adminId: string,
  ) {
    // Only Type B discrepancies have linked entities
    if (
      discrepancy.discrepancyType !==
        DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT ||
      !discrepancy.relatedEntityId
    ) {
      return;
    }

    const entityId = discrepancy.relatedEntityId;

    switch (action) {
      case DiscrepancyAction.REMOVE_APPLICATION:
        await this.removeApplication(
          entityId,
          discrepancy.courseType,
          resolution,
          adminId,
        );
        break;
      case DiscrepancyAction.GRANT_EXEMPTION:
        await this.grantExemption(
          entityId,
          discrepancy.courseType,
          resolution,
          adminId,
        );
        break;
      case DiscrepancyAction.AWAITING_STUDENT:
        // No entity changes — application stays NOT_ENROLLED_EDUSOFT
        break;
    }
  }

  /**
   * Revoke the linked application/enrollment (ADMIN_REVOKED) and handle slot management.
   */
  private async removeApplication(
    entityId: string,
    courseType: CourseType,
    resolution: string | undefined,
    adminId: string,
  ) {
    if (courseType === CourseType.PRE_THESIS) {
      const application = await this.prisma.preThesisApplication.findUnique({
        where: { id: entityId },
        include: {
          student: { select: { id: true, fullName: true } },
          topic: {
            select: {
              id: true,
              topicCode: true,
              title: true,
              instructorId: true,
            },
          },
        },
      });
      if (!application) return;

      const wasAccepted =
        application.status === PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED ||
        application.status === PreThesisApplicationStatus.VERIFIED;

      await this.prisma.$transaction(async (prisma) => {
        await prisma.preThesisApplication.update({
          where: { id: entityId },
          data: {
            status: PreThesisApplicationStatus.ADMIN_REVOKED,
            adminComment:
              resolution ||
              'Revoked via discrepancy resolution: student not enrolled in EDUSoft',
          },
        });

        // Decrement topic slot if was accepted/verified
        if (wasAccepted) {
          await prisma.preThesisTopic.update({
            where: { id: application.topic.id },
            data: {
              currentStudents: { decrement: 1 },
              status: TopicStatus.ACTIVE,
            },
          });
        }
      });

      this.eventEmitter.emit(NOTIFICATION_EVENTS.APPLICATION_REVOKED, {
        applicationId: application.id,
        studentId: application.student.id,
        instructorId: application.topic.instructorId,
        topicCode: application.topic.topicCode,
        topicTitle: application.topic.title,
        adminComment: resolution || 'Student not enrolled in EDUSoft course',
      } as ApplicationRevokedEvent);
    } else if (courseType === CourseType.THESIS) {
      const thesis = await this.prisma.thesis.findUnique({
        where: { id: entityId },
      });
      if (!thesis) return;

      await this.prisma.thesis.update({
        where: { id: entityId },
        data: {
          enrollmentStatus: ThesisEnrollmentStatus.ADMIN_REVOKED,
          // Past IN_PROGRESS there may be grades, so dropping needs the forced
          // revoke in ThesisService
          ...(thesis.status === ThesisStatus.IN_PROGRESS && {
            status: ThesisStatus.DROPPED,
          }),
          enrollmentAdminComment:
            resolution ||
            'Revoked via discrepancy resolution: student not enrolled in EDUSoft',
          enrollmentVerifiedBy: adminId,
          enrollmentVerifiedAt: new Date(),
        },
      });

      this.eventEmitter.emit(NOTIFICATION_EVENTS.ENROLLMENT_REVOKED, {
        enrollmentId: thesis.id,
        studentId: thesis.studentId,
        instructorId: thesis.instructorId,
        thesisTitle: thesis.thesisTitle,
        comment: resolution || 'Student not enrolled in EDUSoft course',
      } as EnrollmentRevokedEvent);
    }
  }

  /**
   * Revert the linked entity back to its pre-verification status.
   * Pre-thesis → INSTRUCTOR_ACCEPTED, Thesis → PENDING_VERIFICATION
   */
  private async grantExemption(
    entityId: string,
    courseType: CourseType,
    resolution: string | undefined,
    adminId: string,
  ) {
    if (courseType === CourseType.PRE_THESIS) {
      await this.prisma.preThesisApplication.update({
        where: { id: entityId },
        data: {
          status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
          adminComment:
            resolution || 'Exempted from EDUSoft enrollment requirement',
          verifiedBy: adminId,
          verifiedAt: new Date(),
        },
      });
    } else if (courseType === CourseType.THESIS) {
      await this.prisma.thesis.update({
        where: { id: entityId },
        data: {
          enrollmentStatus: ThesisEnrollmentStatus.PENDING_VERIFICATION,
          enrollmentAdminComment:
            resolution || 'Exempted from EDUSoft enrollment requirement',
          enrollmentVerifiedBy: adminId,
          enrollmentVerifiedAt: new Date(),
        },
      });
    }
  }

  async exportDiscrepancies(
    periodId: string,
    courseType?: string,
    status?: string,
  ) {
    const where: Record<string, unknown> = { periodId };
    if (courseType) where.courseType = courseType;
    if (status) where.status = status;

    return this.prisma.verificationDiscrepancy.findMany({
      where,
      include: {
        batch: {
          select: {
            id: true,
            fileName: true,
            uploadedAt: true,
          },
        },
        resolver: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
