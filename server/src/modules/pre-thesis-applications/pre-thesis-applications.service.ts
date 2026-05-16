import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PeriodStatus,
  PreThesisApplicationStatus,
  TopicStatus,
  Prisma,
} from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppConfigService } from '../../shared/services/config.service';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type {
  ApplicationSubmittedEvent,
  ApplicationReviewedEvent,
  ApplicationRevokedEvent,
  ApplicationWithdrawnEvent,
} from '../notifications/notification-events';
import {
  createPaginationMeta,
  getPaginationParams,
  getSortParams,
} from '../../common/utils/pagination.util';
import { PreThesisApplicationStatus as AppStatus } from '@prisma/client';
import { ApplyTopicDto } from './dto/apply-topic.dto';
import { ApplicationFilterDto } from './dto/application-filter.dto';
import {
  ReviewApplicationDto,
  ReviewDecision,
} from './dto/review-application.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { AdminUpdateApplicationDto } from './dto/admin-update-application.dto';
import { PreThesisApplicationsGateway } from './pre-thesis-applications.gateway';
import { assertPeriodStatus } from '../../common/utils/period-status.util';

@Injectable()
export class PreThesisApplicationsService {
  constructor(
    private prisma: PrismaService,
    private configService: AppConfigService,
    private applicationsGateway: PreThesisApplicationsGateway,
    private eventEmitter: EventEmitter2,
  ) {}

  /**
   * Get application statistics for a period (Admin dashboard)
   */
  async getStats(periodId: string) {
    const where = { periodId };
    const [
      total,
      pendingReview,
      accepted,
      denied,
      verified,
      invalidCredits,
      notEnrolled,
      revoked,
      pendingCreditUpdate,
    ] = await Promise.all([
      this.prisma.preThesisApplication.count({ where }),
      this.prisma.preThesisApplication.count({
        where: { ...where, status: AppStatus.PENDING_INSTRUCTOR_REVIEW },
      }),
      this.prisma.preThesisApplication.count({
        where: { ...where, status: AppStatus.INSTRUCTOR_ACCEPTED },
      }),
      this.prisma.preThesisApplication.count({
        where: { ...where, status: AppStatus.INSTRUCTOR_DENIED },
      }),
      this.prisma.preThesisApplication.count({
        where: { ...where, status: AppStatus.VERIFIED },
      }),
      this.prisma.preThesisApplication.count({
        where: { ...where, status: AppStatus.INVALID_CREDITS },
      }),
      this.prisma.preThesisApplication.count({
        where: { ...where, status: AppStatus.NOT_ENROLLED_EDUSOFT },
      }),
      this.prisma.preThesisApplication.count({
        where: { ...where, status: AppStatus.ADMIN_REVOKED },
      }),
      this.prisma.preThesisApplication.count({
        where: { ...where, status: AppStatus.PENDING_CREDIT_UPDATE },
      }),
    ]);

    return {
      total,
      pendingReview,
      accepted,
      denied,
      verified,
      invalidCredits,
      notEnrolled,
      revoked,
      pendingCreditUpdate,
    };
  }

  /**
   * Check if registration is open based on period or global config
   * Priority: Period-based > Global config
   */
  private isRegistrationOpenForPeriod(
    period: {
      status: PeriodStatus;
      registrationStartDate: Date | null;
      registrationEndDate: Date | null;
    } | null,
  ): { open: boolean; reason?: string } {
    // If period exists, use period-based validation
    if (period) {
      if (period.status !== 'REGISTRATION') {
        return {
          open: false,
          reason: `Period is in ${period.status} phase, not REGISTRATION`,
        };
      }

      const now = new Date();
      if (period.registrationStartDate && now < period.registrationStartDate) {
        return {
          open: false,
          reason: 'Registration period has not started yet',
        };
      }
      if (period.registrationEndDate && now > period.registrationEndDate) {
        return { open: false, reason: 'Registration period has ended' };
      }

      return { open: true };
    }

    // Fallback to global config
    const now = new Date();
    const startDate = new Date(
      this.configService.appConfig.registrationStartDate,
    );
    const endDate = new Date(this.configService.appConfig.registrationEndDate);

    if (now < startDate || now > endDate) {
      return { open: false, reason: 'Registration period is closed' };
    }

    return { open: true };
  }

