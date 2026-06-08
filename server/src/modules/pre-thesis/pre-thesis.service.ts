import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Express } from 'express';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { Prisma, SubmissionType } from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type { DeliverableSubmittedEvent } from '../notifications/notification-events';
import { assertPeriodStatus } from '../../common/utils/period-status.util';
import {
  createPaginationMeta,
  getPaginationParams,
  getSortParams,
} from '../../common/utils/pagination.util';
import { CreatePreThesisSubmissionDto } from './dto/create-pre-thesis-submission.dto';
import { AdminPreThesisFilterDto } from './dto/admin-pre-thesis-filter.dto';

@Injectable()
export class PreThesisService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
    private storageService: StorageService,
  ) {}

  /**
   * Get the student's pre-thesis for the given period
   */
  async getMyPreThesis(studentId: string, periodId?: string) {
    const where: Prisma.PreThesisWhereInput = { studentId };
    if (periodId) {
      where.periodId = periodId;
    }

    const preThesis = await this.prisma.preThesis.findFirst({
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
        period: true,
        submissions: {
          orderBy: { submittedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return preThesis;
  }

  /**
   * Get pre-thesis by ID with full details.
   * Authorization: student must own it, instructor must be the topic's instructor, admin can access any.
   */
  async getById(preThesisId: string, user: { id: string; role: string }) {
    const preThesis = await this.prisma.preThesis.findUnique({
      where: { id: preThesisId },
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
        period: true,
        submissions: {
          orderBy: { submittedAt: 'desc' },
        },
      },
    });

    if (!preThesis) {
      throw new NotFoundException('Pre-thesis not found');
    }

    this.assertAccess(preThesis, user);

    return preThesis;
  }

  /**
   * Create a submission for a pre-thesis
   */
  async createSubmission(
    studentId: string,
    preThesisId: string,
    dto: CreatePreThesisSubmissionDto,
    file?: Express.Multer.File,
  ) {
    const preThesis = await this.prisma.preThesis.findUnique({
      where: { id: preThesisId },
      include: {
        period: true,
        topic: true,
        student: { select: { id: true, fullName: true, userId: true } },
      },
    });

    if (!preThesis) {
      throw new NotFoundException('Pre-thesis not found');
    }

    if (preThesis.studentId !== studentId) {
      throw new ForbiddenException(
        'You can only submit to your own pre-thesis',
      );
    }

    // Check period status
    const period = preThesis.period;
    assertPeriodStatus(
      period,
      ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
      'submit deliverables',
    );

    // Check deadline
    if (
      period.submissionDeadline &&
      new Date() > new Date(period.submissionDeadline)
    ) {
      throw new BadRequestException('Submission deadline has passed');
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

    // Create submission record
    const submissionData: Prisma.PreThesisSubmissionUncheckedCreateInput = {
      preThesisId,
      type: dto.type,
      description: dto.description,
    };

    if (dto.type === SubmissionType.REPORT && file) {
      const ext = extname(file.originalname);
      const objectKey = `pre-thesis/${preThesisId}/${Date.now()}-${randomUUID()}${ext}`;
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

    const submission = await this.prisma.preThesisSubmission.create({
      data: submissionData,
    });

    // Emit notification event
    this.eventEmitter.emit(NOTIFICATION_EVENTS.DELIVERABLE_SUBMITTED, {
      entityType: 'pre-thesis',
      entityId: preThesisId,
      studentId: preThesis.student.id,
      studentName: preThesis.student.fullName,
      instructorId: preThesis.topic.instructorId,
      submissionType: dto.type,
      title: preThesis.topic.title,
    } as DeliverableSubmittedEvent);

    return submission;
  }

  /**
   * Get submissions for a pre-thesis.
   * Authorization: student must own it, instructor must be the topic's instructor, admin can access any.
   */
  async getSubmissions(
    preThesisId: string,
    user: { id: string; role: string },
  ) {
    const preThesis = await this.prisma.preThesis.findUnique({
      where: { id: preThesisId },
      include: { topic: { select: { instructorId: true } } },
    });

    if (!preThesis) {
      throw new NotFoundException('Pre-thesis not found');
    }

    this.assertAccess(preThesis, user);

    return this.prisma.preThesisSubmission.findMany({
      where: { preThesisId },
      orderBy: { submittedAt: 'desc' },
    });
  }

  /**
   * Get a single submission by ID
   */
  async getSubmissionById(submissionId: string) {
    return this.prisma.preThesisSubmission.findUnique({
      where: { id: submissionId },
    });
  }

  /**
   * Delete a submission
   */
  async deleteSubmission(
    studentId: string,
    preThesisId: string,
    submissionId: string,
  ) {
    const preThesis = await this.prisma.preThesis.findUnique({
      where: { id: preThesisId },
      include: { period: true },
    });

    if (!preThesis) {
      throw new NotFoundException('Pre-thesis not found');
    }

    if (preThesis.studentId !== studentId) {
      throw new ForbiddenException('Not authorized to delete this submission');
    }

    const submission = await this.prisma.preThesisSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    if (submission.preThesisId !== preThesisId) {
      throw new BadRequestException(
        'Submission does not belong to this pre-thesis',
      );
    }

    // Check deadline
    if (preThesis.period?.submissionDeadline) {
      if (new Date() > new Date(preThesis.period.submissionDeadline)) {
        throw new BadRequestException(
          'Cannot delete submission after deadline',
        );
      }
    }

    // Delete the S3 object for REPORT submissions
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

    await this.prisma.preThesisSubmission.delete({
      where: { id: submissionId },
    });

    return { message: 'Submission deleted successfully' };
  }

  /**
   * Checks that the requesting user has access to the given pre-thesis.
   * - STUDENT: must be the owner (studentId match)
   * - INSTRUCTOR: must be the topic's instructor (topic.instructorId match)
   * - ADMIN: unrestricted
   */
  private assertAccess(
    preThesis: { studentId: string; topic: { instructorId: string } },
    user: { id: string; role: string },
  ): void {
    if (user.role === 'ADMIN') return;

    if (user.role === 'STUDENT' && preThesis.studentId === user.id) return;

    if (user.role === 'INSTRUCTOR' && preThesis.topic.instructorId === user.id)
      return;

    throw new ForbiddenException('Not authorized to access this pre-thesis');
  }

  /**
   * Get instructor's pre-thesis students (verified pre-theses)
   */
  async getInstructorPreTheses(instructorId: string, periodId?: string) {
    const where: Prisma.PreThesisWhereInput = {
      topic: { instructorId },
    };

    if (periodId) {
      where.periodId = periodId;
    }

    const preTheses = await this.prisma.preThesis.findMany({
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
            period: true,
          },
        },
        period: true,
        submissions: {
          orderBy: { submittedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return preTheses;
  }

  // ============ ADMIN ENDPOINTS ============

  /**
   * Admin: list all pre-theses with filters, pagination, and submission counts
   */
  async adminFindAll(filterDto: AdminPreThesisFilterDto) {
    const { periodId, instructorId, search } = filterDto;

    const where: Prisma.PreThesisWhereInput = {};

    if (periodId) {
      where.periodId = periodId;
    }

    if (instructorId) {
      where.topic = { instructorId };
    }

    if (search) {
      where.OR = [
        { student: { fullName: { contains: search, mode: 'insensitive' } } },
        { student: { userId: { contains: search, mode: 'insensitive' } } },
        { topic: { title: { contains: search, mode: 'insensitive' } } },
        { topic: { topicCode: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const { skip, take } = getPaginationParams(filterDto);
    const orderBy = getSortParams(
      filterDto,
      ['createdAt', 'status'],
      'createdAt',
      'desc',
    );

    const [preTheses, total] = await Promise.all([
      this.prisma.preThesis.findMany({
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
              domains: {
                include: { domain: { select: { id: true, name: true } } },
              },
            },
          },
          application: {
            select: {
              id: true,
              status: true,
            },
          },
          _count: {
            select: {
              submissions: true,
            },
          },
        },
        orderBy,
      }),
      this.prisma.preThesis.count({ where }),
    ]);

    return {
      data: preTheses.map((pt) => ({
        ...pt,
        topic: {
          ...pt.topic,
          domains: pt.topic.domains.map((d) => d.domain),
        },
      })),
      meta: createPaginationMeta(total, filterDto),
    };
  }

  /**
   * Admin: pre-thesis statistics for a period
   */
  async adminGetStats(periodId: string) {
    const where = { periodId };

    const [total, withSubmissions, withoutSubmissions] = await Promise.all([
      this.prisma.preThesis.count({ where }),
      this.prisma.preThesis.count({
        where: { ...where, submissions: { some: {} } },
      }),
      this.prisma.preThesis.count({
        where: { ...where, submissions: { none: {} } },
      }),
    ]);

    return { total, withSubmissions, withoutSubmissions };
  }
}
