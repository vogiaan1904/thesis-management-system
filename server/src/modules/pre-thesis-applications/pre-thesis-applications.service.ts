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
  SubmissionType,
  TopicStatus,
  UserRole,
  Prisma,
} from '@prisma/client';
import { unlinkSync } from 'fs';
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
import { CreatePreThesisSubmissionDto } from './dto/create-pre-thesis-submission.dto';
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
      this.prisma.preThesisApplication.count({ where: { ...where, status: AppStatus.PENDING_INSTRUCTOR_REVIEW } }),
      this.prisma.preThesisApplication.count({ where: { ...where, status: AppStatus.INSTRUCTOR_ACCEPTED } }),
      this.prisma.preThesisApplication.count({ where: { ...where, status: AppStatus.INSTRUCTOR_DENIED } }),
      this.prisma.preThesisApplication.count({ where: { ...where, status: AppStatus.VERIFIED } }),
      this.prisma.preThesisApplication.count({ where: { ...where, status: AppStatus.INVALID_CREDITS } }),
      this.prisma.preThesisApplication.count({ where: { ...where, status: AppStatus.NOT_ENROLLED_EDUSOFT } }),
      this.prisma.preThesisApplication.count({ where: { ...where, status: AppStatus.ADMIN_REVOKED } }),
      this.prisma.preThesisApplication.count({ where: { ...where, status: AppStatus.PENDING_CREDIT_UPDATE } }),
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

    // Step 3: Check if student already applied to this topic
    const existingApplication =
      await this.prisma.preThesisApplication.findUnique({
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
    const maxApplications =
      topic.period?.maxApplicationsPerStudent ??
      this.configService.appConfig.maxApplicationsPerStudent;

    // Count applications for same period (or global if no period)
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

    const applicationCount = await this.prisma.preThesisApplication.count({
      where: applicationCountWhere,
    });

    if (applicationCount >= maxApplications) {
      throw new BadRequestException(
        `Maximum application limit (${maxApplications}) reached for this period`,
      );
    }

    // Step 5: Create application
    const application = await this.prisma.preThesisApplication.create({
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

    // Step 6: Send notifications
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
      assertPeriodStatus(period, ['REGISTRATION', 'REVIEW'], 'review application');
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
      decision: reviewDto.decision === ReviewDecision.ACCEPT ? 'ACCEPT' : 'REJECT',
      topicCode: updated.topic.topicCode,
      topicTitle: updated.topic.title,
      comment: reviewDto.comment,
    } as ApplicationReviewedEvent);

    return updated;
  }

  async getMyApplications(
    studentId: string,
    filterDto?: ApplicationFilterDto,
  ) {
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

    const { skip, take } = getPaginationParams(filterDto);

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
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.preThesisApplication.count({ where }),
    ]);

    return {
      data: applications,
      meta: createPaginationMeta(total, filterDto),
    };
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
    } else {
      // By default, only show applications that have been processed by instructors
      // Department admin should only see accepted applications and their verification results
      // Exclude PENDING_INSTRUCTOR_REVIEW and INSTRUCTOR_DENIED
      where.status = {
        in: [
          PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
          PreThesisApplicationStatus.VERIFIED,
          PreThesisApplicationStatus.INVALID_CREDITS,
          PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
          PreThesisApplicationStatus.ADMIN_REVOKED,
        ],
      };
    }

    // Search support: student name, student ID, or topic title
    if (filterDto?.search) {
      where.OR = [
        { student: { fullName: { contains: filterDto.search, mode: 'insensitive' } } },
        { student: { userId: { contains: filterDto.search, mode: 'insensitive' } } },
        { topic: { title: { contains: filterDto.search, mode: 'insensitive' } } },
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
      orderBy = getSortParams(filterDto, ['status', 'createdAt'], 'createdAt', 'desc');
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

  // ============ INSTRUCTOR PRE-THESIS STUDENTS ============

  async getInstructorPreThesisStudents(
    instructorId: string,
    filterDto?: ApplicationFilterDto,
  ) {
    const where: Prisma.PreThesisApplicationWhereInput = {
      topic: {
        instructorId,
      },
      // Only show accepted or verified applications (active pre-thesis students)
      status: {
        in: [
          PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED,
          PreThesisApplicationStatus.VERIFIED,
        ],
      },
    };

    // Filter by period if provided
    if (filterDto?.periodId) {
      where.periodId = filterDto.periodId;
    }

    const { skip, take } = getPaginationParams(filterDto);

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
              period: true,
            },
          },
          period: true,
          submissions: {
            orderBy: {
              submittedAt: 'desc',
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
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
        submissions: {
          orderBy: {
            submittedAt: 'desc',
          },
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

  async getApplicationDetailForInstructor(instructorId: string, applicationId: string) {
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
        submissions: {
          orderBy: {
            submittedAt: 'desc',
          },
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

  // ============ SUBMISSION METHODS ============

  async createSubmission(
    studentId: string,
    applicationId: string,
    dto: CreatePreThesisSubmissionDto,
    file?: Express.Multer.File,
  ) {
    // Step 1: Get application and verify ownership
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        period: true,
        topic: true,
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.studentId !== studentId) {
      throw new ForbiddenException('You can only submit to your own application');
    }

    // Step 2: Check application status - must be INSTRUCTOR_ACCEPTED or VERIFIED
    const isAllowedStatus =
      application.status === PreThesisApplicationStatus.INSTRUCTOR_ACCEPTED ||
      application.status === PreThesisApplicationStatus.VERIFIED;

    if (!isAllowedStatus) {
      throw new ForbiddenException(
        'Submissions are only allowed for accepted or verified applications',
      );
    }

    // Step 3: Check deadline if period has deadlines
    const period = application.period;
    if (period) {
      assertPeriodStatus(
        period,
        ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
        'submit deliverables',
      );
      const deadline =
        dto.phase === 1 ? period.phase1Deadline : period.phase2Deadline;
      if (deadline && new Date() > new Date(deadline)) {
        throw new BadRequestException(`Phase ${dto.phase} deadline has passed`);
      }
    }

    // Step 4: Validate submission data
    if (dto.type === SubmissionType.REPORT && !file) {
      throw new BadRequestException('File is required for REPORT submission');
    }

    if (dto.type === SubmissionType.REPOSITORY && !dto.repositoryUrl) {
      throw new BadRequestException(
        'Repository URL is required for REPOSITORY submission',
      );
    }

    // Step 5: Create submission record
    const submissionData: Prisma.PreThesisSubmissionUncheckedCreateInput = {
      applicationId,
      type: dto.type,
      phase: dto.phase,
      description: dto.description,
    };

    if (dto.type === SubmissionType.REPORT && file) {
      submissionData.fileName = file.originalname;
      submissionData.filePath = file.path;
      submissionData.fileSize = file.size;
      submissionData.mimeType = file.mimetype;
    } else if (dto.type === SubmissionType.REPOSITORY) {
      submissionData.repositoryUrl = dto.repositoryUrl;
      submissionData.repositoryName = dto.repositoryName;
    }

    const submission = await this.prisma.preThesisSubmission.create({
      data: submissionData,
    });

    return submission;
  }

  async getSubmissions(
    userId: string,
    userRole: UserRole,
    applicationId: string,
    phase?: number,
  ) {
    // Get application to verify access
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        topic: true,
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    // Authorization check
    if (userRole === UserRole.STUDENT && application.studentId !== userId) {
      throw new ForbiddenException('Not authorized to view these submissions');
    }

    if (userRole === UserRole.INSTRUCTOR && application.topic.instructorId !== userId) {
      throw new ForbiddenException('Not authorized to view these submissions');
    }

    // Build query
    const where: Prisma.PreThesisSubmissionWhereInput = { applicationId };
    if (phase) {
      where.phase = phase;
    }

    return this.prisma.preThesisSubmission.findMany({
      where,
      orderBy: {
        submittedAt: 'desc',
      },
    });
  }

  async getSubmissionById(submissionId: string) {
    return this.prisma.preThesisSubmission.findUnique({
      where: { id: submissionId },
    });
  }

  async deleteSubmission(
    studentId: string,
    applicationId: string,
    submissionId: string,
  ) {
    // Get application to verify ownership
    const application = await this.prisma.preThesisApplication.findUnique({
      where: { id: applicationId },
      include: {
        period: true,
      },
    });

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.studentId !== studentId) {
      throw new ForbiddenException('Not authorized to delete this submission');
    }

    // Get submission
    const submission = await this.prisma.preThesisSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    if (submission.applicationId !== applicationId) {
      throw new BadRequestException('Submission does not belong to this application');
    }

    // Check deadline
    const period = application.period;
    if (period) {
      const deadline =
        submission.phase === 1 ? period.phase1Deadline : period.phase2Deadline;
      if (deadline && new Date() > new Date(deadline)) {
        throw new BadRequestException(
          `Cannot delete submission after Phase ${submission.phase} deadline`,
        );
      }
    }

    // Delete file from disk if exists
    if (submission.filePath) {
      try {
        unlinkSync(submission.filePath);
      } catch (error) {
        // File might not exist, ignore error
      }
    }

    // Delete submission record
    await this.prisma.preThesisSubmission.delete({
      where: { id: submissionId },
    });

    return { message: 'Submission deleted successfully' };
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
        await prisma.preThesisTopic.update({
          where: { id: application.topic.id },
          data: {
            currentStudents: { decrement: 1 },
            status: TopicStatus.ACTIVE,
          },
        });
      }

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
   * Export applications for a given period (optionally filtered by status)
   */
  async exportApplications(periodId: string, status?: PreThesisApplicationStatus) {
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
}