  async applyForTopic(studentId: string, applyDto: ApplyTopicDto) {
    // Step 1: Check if topic exists and is active
    const topic = await this.prisma.preThesisTopic.findUnique({
      where: { id: applyDto.topicId },
      include: {
        instructor: true,
        period: true,
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    // Step 2: Check if registration period is open (period-based or global)
    const registrationCheck = this.isRegistrationOpenForPeriod(topic.period);
    if (!registrationCheck.open) {
      throw new BadRequestException(
        registrationCheck.reason || 'Registration period is closed',
      );
    }

    if (topic.status !== TopicStatus.ACTIVE) {
      throw new BadRequestException('Topic is not available for registration');
    }

    if (topic.currentStudents >= topic.maxStudents) {
      throw new BadRequestException('Topic is full');
    }

    // Steps 3-5 wrapped in a transaction to prevent race conditions on slot limits
    const maxApplications =
      topic.period?.maxApplicationsPerStudent ??
      this.configService.appConfig.maxApplicationsPerStudent;

    const application = await this.prisma.$transaction(async (prisma) => {
      // Step 3: Check if student already applied to this topic
      const existingApplication =
        await prisma.preThesisApplication.findUnique({
          where: {
            studentId_topicId: {
              studentId: studentId,
              topicId: applyDto.topicId,
            },
          },
        });

      if (existingApplication) {
        throw new ConflictException('Already applied to this topic');
      }

      // Step 4: Check maximum applications limit (per period if available)
      const applicationCountWhere: Prisma.PreThesisApplicationWhereInput = {
        studentId: studentId,
        status: {
          notIn: [
            PreThesisApplicationStatus.INSTRUCTOR_DENIED,
            PreThesisApplicationStatus.ADMIN_REVOKED,
          ],
        },
      };

      if (topic.periodId) {
        applicationCountWhere.periodId = topic.periodId;
      }

      const applicationCount = await prisma.preThesisApplication.count({
        where: applicationCountWhere,
      });

      if (applicationCount >= maxApplications) {
        throw new BadRequestException(
          `Maximum application limit (${maxApplications}) reached for this period`,
        );
      }

      // Re-check topic slot availability inside transaction
      const freshTopic = await prisma.preThesisTopic.findUnique({
        where: { id: applyDto.topicId },
        select: { currentStudents: true, maxStudents: true, status: true },
      });

      if (!freshTopic || freshTopic.status !== TopicStatus.ACTIVE) {
        throw new BadRequestException('Topic is not available for registration');
      }

      if (freshTopic.currentStudents >= freshTopic.maxStudents) {
        throw new BadRequestException('Topic is full');
      }

      // Step 5: Create application
      return prisma.preThesisApplication.create({
        data: {
          studentId: studentId,
          topicId: applyDto.topicId,
          periodId: topic.periodId,
          motivationLetter: applyDto.motivationLetter,
          status: PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW,
        },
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
          topic: {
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
          },
        },
      });
    });

    // Step 6: Send notifications (outside transaction)
    this.applicationsGateway.notifyNewApplication(application);
    this.eventEmitter.emit(NOTIFICATION_EVENTS.APPLICATION_SUBMITTED, {
      applicationId: application.id,
      studentId: application.student.id,
      studentName: application.student.fullName,
      studentUserId: application.student.userId,
      instructorId: application.topic.instructor.id,
      topicCode: application.topic.topicCode,
      topicTitle: application.topic.title,
    } as ApplicationSubmittedEvent);

    return application;
  }

  async reviewApplication(
    instructorId: string,
    reviewDto: ReviewApplicationDto,
  ) {
    // Step 1: Verify instructor owns the topic
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: reviewDto.applicationId },
      include: {
        topic: {
          include: {
            instructor: true,
          },
        },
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
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.topic.instructorId !== instructorId) {
      throw new ForbiddenException('Not authorized to review this application');
    }

    // Step 2: Check current status
    if (
      application.status !==
      PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW
    ) {
      throw new BadRequestException('Application already reviewed');
    }

    // Step 2.5: Validate period status
    const period = await this.prisma.period.findUnique({
      where: { id: application.topic.periodId },
    });
    if (period) {
      assertPeriodStatus(
        period,
        ['REGISTRATION', 'REVIEW'],
        'review application',
      );
    }

    // Step 3: Handle acceptance or rejection using transaction
    const updated = await this.prisma.$transaction(async (prisma) => {
      if (reviewDto.decision === ReviewDecision.ACCEPT) {
        // Check if topic is full
        const topic = await prisma.preThesisTopic.findUnique({
          where: { id: application.topicId },
        });

        if (topic.currentStudents >= topic.maxStudents) {
          throw new BadRequestException('Topic is full');
        }

        // Check if student already has an accepted/verified application for this period
        const existingAcceptedApplication =
          await prisma.preThesisApplication.findFirst({
            where: {
              studentId: application.studentId,
              periodId: topic.periodId,
              status: {
                in: [
                  PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
                  PreThesisApplicationStatus.VERIFIED,
                ],
              },
            },
          });

        if (existingAcceptedApplication) {
          throw new BadRequestException(
            'Student already has an accepted application for this period',
          );
        }

        // Update application status
        const updatedApplication = await prisma.preThesisApplication.update({
          where: { id: reviewDto.applicationId },
          data: {
            status: PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
            reviewedBy: instructorId,
            reviewedAt: new Date(),
            instructorComment: reviewDto.comment,
          },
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
            topic: true,
          },
        });

        // Increment topic slot count
        await prisma.preThesisTopic.update({
          where: { id: application.topicId },
          data: {
            currentStudents: {
              increment: 1,
            },
            // Set to FULL if all slots are taken
            status:
              topic.currentStudents + 1 >= topic.maxStudents
                ? TopicStatus.FULL
                : topic.status,
          },
        });

        return updatedApplication;
      } else {
        // Handle rejection
        return await prisma.preThesisApplication.update({
          where: { id: reviewDto.applicationId },
          data: {
            status: PreThesisApplicationStatus.INSTRUCTOR_DENIED,
            reviewedBy: instructorId,
            reviewedAt: new Date(),
            instructorComment: reviewDto.comment,
          },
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
            topic: true,
          },
        });
      }
    });

