import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import type { Express } from 'express';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type {
  ThesisCreatedEvent,
  ThesisCompletedEvent,
  DeliverableSubmittedEvent,
  ThesisInfoUpdatedEvent,
  ThesisDroppedEvent,
} from '../notifications/notification-events';
import {
  createPaginationMeta,
  getPaginationParams,
  getSortParams,
} from '../../common/utils/pagination.util';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { ThesisFilterDto } from './dto/thesis-filter.dto';
import { CreateThesisDto } from './dto/create-thesis.dto';
import { UpdateThesisInfoDto } from './dto/update-thesis-info.dto';
import {
  ThesisStatus,
  SubmissionType,
  ThesisEnrollmentStatus,
  UserRole,
  Prisma,
} from '@prisma/client';
import { assertPeriodStatus } from '../../common/utils/period-status.util';

const studentSelect = {
  id: true,
  userId: true,
  fullName: true,
  email: true,
  major: true,
  program: true,
};

@Injectable()
export class ThesisService {
  private readonly logger = new Logger(ThesisService.name);

  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
    private storageService: StorageService,
  ) {}

  /**
   * Get the current student's thesis (for verified registrations)
   * @param userUuid - The user's UUID (User.id), not the student ID string
   */
  async getMyThesis(userUuid: string, periodId?: string) {
    let resolvedPeriodId = periodId;

    if (!resolvedPeriodId) {
      const currentPeriod = await this.prisma.period.findFirst({
        where: { isCurrent: true },
        select: { id: true },
      });
      if (!currentPeriod) return null;
      resolvedPeriodId = currentPeriod.id;
    }

    const whereClause: Prisma.ThesisWhereInput = {
      studentId: userUuid,
      periodId: resolvedPeriodId,
    };

    const thesis = await this.prisma.thesis.findFirst({
      where: whereClause,
      include: {
        student: { select: studentSelect },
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
            submissionDeadline: true,
          },
        },
        domains: {
          include: { domain: { select: { id: true, name: true } } },
        },
        submissions: {
          orderBy: { submittedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!thesis) return null;

    return {
      ...thesis,
      domains: thesis.domains.map((d) => d.domain),
    };
  }

  /**
   * Get thesis by ID
   */
  async getById(thesisId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        student: { select: studentSelect },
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
            submissionDeadline: true,
          },
        },
        domains: {
          include: { domain: { select: { id: true, name: true } } },
        },
        submissions: {
          orderBy: { submittedAt: 'desc' },
        },
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    return {
      ...thesis,
      domains: thesis.domains.map((d) => d.domain),
    };
  }

  /**
   * Create thesis (instructor-created)
   * enrollmentStatus defaults to PENDING_VERIFICATION for admin verification.
   */
  async createThesis(dto: CreateThesisDto, instructorId: string) {
    // Validate period status
    const period = await this.prisma.period.findUnique({
      where: { id: dto.periodId },
    });
    if (!period) {
      throw new NotFoundException(`Period ${dto.periodId} not found`);
    }
    assertPeriodStatus(period, ['REGISTRATION', 'REVIEW'], 'create thesis');

    // Lookup student by their student ID string to get UUID
    this.logger.log(`Looking up student: ${dto.studentId}`);
    const student = await this.lookupStudentByUserId(dto.studentId);

    // Resolve domain IDs: use provided, or auto-populate from instructor's domains
    let resolvedDomainIds = dto.domainIds ?? [];
    if (resolvedDomainIds.length === 0) {
      const instructorDomains = await this.prisma.instructorDomain.findMany({
        where: { instructorId },
        select: { domainId: true },
      });
      resolvedDomainIds = instructorDomains.map((d) => d.domainId);
    } else {
      // Validate provided domain IDs
      const validDomains = await this.prisma.domain.findMany({
        where: { id: { in: resolvedDomainIds }, isActive: true },
        select: { id: true },
      });
      if (validDomains.length !== resolvedDomainIds.length) {
        throw new BadRequestException(
          'One or more domain IDs are invalid or inactive',
        );
      }
    }

    // Create thesis with UUID reference and denormalized fields
    const thesis = await this.prisma.thesis.create({
      data: {
        periodId: dto.periodId,
        instructorId,
        studentId: student.id,
        studentUserId: student.userId,
        studentName: dto.studentName || student.fullName,
        thesisTitle: dto.thesisTitle,
        goals: dto.goals,
        agreedRequirements: dto.agreedRequirements,
        extraInstructors: (dto.extraInstructors ||
          []) as unknown as Prisma.InputJsonValue,
        status: ThesisStatus.IN_PROGRESS,
        enrollmentStatus: ThesisEnrollmentStatus.PENDING_VERIFICATION,
        ...(resolvedDomainIds.length > 0 && {
          domains: {
            create: resolvedDomainIds.map((domainId) => ({ domainId })),
          },
        }),
      },
    });

    const result = await this.prisma.thesis.findUnique({
      where: { id: thesis.id },
      include: {
        instructor: {
          select: { id: true, fullName: true, email: true },
        },
        domains: {
          include: { domain: { select: { id: true, name: true } } },
        },
      },
    });

    // Emit notification event
    const instructor = result.instructor;
    this.eventEmitter.emit(NOTIFICATION_EVENTS.THESIS_CREATED, {
      thesisId: thesis.id,
      instructorId,
      instructorName: instructor.fullName,
      studentId: student.id,
      thesisTitle: dto.thesisTitle,
    } as ThesisCreatedEvent);

    return result;
  }

  /**
   * Update thesis information
   * Both the student and the main instructor can update all thesis fields
   * @param userUuid - The user's UUID (User.id), not the student ID string
   */
  async updateThesisInfo(
    thesisId: string,
    userUuid: string,
    userRole: UserRole,
    dto: UpdateThesisInfoDto,
  ) {
    // 1. Find thesis with instructor and student info
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        instructor: { select: { id: true, fullName: true } },
        student: { select: { id: true, fullName: true } },
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // 2. Check permissions - student or instructor of this thesis
    const isInstructor = thesis.instructorId === userUuid;
    const isStudent = thesis.studentId === userUuid;
    const isThesisMember = isInstructor || isStudent;

    if (!isThesisMember) {
      throw new ForbiddenException(
        'You can only update theses you are a member of',
      );
    }

    // 3. Build update data - all members can update all fields
    const updateData: Prisma.ThesisUpdateInput = {};

    // Thesis details (all members can update)
    if (dto.thesisTitle !== undefined) updateData.thesisTitle = dto.thesisTitle;
    if (dto.goals !== undefined) updateData.goals = dto.goals;
    if (dto.agreedRequirements !== undefined)
      updateData.agreedRequirements = dto.agreedRequirements;
    if (dto.notes !== undefined) updateData.notes = dto.notes;
    if (dto.extraInstructors !== undefined)
      updateData.extraInstructors =
        dto.extraInstructors as unknown as Prisma.InputJsonValue;

    // Student contact info (all members can update)
    if (dto.studentPersonalEmail !== undefined)
      updateData.studentPersonalEmail = dto.studentPersonalEmail;
    if (dto.studentPhone !== undefined)
      updateData.studentPhone = dto.studentPhone;

    // 4. Handle domain updates
    if (dto.domainIds !== undefined) {
      if (dto.domainIds.length > 0) {
        const validDomains = await this.prisma.domain.findMany({
          where: { id: { in: dto.domainIds }, isActive: true },
          select: { id: true },
        });
        if (validDomains.length !== dto.domainIds.length) {
          throw new BadRequestException(
            'One or more domain IDs are invalid or inactive',
          );
        }
      }
    }

    // 5. Validate that there's something to update
    if (Object.keys(updateData).length === 0 && dto.domainIds === undefined) {
      throw new BadRequestException('No valid fields to update');
    }

    // 6. Update thesis (with domain replacement in transaction)
    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.domainIds !== undefined) {
        await tx.thesisDomain.deleteMany({ where: { thesisId } });
        if (dto.domainIds.length > 0) {
          await tx.thesisDomain.createMany({
            data: dto.domainIds.map((domainId) => ({ thesisId, domainId })),
          });
        }
      }
      return tx.thesis.update({
        where: { id: thesisId },
        data: updateData,
      });
    });

    // 7. Notify other thesis members
    const updatedFields = [
      ...Object.keys(updateData),
      ...(dto.domainIds !== undefined ? ['domains'] : []),
    ];
    const updatedByName = isInstructor
      ? thesis.instructor.fullName
      : thesis.student.fullName;

    this.eventEmitter.emit(NOTIFICATION_EVENTS.THESIS_INFO_UPDATED, {
      thesisId,
      thesisTitle: updated.thesisTitle || thesis.thesisTitle,
      updatedById: userUuid,
      updatedByName,
      updatedFields,
      studentId: thesis.studentId,
      instructorId: thesis.instructorId,
    } as ThesisInfoUpdatedEvent);

    return updated;
  }

  /**
   * Admin: update thesis info without membership check.
   * Blocked if the period is ARCHIVED.
   */
  async adminUpdateThesisInfo(thesisId: string, dto: UpdateThesisInfoDto) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        period: { select: { id: true, status: true, code: true } },
        instructor: { select: { id: true, fullName: true } },
        student: { select: { id: true, fullName: true } },
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    assertPeriodStatus(
      thesis.period,
      ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
      'update thesis info',
    );

    const updateData: Prisma.ThesisUpdateInput = {};
    if (dto.thesisTitle !== undefined) updateData.thesisTitle = dto.thesisTitle;
    if (dto.goals !== undefined) updateData.goals = dto.goals;
    if (dto.agreedRequirements !== undefined)
      updateData.agreedRequirements = dto.agreedRequirements;
    if (dto.notes !== undefined) updateData.notes = dto.notes;
    if (dto.extraInstructors !== undefined)
      updateData.extraInstructors =
        dto.extraInstructors as unknown as Prisma.InputJsonValue;
    if (dto.studentPersonalEmail !== undefined)
      updateData.studentPersonalEmail = dto.studentPersonalEmail;
    if (dto.studentPhone !== undefined)
      updateData.studentPhone = dto.studentPhone;

    if (dto.domainIds !== undefined && dto.domainIds.length > 0) {
      const validDomains = await this.prisma.domain.findMany({
        where: { id: { in: dto.domainIds }, isActive: true },
        select: { id: true },
      });
      if (validDomains.length !== dto.domainIds.length) {
        throw new BadRequestException(
          'One or more domain IDs are invalid or inactive',
        );
      }
    }

    if (Object.keys(updateData).length === 0 && dto.domainIds === undefined) {
      throw new BadRequestException('No valid fields to update');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.domainIds !== undefined) {
        await tx.thesisDomain.deleteMany({ where: { thesisId } });
        if (dto.domainIds.length > 0) {
          await tx.thesisDomain.createMany({
            data: dto.domainIds.map((domainId) => ({ thesisId, domainId })),
          });
        }
      }
      return tx.thesis.update({ where: { id: thesisId }, data: updateData });
    });

    const updatedFields = [
      ...Object.keys(updateData),
      ...(dto.domainIds !== undefined ? ['domains'] : []),
    ];

    this.eventEmitter.emit(NOTIFICATION_EVENTS.THESIS_INFO_UPDATED, {
      thesisId,
      thesisTitle: updated.thesisTitle || thesis.thesisTitle,
      updatedById: thesis.instructorId,
      updatedByName: 'Admin',
      updatedFields,
      studentId: thesis.studentId,
      instructorId: thesis.instructorId,
    } as ThesisInfoUpdatedEvent);

    return updated;
  }

  /**
   * Look up a single student by userId for the create-thesis form.
   * Returns basic info if found, throws 404 if not.
   */
  async lookupStudent(
    userId: string,
  ): Promise<{ id: string; userId: string; fullName: string }> {
    const normalizedUserId = userId.toUpperCase();
    const user = await this.prisma.user.findUnique({
      where: { userId: normalizedUserId },
      select: { id: true, userId: true, fullName: true },
    });

    if (!user) {
      throw new NotFoundException(`Student ${userId} not found`);
    }

    return user;
  }

  /**
   * Lookup a student by their student ID string (userId field)
   * Returns User object with UUID (id) and userId for denormalization
   * Format: ITMMPPBBXXX (e.g., ITCSIU22241)
   */
  private async lookupStudentByUserId(
    studentUserId: string,
  ): Promise<{ id: string; userId: string; fullName: string }> {
    const normalizedUserId = studentUserId.toUpperCase();

    const user = await this.prisma.user.findUnique({
      where: { userId: normalizedUserId },
      select: { id: true, userId: true, fullName: true },
    });

    if (!user) {
      throw new BadRequestException(
        `Student ${studentUserId} not found in system. Students must have an account before thesis creation.`,
      );
    }

    return user;
  }

  /**
   * Create a submission (report or repository)
   * @param userUuid - The user's UUID (User.id), not the student ID string
   */
  async createSubmission(
    thesisId: string,
    userUuid: string,
    dto: CreateSubmissionDto,
    file?: Express.Multer.File,
  ) {
    // Get thesis and verify ownership
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        period: true,
        student: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Validate period is not archived
    if (thesis.period) {
      assertPeriodStatus(
        thesis.period,
        ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
        'submit deliverables',
      );
    }

    // Check if user is the student of this thesis
    if (thesis.studentId !== userUuid) {
      throw new ForbiddenException('You can only submit to your own thesis');
    }

    // Check thesis is not already completed
    if (thesis.status === ThesisStatus.COMPLETED) {
      throw new BadRequestException(
        'Cannot submit deliverables to a completed thesis',
      );
    }

    // Check deadline using period
    const semester = thesis.period;
    if (semester?.submissionDeadline) {
      if (new Date() > new Date(semester.submissionDeadline)) {
        throw new BadRequestException('Submission deadline has passed');
      }
    }

    // Validate submission data
    if (dto.type === SubmissionType.REPORT && !file) {
      throw new BadRequestException('File is required for REPORT submission');
    }

    if (dto.type === SubmissionType.REPOSITORY && !dto.repositoryUrl) {
      throw new BadRequestException(
        'Repository URL is required for REPOSITORY submission',
      );
    }

    // Create submission
    const submissionData: Prisma.ThesisSubmissionUncheckedCreateInput = {
      thesisId,
      type: dto.type,
      description: dto.description,
    };

    if (dto.type === SubmissionType.REPORT && file) {
      const ext = extname(file.originalname);
      const objectKey = `thesis/${thesisId}/${Date.now()}-${randomUUID()}${ext}`;
      await this.storageService.uploadFile(
        this.storageService.BUCKETS.REPORTS,
        objectKey,
        file.buffer,
        { 'Content-Type': file.mimetype },
      );
      submissionData.fileName = file.originalname;
      submissionData.filePath = objectKey;
      submissionData.fileSize = file.size;
      submissionData.mimeType = file.mimetype;
    } else if (dto.type === SubmissionType.REPOSITORY) {
      submissionData.repositoryUrl = dto.repositoryUrl;
      submissionData.repositoryName = dto.repositoryName;
    }

    const submission = await this.prisma.thesisSubmission.create({
      data: submissionData,
    });

    // Emit notification
    this.eventEmitter.emit(NOTIFICATION_EVENTS.DELIVERABLE_SUBMITTED, {
      entityType: 'thesis',
      entityId: thesisId,
      studentId: userUuid,
      studentName: thesis.student?.fullName || 'Student',
      instructorId: thesis.instructorId,
      submissionType: dto.type,
      title: thesis.thesisTitle,
    } as DeliverableSubmittedEvent);

    return submission;
  }

  /**
   * Get all submissions for a thesis
   */
  async getSubmissions(thesisId: string) {
    return this.prisma.thesisSubmission.findMany({
      where: { thesisId },
      orderBy: { submittedAt: 'desc' },
    });
  }

  /**
   * Get a single submission by ID with ownership enforcement.
   * Returns the record if the caller is the thesis student, supervisor, or admin.
   */
  async getSubmissionById(
    submissionId: string,
    userId: string,
    userRole: UserRole,
  ) {
    const sub = await this.prisma.thesisSubmission.findUnique({
      where: { id: submissionId },
      include: {
        thesis: { select: { studentId: true, instructorId: true } },
      },
    });

    if (!sub) throw new NotFoundException('Submission not found');
    if (!sub.filePath)
      throw new NotFoundException('No file attached to this submission');

    if (userRole !== UserRole.ADMIN) {
      const owns =
        sub.thesis.studentId === userId || sub.thesis.instructorId === userId;
      if (!owns)
        throw new ForbiddenException('Not authorized to download this file');
    }

    return sub;
  }

  /**
   * Delete a submission (before deadline)
   * @param userUuid - The user's UUID (User.id), not the student ID string
   */
  async deleteSubmission(
    thesisId: string,
    submissionId: string,
    userUuid: string,
  ) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        period: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Check if user is the student of this thesis
    if (thesis.studentId !== userUuid) {
      throw new ForbiddenException(
        'You can only delete submissions from your own thesis',
      );
    }

    const submission = await this.prisma.thesisSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    if (submission.thesisId !== thesisId) {
      throw new ForbiddenException('Submission does not belong to this thesis');
    }

    // Check deadline
    const semester = thesis.period;
    if (semester?.submissionDeadline) {
      if (new Date() > new Date(semester.submissionDeadline)) {
        throw new BadRequestException(
          'Cannot delete submission after deadline',
        );
      }
    }

    // Delete the S3 object for REPORT submissions before removing the DB record
    if (submission.filePath && submission.type === SubmissionType.REPORT) {
      try {
        await this.storageService.deleteFile(
          this.storageService.BUCKETS.REPORTS,
          submission.filePath,
        );
      } catch {
        // Best-effort; proceed with DB deletion regardless
      }
    }

    await this.prisma.thesisSubmission.delete({
      where: { id: submissionId },
    });

    return { message: 'Submission deleted successfully' };
  }

  /**
   * Get all theses for instructor's students
   */
  async getInstructorStudents(
    instructorId: string,
    filterDto?: ThesisFilterDto,
  ) {
    const whereClause: Prisma.ThesisWhereInput = {
      instructorId,
    };

    if (filterDto?.periodId) {
      whereClause.periodId = filterDto.periodId;
    }

    if (filterDto?.status) {
      whereClause.status = filterDto.status;
    }

    return this.prisma.thesis.findMany({
      where: whereClause,
      include: {
        student: { select: studentSelect },
        instructor: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        period: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        submissions: {
          orderBy: { submittedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get all theses for admin (with pagination)
   */
  async getAllTheses(filterDto?: ThesisFilterDto) {
    const whereClause: Prisma.ThesisWhereInput = {};

    if (filterDto?.periodId) {
      whereClause.periodId = filterDto.periodId;
    }

    if (filterDto?.status) {
      whereClause.status = filterDto.status;
    }

    if (filterDto?.instructorId) {
      whereClause.instructorId = filterDto.instructorId;
    }

    if (filterDto?.reviewerId) {
      whereClause.reviewer = { reviewerId: filterDto.reviewerId };
    }

    if (filterDto?.enrollmentStatus) {
      whereClause.enrollmentStatus = filterDto.enrollmentStatus;
    }

    if (filterDto?.search) {
      const searchTerm = filterDto.search.trim();
      const unaccentedIds =
        await this.getStudentIdsByUnaccentedName(searchTerm);
      whereClause.OR = [
        { studentUserId: { contains: searchTerm, mode: 'insensitive' } },
        {
          student: { fullName: { contains: searchTerm, mode: 'insensitive' } },
        },
        { thesisTitle: { contains: searchTerm, mode: 'insensitive' } },
        ...(unaccentedIds.length > 0
          ? [{ studentId: { in: unaccentedIds } }]
          : []),
      ];
    }

    const { skip, take } = getPaginationParams(filterDto);
    const orderBy = getSortParams(
      filterDto,
      [
        'createdAt',
        'status',
        'thesisTitle',
        'student.fullName',
        'instructor.fullName',
      ],
      'createdAt',
      'desc',
    );

    const [theses, total] = await Promise.all([
      this.prisma.thesis.findMany({
        where: whereClause,
        skip,
        take,
        include: {
          student: { select: studentSelect },
          instructor: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          period: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
          reviewer: {
            include: {
              reviewer: {
                select: {
                  id: true,
                  userId: true,
                  fullName: true,
                  email: true,
                  academicTitle: true,
                },
              },
            },
          },
          domains: {
            include: { domain: { select: { id: true, name: true } } },
          },
          submissions: {
            orderBy: { submittedAt: 'desc' },
          },
        },
        orderBy,
      }),
      this.prisma.thesis.count({ where: whereClause }),
    ]);

    return {
      data: theses.map((t) => ({
        ...t,
        domains: t.domains.map((d) => d.domain),
      })),
      meta: createPaginationMeta(total, filterDto),
    };
  }

  /**
   * Mark thesis as completed (admin only)
   */
  async markCompleted(thesisId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { period: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Validate period is not archived
    if (thesis.period) {
      assertPeriodStatus(
        thesis.period,
        ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
        'mark thesis as completed',
      );
    }

    // Force-finalize is restricted to DEFENSE_SCHEDULED. Any other source
    // status must go through the normal grading pipeline — Phase 2 auto-calc
    // sets COMPLETED/FAILED when all council grades are in. This guard
    // prevents bypassing the pipeline and prevents reviving terminal states
    // (FAILED / DROPPED / NOT_ELIGIBLE) by force-completing.
    if (thesis.status !== ThesisStatus.DEFENSE_SCHEDULED) {
      throw new BadRequestException(
        `Cannot mark thesis as completed from status "${thesis.status}". ` +
          'Only DEFENSE_SCHEDULED theses can be admin-finalized. For ' +
          'pipeline completion, ensure all council grades are submitted.',
      );
    }

    const updated = await this.prisma.thesis.update({
      where: { id: thesisId },
      data: {
        status: ThesisStatus.COMPLETED,
        completedAt: new Date(),
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.THESIS_COMPLETED, {
      thesisId: updated.id,
      thesisTitle: updated.thesisTitle,
      instructorId: updated.instructorId,
      studentId: updated.studentId,
    } as ThesisCompletedEvent);

    return updated;
  }

  /**
   * Supervisor marks thesis as DROPPED during progress check.
   * Only the thesis supervisor can do this. Terminal status.
   * Allowed from IN_PROGRESS, SUBMITTED, or PHASE1_GRADING.
   * When dropping from PHASE1_GRADING, cleans up grades and reviewer assignment.
   */
  async markDropped(thesisId: string, instructorId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { period: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.instructorId !== instructorId) {
      throw new ForbiddenException(
        'Only the thesis supervisor can mark it as dropped',
      );
    }

    const droppableStatuses: ThesisStatus[] = [
      ThesisStatus.IN_PROGRESS,
      ThesisStatus.SUBMITTED,
      ThesisStatus.PHASE1_GRADING,
    ];
    if (!droppableStatuses.includes(thesis.status)) {
      throw new BadRequestException(
        `Cannot drop thesis with status "${thesis.status}". Thesis must be IN_PROGRESS, SUBMITTED, or PHASE1_GRADING.`,
      );
    }

    // Validate period is not archived
    if (thesis.period) {
      assertPeriodStatus(
        thesis.period,
        ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
        'mark thesis as dropped',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Clean up grading data if dropping from PHASE1_GRADING
      if (thesis.status === ThesisStatus.PHASE1_GRADING) {
        await tx.thesisGrade.deleteMany({ where: { thesisId } });
        await tx.thesisReviewer.deleteMany({ where: { thesisId } });
      }

      await tx.thesis.update({
        where: { id: thesisId },
        data: { status: ThesisStatus.DROPPED },
      });
    });

    const updated = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.THESIS_DROPPED, {
      thesisId: updated!.id,
      thesisTitle: updated!.thesisTitle,
      instructorId: updated!.instructorId,
      studentId: updated!.studentId,
    } as ThesisDroppedEvent);

    return updated;
  }

  /**
   * Admin marks thesis as SUBMITTED (student submitted to department).
   */
  async markSubmitted(thesisId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { period: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.status !== ThesisStatus.IN_PROGRESS) {
      throw new BadRequestException(
        `Cannot mark thesis as submitted with status "${thesis.status}". Only IN_PROGRESS theses can be submitted.`,
      );
    }

    if (thesis.period) {
      assertPeriodStatus(
        thesis.period,
        ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
        'mark thesis as submitted',
      );
    }

    return this.prisma.thesis.update({
      where: { id: thesisId },
      data: { status: ThesisStatus.SUBMITTED },
    });
  }

  /**
   * Bulk mark theses as SUBMITTED (admin action).
   */
  async bulkMarkSubmitted(thesisIds: string[]) {
    const theses = await this.prisma.thesis.findMany({
      where: { id: { in: thesisIds } },
      include: { period: true },
    });

    const succeeded: string[] = [];
    const failed: { id: string; reason: string }[] = [];

    for (const thesis of theses) {
      if (thesis.status !== ThesisStatus.IN_PROGRESS) {
        failed.push({
          id: thesis.id,
          reason: `Cannot mark thesis as submitted with status "${thesis.status}". Only IN_PROGRESS theses can be submitted.`,
        });
        continue;
      }

      if (thesis.period) {
        try {
          assertPeriodStatus(
            thesis.period,
            ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
            'mark thesis as submitted',
          );
        } catch {
          failed.push({
            id: thesis.id,
            reason: 'Period is archived.',
          });
          continue;
        }
      }

      succeeded.push(thesis.id);
    }

    // Also flag any IDs that were not found
    const foundIds = new Set(theses.map((t) => t.id));
    for (const id of thesisIds) {
      if (!foundIds.has(id)) {
        failed.push({ id, reason: 'Thesis not found.' });
      }
    }

    if (succeeded.length > 0) {
      await this.prisma.thesis.updateMany({
        where: { id: { in: succeeded } },
        data: { status: ThesisStatus.SUBMITTED },
      });
    }

    return { succeeded, failed };
  }

  /**
   * Get thesis statistics for a semester
   */
  async getStats(periodId: string) {
    const whereClause = { periodId };

    const [
      total,
      inProgress,
      submitted,
      phase1Grading,
      eligibleForDefense,
      notEligible,
      defenseScheduled,
      completed,
      failed,
      dropped,
    ] = await Promise.all([
      this.prisma.thesis.count({ where: whereClause }),
      this.prisma.thesis.count({
        where: { ...whereClause, status: ThesisStatus.IN_PROGRESS },
      }),
      this.prisma.thesis.count({
        where: { ...whereClause, status: ThesisStatus.SUBMITTED },
      }),
      this.prisma.thesis.count({
        where: { ...whereClause, status: ThesisStatus.PHASE1_GRADING },
      }),
      this.prisma.thesis.count({
        where: { ...whereClause, status: ThesisStatus.ELIGIBLE_FOR_DEFENSE },
      }),
      this.prisma.thesis.count({
        where: { ...whereClause, status: ThesisStatus.NOT_ELIGIBLE },
      }),
      this.prisma.thesis.count({
        where: { ...whereClause, status: ThesisStatus.DEFENSE_SCHEDULED },
      }),
      this.prisma.thesis.count({
        where: { ...whereClause, status: ThesisStatus.COMPLETED },
      }),
      this.prisma.thesis.count({
        where: { ...whereClause, status: ThesisStatus.FAILED },
      }),
      this.prisma.thesis.count({
        where: { ...whereClause, status: ThesisStatus.DROPPED },
      }),
    ]);

    return {
      total,
      inProgress,
      submitted,
      phase1Grading,
      eligibleForDefense,
      notEligible,
      defenseScheduled,
      completed,
      failed,
      dropped,
    };
  }

  // ============ ADMIN ENROLLMENT VERIFICATION ============

  /**
   * Get enrollment verification stats for a period (admin)
   */
  async getEnrollmentStats(periodId: string) {
    const [
      total,
      pendingVerification,
      verified,
      notEnrolled,
      invalidCredits,
      revoked,
      pendingCreditUpdate,
    ] = await Promise.all([
      this.prisma.thesis.count({ where: { periodId } }),
      this.prisma.thesis.count({
        where: {
          periodId,
          enrollmentStatus: ThesisEnrollmentStatus.PENDING_VERIFICATION,
        },
      }),
      this.prisma.thesis.count({
        where: {
          periodId,
          enrollmentStatus: ThesisEnrollmentStatus.VERIFIED,
        },
      }),
      this.prisma.thesis.count({
        where: {
          periodId,
          enrollmentStatus: ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
        },
      }),
      this.prisma.thesis.count({
        where: {
          periodId,
          enrollmentStatus: ThesisEnrollmentStatus.INVALID_CREDITS,
        },
      }),
      this.prisma.thesis.count({
        where: {
          periodId,
          enrollmentStatus: ThesisEnrollmentStatus.ADMIN_REVOKED,
        },
      }),
      this.prisma.thesis.count({
        where: {
          periodId,
          enrollmentStatus: ThesisEnrollmentStatus.PENDING_CREDIT_UPDATE,
        },
      }),
    ]);

    return {
      total,
      pendingVerification,
      verified,
      notEnrolled,
      invalidCredits,
      revoked,
      pendingCreditUpdate,
    };
  }

  /**
   * Verify a single thesis enrollment (admin)
   */
  async verifyEnrollment(
    thesisId: string,
    dto: {
      status: ThesisEnrollmentStatus;
      adminComment?: string;
      creditsVerified?: number;
    },
    adminId: string,
  ) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        period: true,
        student: { select: { id: true } },
        instructor: { select: { id: true } },
      },
    });
    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }
    if (thesis.period) {
      assertPeriodStatus(
        thesis.period,
        ['REVIEW', 'VERIFICATION'],
        'verify enrollment',
      );
    }

    const updated = await this.prisma.thesis.update({
      where: { id: thesisId },
      data: {
        enrollmentStatus: dto.status,
        enrollmentAdminComment: dto.adminComment,
        creditsVerified: dto.creditsVerified,
        enrollmentVerifiedBy: adminId,
        enrollmentVerifiedAt: new Date(),
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.VERIFICATION_COMPLETE, {
      enrollmentId: thesis.id,
      studentId: thesis.studentId,
      instructorId: thesis.instructorId,
      status: dto.status,
      thesisTitle: thesis.thesisTitle,
      courseType: 'THESIS',
    });

    return updated;
  }

  /**
   * Revoke a single thesis enrollment (admin).
   * If thesis is in an active grading/defense state, requires force=true
   * and cleans up grades, reviewer, and council assignments.
   */
  async revokeEnrollment(
    thesisId: string,
    adminId: string,
    comment?: string,
    force?: boolean,
  ) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: { period: true },
    });
    if (!thesis) {
      throw new NotFoundException(`Thesis ${thesisId} not found`);
    }
    if (thesis.period) {
      assertPeriodStatus(
        thesis.period,
        ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
        'revoke enrollment',
      );
    }

    // Guard: block revoke if thesis is beyond IN_PROGRESS unless force=true
    const activeGradingStatuses: ThesisStatus[] = [
      ThesisStatus.SUBMITTED,
      ThesisStatus.PHASE1_GRADING,
      ThesisStatus.ELIGIBLE_FOR_DEFENSE,
      ThesisStatus.NOT_ELIGIBLE,
      ThesisStatus.DEFENSE_SCHEDULED,
      ThesisStatus.COMPLETED,
      ThesisStatus.FAILED,
    ];
    if (activeGradingStatuses.includes(thesis.status) && !force) {
      throw new BadRequestException(
        `Cannot revoke enrollment — thesis is in "${thesis.status}". Use force=true to revoke and clean up associated grades, reviewer, and council assignments.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // If forcing, clean up grading data
      if (force && thesis.status !== ThesisStatus.IN_PROGRESS) {
        // Delete grade criteria first (FK constraint)
        const grades = await tx.thesisGrade.findMany({
          where: { thesisId },
          select: { id: true },
        });
        if (grades.length > 0) {
          await tx.gradeCriteria.deleteMany({
            where: { thesisGradeId: { in: grades.map((g) => g.id) } },
          });
          await tx.thesisGrade.deleteMany({ where: { thesisId } });
        }

        // Remove from defense council
        await tx.defenseCouncilThesis.deleteMany({ where: { thesisId } });

        // Remove reviewer assignment
        await tx.thesisReviewer.deleteMany({ where: { thesisId } });
      }

      // Revoke enrollment and set thesis to DROPPED
      await tx.thesis.update({
        where: { id: thesisId },
        data: {
          enrollmentStatus: ThesisEnrollmentStatus.ADMIN_REVOKED,
          enrollmentAdminComment: comment,
          enrollmentVerifiedBy: adminId,
          enrollmentVerifiedAt: new Date(),
          ...(force && thesis.status !== ThesisStatus.IN_PROGRESS
            ? {
                status: ThesisStatus.DROPPED,
                finalGrade: null,
                completedAt: null,
              }
            : {}),
        },
      });
    });

    const updated = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.ENROLLMENT_REVOKED, {
      enrollmentId: thesis.id,
      studentId: thesis.studentId,
      instructorId: thesis.instructorId,
      thesisTitle: thesis.thesisTitle,
      comment,
    });

    return updated;
  }

  /**
   * Find User UUIDs whose fullName matches the search term after removing diacritics.
   * Enables searching "nguyen van an" to match "Nguyễn Văn Ân".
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

  /**
   * Bulk revoke thesis enrollments (admin).
   * Blocks if any thesis is beyond IN_PROGRESS unless force=true.
   */
  async bulkRevokeEnrollments(
    thesisIds: string[],
    adminId: string,
    comment?: string,
    force?: boolean,
  ) {
    const theses = await this.prisma.thesis.findMany({
      where: { id: { in: thesisIds } },
      include: { period: true },
    });

    const periodIds = [...new Set(theses.map((t) => t.periodId))];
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

    // Guard: check for theses beyond IN_PROGRESS
    const activeTheses = theses.filter(
      (t) => t.status !== ThesisStatus.IN_PROGRESS,
    );
    if (activeTheses.length > 0 && !force) {
      throw new BadRequestException(
        `Cannot revoke — ${activeTheses.length} thesis/theses are beyond IN_PROGRESS. Use force=true to revoke and clean up associated data.`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      if (force && activeTheses.length > 0) {
        const activeIds = activeTheses.map((t) => t.id);

        // Delete grade criteria first
        const grades = await tx.thesisGrade.findMany({
          where: { thesisId: { in: activeIds } },
          select: { id: true },
        });
        if (grades.length > 0) {
          await tx.gradeCriteria.deleteMany({
            where: { thesisGradeId: { in: grades.map((g) => g.id) } },
          });
          await tx.thesisGrade.deleteMany({
            where: { thesisId: { in: activeIds } },
          });
        }

        await tx.defenseCouncilThesis.deleteMany({
          where: { thesisId: { in: activeIds } },
        });
        await tx.thesisReviewer.deleteMany({
          where: { thesisId: { in: activeIds } },
        });

        // Set active theses to DROPPED
        await tx.thesis.updateMany({
          where: { id: { in: activeIds } },
          data: {
            status: ThesisStatus.DROPPED,
            finalGrade: null,
            completedAt: null,
          },
        });
      }

      // Revoke all enrollments
      await tx.thesis.updateMany({
        where: { id: { in: thesisIds } },
        data: {
          enrollmentStatus: ThesisEnrollmentStatus.ADMIN_REVOKED,
          enrollmentAdminComment: comment,
          enrollmentVerifiedBy: adminId,
          enrollmentVerifiedAt: new Date(),
        },
      });
    });

    for (const thesis of theses) {
      this.eventEmitter.emit(NOTIFICATION_EVENTS.ENROLLMENT_REVOKED, {
        enrollmentId: thesis.id,
        studentId: thesis.studentId,
        instructorId: thesis.instructorId,
        thesisTitle: thesis.thesisTitle,
        comment,
      });
    }

    return { revoked: theses.length };
  }
}
