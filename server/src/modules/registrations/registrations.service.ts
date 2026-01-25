import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PeriodStatus,
  RegistrationStatus,
  RegistrationType,
  TopicStatus,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppConfigService } from '../../shared/services/config.service';
import { ApplyTopicDto } from './dto/apply-topic.dto';
import { RegistrationFilterDto } from './dto/registration-filter.dto';
import {
  ReviewApplicationDto,
  ReviewDecision,
} from './dto/review-application.dto';
import { UpdateRegistrationDto } from './dto/update-registration.dto';
import { RegistrationsGateway } from './registrations.gateway';

@Injectable()
export class RegistrationsService {
  constructor(
    private prisma: PrismaService,
    private configService: AppConfigService,
    private registrationsGateway: RegistrationsGateway,
  ) {}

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
    const topic = await this.prisma.topic.findUnique({
      where: { id: applyDto.topicId },
      include: {
        instructor: true,
        periodRef: true,
      },
    });

    if (!topic) {
      throw new NotFoundException('Topic not found');
    }

    // Step 2: Check if registration period is open (period-based or global)
    const registrationCheck = this.isRegistrationOpenForPeriod(topic.periodRef);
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
    const existingApplication = await this.prisma.registration.findUnique({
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
      topic.periodRef?.maxApplicationsPerStudent ??
      this.configService.appConfig.maxApplicationsPerStudent;

    // Count applications for same period (or global if no period)
    const applicationCountWhere: any = {
      studentId: studentId,
      status: {
        notIn: [
          RegistrationStatus.INSTRUCTOR_DENIED,
          RegistrationStatus.ADMIN_REVOKED,
        ],
      },
    };

    if (topic.periodId) {
      applicationCountWhere.topic = { periodId: topic.periodId };
    }

    const applicationCount = await this.prisma.registration.count({
      where: applicationCountWhere,
    });

    if (applicationCount >= maxApplications) {
      throw new BadRequestException(
        `Maximum application limit (${maxApplications}) reached for this period`,
      );
    }

    // Step 5: Create registration
    const registration = await this.prisma.registration.create({
      data: {
        studentId: studentId,
        topicId: applyDto.topicId,
        periodId: topic.periodId,
        registrationType: RegistrationType.PRE_THESIS_APPLICATION,
        transcriptUrl: applyDto.transcriptUrl,
        motivationLetter: applyDto.motivationLetter,
        // Thesis project details
        thesisTitle: applyDto.thesisTitle,
        thesisGoals: applyDto.thesisGoals,
        thesisRequirements: applyDto.thesisRequirements,
        teamMember2Id: applyDto.teamMember2Id,
        teamMember2Name: applyDto.teamMember2Name,
        status: RegistrationStatus.PENDING_INSTRUCTOR_REVIEW,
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
    this.registrationsGateway.notifyNewApplication(registration);

    return registration;
  }

  async reviewApplication(
    instructorId: string,
    reviewDto: ReviewApplicationDto,
  ) {
    // Step 1: Verify instructor owns the topic
    const registration = await this.prisma.registration.findUnique({
      where: { id: reviewDto.registrationId },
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

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    if (registration.topic.instructorId !== instructorId) {
      throw new ForbiddenException('Not authorized to review this application');
    }

    // Step 2: Check current status
    if (registration.status !== RegistrationStatus.PENDING_INSTRUCTOR_REVIEW) {
      throw new BadRequestException('Application already reviewed');
    }

    // Step 3: Handle acceptance or rejection using transaction
    const updated = await this.prisma.$transaction(async (prisma) => {
      if (reviewDto.decision === ReviewDecision.ACCEPT) {
        // Check if topic is full
        const topic = await prisma.topic.findUnique({
          where: { id: registration.topicId },
        });

        if (topic.currentStudents >= topic.maxStudents) {
          throw new BadRequestException('Topic is full');
        }

        // Check if student already has an accepted/verified registration for this period
        const existingAcceptedRegistration =
          await prisma.registration.findFirst({
            where: {
              studentId: registration.studentId,
              topic: { periodId: topic.periodId },
              status: {
                in: [
                  RegistrationStatus.INSTRUCTOR_ACCEPTED,
                  RegistrationStatus.VERIFIED,
                ],
              },
            },
          });

        if (existingAcceptedRegistration) {
          throw new BadRequestException(
            'Student already has an accepted registration for this period',
          );
        }

        // Update registration status
        const updatedRegistration = await prisma.registration.update({
          where: { id: reviewDto.registrationId },
          data: {
            status: RegistrationStatus.INSTRUCTOR_ACCEPTED,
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
        await prisma.topic.update({
          where: { id: registration.topicId },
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

        return updatedRegistration;
      } else {
        // Handle rejection
        return await prisma.registration.update({
          where: { id: reviewDto.registrationId },
          data: {
            status: RegistrationStatus.INSTRUCTOR_DENIED,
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
    this.registrationsGateway.notifyStatusChange(updated);

    return updated;
  }

  async getMyApplications(
    studentId: string,
    filterDto?: RegistrationFilterDto,
  ) {
    const where: any = { studentId };

    if (filterDto?.status) {
      where.status = filterDto.status;
    }

    // Filter by period through topic relation
    if (filterDto?.periodId) {
      where.topic = { periodId: filterDto.periodId };
    }

    return this.prisma.registration.findMany({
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

  async getPendingReviews(instructorId: string) {
    return this.prisma.registration.findMany({
      where: {
        topic: {
          instructorId,
        },
        status: RegistrationStatus.PENDING_INSTRUCTOR_REVIEW,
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
        topic: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async getMyStudents(instructorId: string) {
    return this.prisma.registration.findMany({
      where: {
        topic: {
          instructorId,
        },
        status: {
          in: [
            RegistrationStatus.INSTRUCTOR_ACCEPTED,
            RegistrationStatus.VERIFIED,
          ],
        },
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
        topic: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async withdrawApplication(studentId: string, registrationId: string) {
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    if (registration.studentId !== studentId) {
      throw new ForbiddenException(
        'Not authorized to withdraw this application',
      );
    }

    // Can only withdraw if pending or denied
    if (
      registration.status !== RegistrationStatus.PENDING_INSTRUCTOR_REVIEW &&
      registration.status !== RegistrationStatus.INSTRUCTOR_DENIED
    ) {
      throw new BadRequestException('Cannot withdraw this application');
    }

    await this.prisma.registration.delete({
      where: { id: registrationId },
    });

    return { message: 'Application withdrawn successfully' };
  }

  async updateApplication(
    studentId: string,
    registrationId: string,
    updateDto: UpdateRegistrationDto,
  ) {
    const registration = await this.prisma.registration.findUnique({
      where: { id: registrationId },
    });

    if (!registration) {
      throw new NotFoundException('Registration not found');
    }

    if (registration.studentId !== studentId) {
      throw new ForbiddenException('Not authorized to update this application');
    }

    // Can only update if pending
    if (registration.status !== RegistrationStatus.PENDING_INSTRUCTOR_REVIEW) {
      throw new BadRequestException('Cannot update this application');
    }

    return this.prisma.registration.update({
      where: { id: registrationId },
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

  async getAllRegistrations(filterDto?: RegistrationFilterDto) {
    const where: any = {};

    // Filter by period
    if (filterDto?.periodId) {
      where.periodId = filterDto.periodId;
    }

    // Filter by registration type
    if (filterDto?.registrationType) {
      where.registrationType = filterDto.registrationType;
    }

    if (filterDto?.status) {
      where.status = filterDto.status;
    } else {
      // By default, only show registrations that have been processed by instructors
      // Department admin should only see accepted registrations and their verification results
      // Exclude PENDING_INSTRUCTOR_REVIEW and INSTRUCTOR_DENIED
      where.status = {
        in: [
          RegistrationStatus.INSTRUCTOR_ACCEPTED,
          RegistrationStatus.VERIFIED,
          RegistrationStatus.INVALID_CREDITS,
          RegistrationStatus.NOT_ENROLLED_EDUSOFT,
          RegistrationStatus.ADMIN_REVOKED,
        ],
      };
    }

    const [registrations, total] = await Promise.all([
      this.prisma.registration.findMany({
        where,
        skip: filterDto?.skip,
        take: filterDto?.limit,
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
      }),
      this.prisma.registration.count({ where }),
    ]);

    return {
      data: registrations,
      meta: {
        total,
        page: filterDto?.page || 1,
        limit: filterDto?.limit || 10,
        totalPages: Math.ceil(total / (filterDto?.limit || 10)),
      },
    };
  }
}