    // Step 4: Send notifications
    this.applicationsGateway.notifyStatusChange(updated);
    this.eventEmitter.emit(NOTIFICATION_EVENTS.APPLICATION_REVIEWED, {
      applicationId: updated.id,
      studentId: updated.student.id,
      instructorId,
      decision:
        reviewDto.decision === ReviewDecision.ACCEPT ? 'ACCEPT' : 'REJECT',
      topicCode: updated.topic.topicCode,
      topicTitle: updated.topic.title,
      comment: reviewDto.comment,
    } as ApplicationReviewedEvent);

    return updated;
  }

  async getMyApplications(studentId: string, filterDto?: ApplicationFilterDto) {
    const where: Prisma.PreThesisApplicationWhereInput = { studentId };

    if (filterDto?.status) {
      where.status = filterDto.status;
    }

    // Filter by period
    if (filterDto?.periodId) {
      where.periodId = filterDto.periodId;
    }

    return this.prisma.preThesisApplication.findMany({
      where,
      include: {
        topic: {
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
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getInstructorApplications(
    instructorId: string,
    filterDto?: ApplicationFilterDto,
  ) {
    const where: Prisma.PreThesisApplicationWhereInput = {
      topic: {
        instructorId,
      },
    };

    // Filter by status if provided
    if (filterDto?.status) {
      where.status = filterDto.status;
    }

    // Filter by period if provided
    if (filterDto?.periodId) {
      where.periodId = filterDto.periodId;
    }

    // Search by student name, student ID, or topic title (including unaccented name)
    if (filterDto?.search) {
      const searchTerm = filterDto.search.trim();
      const unaccentedIds =
        await this.getStudentIdsByUnaccentedName(searchTerm);
      where.OR = [
        {
          student: { fullName: { contains: searchTerm, mode: 'insensitive' } },
        },
        { student: { userId: { contains: searchTerm, mode: 'insensitive' } } },
        { topic: { title: { contains: searchTerm, mode: 'insensitive' } } },
        ...(unaccentedIds.length > 0
          ? [{ studentId: { in: unaccentedIds } }]
          : []),
      ];
    }

    const { skip, take } = getPaginationParams(filterDto);
    const orderBy = getSortParams(
      filterDto,
      ['createdAt', 'status', 'student.fullName'],
      'createdAt',
      'desc',
    );

    const [applications, total] = await Promise.all([
      this.prisma.preThesisApplication.findMany({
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
          topic: true,
        },
        orderBy,
      }),
      this.prisma.preThesisApplication.count({ where }),
    ]);

    return {
      data: applications,
      meta: createPaginationMeta(total, filterDto),
    };
  }

  /**
   * Bulk review applications (accept or deny multiple at once)
   * Only processes PENDING_INSTRUCTOR_REVIEW applications owned by the instructor
   */
  async bulkReviewApplications(
    instructorId: string,
    applicationIds: string[],
    decision: ReviewDecision,
    comment?: string,
  ) {
    const results: {
      succeeded: string[];
      failed: { id: string; reason: string }[];
    } = {
      succeeded: [],
      failed: [],
    };

    for (const appId of applicationIds) {
      try {
        await this.reviewApplication(instructorId, {
          applicationId: appId,
          decision,
          comment,
        });
        results.succeeded.push(appId);
      } catch (error) {
        results.failed.push({
          id: appId,
          reason: error.message || 'Unknown error',
        });
      }
    }

    return results;
  }

  async withdrawApplication(studentId: string, applicationId: string) {
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        student: { select: { id: true, fullName: true } },
        topic: {
          select: {
            topicCode: true,
            instructorId: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.studentId !== studentId) {
      throw new ForbiddenException(
        'Not authorized to withdraw this application',
      );
    }

    // Can only withdraw if pending or denied
    if (
      application.status !==
        PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW &&
      application.status !== PreThesisApplicationStatus.INSTRUCTOR_DENIED
    ) {
      throw new BadRequestException('Cannot withdraw this application');
    }

    const previousStatus = application.status;

    await this.prisma.preThesisApplication.delete({
      where: { id: applicationId },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.APPLICATION_WITHDRAWN, {
      applicationId,
      studentId: application.student.id,
      studentName: application.student.fullName,
      instructorId: application.topic.instructorId,
      topicCode: application.topic.topicCode,
      previousStatus,
    } as ApplicationWithdrawnEvent);

    return { message: 'Application withdrawn successfully' };
  }

  async updateApplication(
    studentId: string,
    applicationId: string,
    updateDto: UpdateApplicationDto,
  ) {
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.studentId !== studentId) {
      throw new ForbiddenException('Not authorized to update this application');
    }

    // Can only update if pending
    if (
      application.status !==
      PreThesisApplicationStatus.PENDING_INSTRUCTOR_REVIEW
    ) {
      throw new BadRequestException('Cannot update this application');
    }

    return this.prisma.preThesisApplication.update({
      where: { id: applicationId },
      data: updateDto,
      include: {
        topic: {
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
        },
      },
    });
  }

  async getAllApplications(filterDto?: ApplicationFilterDto) {
    const where: Prisma.PreThesisApplicationWhereInput = {};

    // Filter by period
    if (filterDto?.periodId) {
      where.periodId = filterDto.periodId;
    }

    if (filterDto?.status) {
      where.status = filterDto.status;
    }

    // Search by student name, student ID, or topic title (including unaccented name)
    if (filterDto?.search) {
      const searchTerm = filterDto.search.trim();
      const unaccentedIds =
        await this.getStudentIdsByUnaccentedName(searchTerm);
      where.OR = [
        {
          student: { fullName: { contains: searchTerm, mode: 'insensitive' } },
        },
        { student: { userId: { contains: searchTerm, mode: 'insensitive' } } },
        { topic: { title: { contains: searchTerm, mode: 'insensitive' } } },
        ...(unaccentedIds.length > 0
          ? [{ studentId: { in: unaccentedIds } }]
          : []),
      ];
    }

    const { skip, take } = getPaginationParams(filterDto);

    // Dynamic sorting with field whitelisting
    const allowedSortFields = ['status', 'createdAt', 'studentName'];
    const sortField =
      filterDto?.sortBy && allowedSortFields.includes(filterDto.sortBy)
        ? filterDto.sortBy
        : null;
    let orderBy: Record<string, unknown> | Record<string, unknown>[];

    if (sortField === 'studentName') {
      const order = filterDto?.sortOrder ?? 'desc';
      orderBy = { student: { fullName: order } };
    } else {
      orderBy = getSortParams(
        filterDto,
        ['status', 'createdAt'],
        'createdAt',
        'desc',
      );
    }

    const [applications, total] = await Promise.all([
      this.prisma.preThesisApplication.findMany({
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
          topic: {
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
          },
        },
        orderBy,
      }),
      this.prisma.preThesisApplication.count({ where }),
    ]);

    return {
      data: applications,
      meta: createPaginationMeta(total, filterDto),
    };
  }

  // ============ APPLICATION DETAIL ============

  async getApplicationDetail(studentId: string, applicationId: string) {
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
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
        topic: {
          include: {
            instructor: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
              },
            },
            period: true,
          },
        },
        period: true,
        preThesis: {
          select: { id: true },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.studentId !== studentId) {
      throw new ForbiddenException('Not authorized to view this application');
    }

    return application;
  }

  async getApplicationDetailForInstructor(
    instructorId: string,
    applicationId: string,
  ) {
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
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
        topic: {
          include: {
            instructor: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
              },
            },
            period: true,
          },
        },
        period: true,
        preThesis: {
          select: { id: true },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    // Verify instructor owns the topic
    if (application.topic.instructorId !== instructorId) {
      throw new ForbiddenException('Not authorized to view this application');
    }

    return application;
  }

  /**
   * Revoke a pre-thesis application (admin only)
   */
  async revokeApplication(applicationId: string, adminComment?: string) {
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        student: { select: { id: true, fullName: true } },
        topic: {
          select: {
            id: true,
            topicCode: true,
            title: true,
            instructorId: true,
            periodId: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    // Can only revoke accepted or verification-stage applications
    const revokableStatuses: PreThesisApplicationStatus[] = [
      PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
      PreThesisApplicationStatus.VERIFIED,
      PreThesisApplicationStatus.INVALID_CREDITS,
      PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
      PreThesisApplicationStatus.PENDING_CREDIT_UPDATE,
    ];

    if (!revokableStatuses.includes(application.status)) {
      throw new BadRequestException(
        'Can only revoke applications that have been accepted or are in verification',
      );
    }

    // Validate period status
    const period = await this.prisma.period.findUnique({
      where: { id: application.topic.periodId },
    });
    if (period) {
      assertPeriodStatus(
        period,
        ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
        'revoke application',
      );
    }

    const wasAccepted =
      application.status === PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED ||
      application.status === PreThesisApplicationStatus.VERIFIED;

    const updated = await this.prisma.$transaction(async (prisma) => {
      const result = await prisma.preThesisApplication.update({
        where: { id: applicationId },
        data: {
          status: PreThesisApplicationStatus.ADMIN_REVOKED,
          adminComment,
        },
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

      // Decrement topic slot if was accepted/verified
      if (wasAccepted) {
        const currentTopic = await prisma.preThesisTopic.findUnique({
          where: { id: application.topic.id },
          select: { status: true },
        });
        await prisma.preThesisTopic.update({
          where: { id: application.topic.id },
          data: {
            currentStudents: { decrement: 1 },
            // Only restore to ACTIVE if the topic was FULL; preserve other statuses (e.g., INACTIVE)
            ...(currentTopic?.status === TopicStatus.FULL && {
              status: TopicStatus.ACTIVE,
            }),
          },
        });
      }

      // Delete associated PreThesis if it exists (created on verification)
      await prisma.preThesis.deleteMany({
        where: { applicationId },
      });

      return result;
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.APPLICATION_REVOKED, {
      applicationId: updated.id,
      studentId: updated.student.id,
      instructorId: updated.topic.instructorId,
      topicCode: updated.topic.topicCode,
      topicTitle: updated.topic.title,
      adminComment,
    } as ApplicationRevokedEvent);

    return updated;
  }

  /**
   * Hard-delete an application (admin only).
   * Handles slot decrement and associated PreThesis cleanup.
   */
  async adminDeleteApplication(applicationId: string) {
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        topic: {
          select: {
            id: true,
            currentStudents: true,
          },
        },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    const slotConsumed =
      application.status === PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED ||
      application.status === PreThesisApplicationStatus.VERIFIED ||
      application.status === PreThesisApplicationStatus.INVALID_CREDITS ||
      application.status === PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT ||
      application.status === PreThesisApplicationStatus.PENDING_CREDIT_UPDATE;

    await this.prisma.$transaction(async (prisma) => {
      // Remove associated PreThesis first (FK constraint)
      await prisma.preThesis.deleteMany({ where: { applicationId } });

      // Hard-delete the application (cascades submissions)
      await prisma.preThesisApplication.delete({
        where: { id: applicationId },
      });

      // Restore topic slot if application had consumed one
      if (slotConsumed && application.topic) {
        const currentTopic = await prisma.preThesisTopic.findUnique({
          where: { id: application.topic.id },
          select: { status: true, currentStudents: true },
        });
        const newCount = Math.max(0, (currentTopic?.currentStudents ?? application.topic.currentStudents) - 1);
        await prisma.preThesisTopic.update({
          where: { id: application.topic.id },
          data: {
            currentStudents: newCount,
            // Only restore to ACTIVE if the topic was FULL; preserve other statuses (e.g., INACTIVE)
            ...(currentTopic?.status === TopicStatus.FULL && {
              status: TopicStatus.ACTIVE,
            }),
          },
        });
      }
    });

    return { message: 'Application deleted successfully' };
  }

  /**
   * Export applications for a given period (optionally filtered by status)
   */
  async exportApplications(
    periodId: string,
    status?: PreThesisApplicationStatus,
  ) {
    const where: Prisma.PreThesisApplicationWhereInput = { periodId };

    if (status) {
      where.status = status;
    }

    return this.prisma.preThesisApplication.findMany({
      where,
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
        topic: {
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
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Admin: update a pre-thesis application's editable fields.
   * Blocked if the period is ARCHIVED.
   */
  async adminUpdateApplication(applicationId: string, dto: AdminUpdateApplicationDto) {
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        period: { select: { id: true, status: true, code: true } },
        student: { select: { id: true, fullName: true, email: true } },
        topic: { select: { id: true, title: true } },
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    assertPeriodStatus(
      application.period,
      ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
      'add comment to application',
    );

    return this.prisma.preThesisApplication.update({
      where: { id: applicationId },
      data: { adminComment: dto.adminComment },
      include: {
        student: {
          select: { id: true, userId: true, fullName: true, email: true },
        },
        topic: {
          include: {
            instructor: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });
  }

  /**
   * Find User UUIDs whose fullName matches the search term after removing diacritics.
   * Enables searching "vo gia an" to match "Võ Gia Ân".
   */
  private async getStudentIdsByUnaccentedName(
    search: string,
  ): Promise<string[]> {
    const results = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "users"
      WHERE unaccent(LOWER("fullName")) LIKE '%' || unaccent(LOWER(${search})) || '%'
    `;
    return results.map((r) => r.id);
  }
}
