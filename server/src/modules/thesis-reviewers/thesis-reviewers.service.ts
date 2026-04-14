import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AssignReviewerDto } from './dto/assign-reviewer.dto';
import { BulkAssignReviewerDto } from './dto/bulk-assign-reviewer.dto';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type { ReviewerAssignedEvent } from '../notifications/notification-events';
import { ThesisStatus, UserRole } from '@prisma/client';

@Injectable()
export class ThesisReviewersService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  /**
   * Admin assigns a reviewer to a thesis.
   * Auto-transitions thesis to PHASE1_GRADING if status is SUBMITTED.
   */
  async assignReviewer(dto: AssignReviewerDto, adminId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: dto.thesisId },
      include: { reviewer: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.reviewer) {
      throw new ConflictException('Thesis already has a reviewer assigned');
    }

    // Reviewer must not be the supervisor
    if (dto.reviewerId === thesis.instructorId) {
      throw new BadRequestException(
        'Reviewer cannot be the same person as the thesis supervisor',
      );
    }

    // Validate reviewer is an instructor
    const reviewer = await this.prisma.user.findUnique({
      where: { id: dto.reviewerId },
    });

    if (!reviewer || reviewer.role !== UserRole.INSTRUCTOR) {
      throw new BadRequestException('Reviewer must be an active instructor');
    }

    // Thesis must be SUBMITTED to assign reviewer
    if (thesis.status !== ThesisStatus.SUBMITTED) {
      throw new BadRequestException(
        `Cannot assign reviewer to thesis with status "${thesis.status}". Thesis must be SUBMITTED first.`,
      );
    }

    // Create reviewer assignment and transition thesis to PHASE1_GRADING
    const [assignment] = await this.prisma.$transaction([
      this.prisma.thesisReviewer.create({
        data: {
          thesisId: dto.thesisId,
          reviewerId: dto.reviewerId,
          assignedBy: adminId,
        },
        include: {
          reviewer: {
            select: { id: true, userId: true, fullName: true, email: true },
          },
        },
      }),
      this.prisma.thesis.update({
        where: { id: dto.thesisId },
        data: { status: ThesisStatus.PHASE1_GRADING },
      }),
    ]);

    this.eventEmitter.emit(NOTIFICATION_EVENTS.REVIEWER_ASSIGNED, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      reviewerId: dto.reviewerId,
      reviewerName: reviewer.fullName,
      studentId: thesis.studentId,
      instructorId: thesis.instructorId,
    } as ReviewerAssignedEvent);

    return assignment;
  }

  /**
   * Remove reviewer assignment (admin only).
   * Reverts thesis to SUBMITTED if it was in PHASE1_GRADING.
   */
  async removeReviewer(thesisId: string) {
    const assignment = await this.prisma.thesisReviewer.findUnique({
      where: { thesisId },
    });

    if (!assignment) {
      throw new NotFoundException('No reviewer assigned to this thesis');
    }

    // Check if any grades exist
    const gradesExist = await this.prisma.thesisGrade.findFirst({
      where: { thesisId, gradeType: 'REVIEWER' },
    });

    if (gradesExist) {
      throw new BadRequestException(
        'Cannot remove reviewer — reviewer grade already submitted. Delete the grade first.',
      );
    }

    await this.prisma.$transaction([
      this.prisma.thesisReviewer.delete({ where: { thesisId } }),
      this.prisma.thesis.update({
        where: { id: thesisId },
        data: { status: ThesisStatus.SUBMITTED },
      }),
    ]);

    return { message: 'Reviewer removed successfully' };
  }

  /**
   * Get reviewer assignment for a thesis.
   */
  async getReviewer(thesisId: string) {
    return this.prisma.thesisReviewer.findUnique({
      where: { thesisId },
      include: {
        reviewer: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            email: true,
            academicTitle: true,
            instructorDomains: {
              include: {
                domain: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });
  }

  /**
   * Suggest reviewers for a thesis based on domain matching.
   * Returns instructors ranked by domain overlap, excluding the supervisor.
   */
  async suggestReviewers(thesisId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        domains: { select: { domainId: true } },
        instructor: {
          include: {
            instructorDomains: { select: { domainId: true } },
          },
        },
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Use thesis domains if available, fallback to supervisor domains
    const thesisDomainIds = thesis.domains.length > 0
      ? thesis.domains.map((d) => d.domainId)
      : thesis.instructor.instructorDomains.map((d) => d.domainId);

    // Get all instructors except the supervisor, with their domains and workload
    const instructors = await this.prisma.user.findMany({
      where: {
        role: UserRole.INSTRUCTOR,
        isActive: true,
        NOT: { id: thesis.instructorId },
      },
      select: {
        id: true,
        userId: true,
        fullName: true,
        email: true,
        academicTitle: true,
        instructorDomains: {
          include: {
            domain: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: { reviewerAssignments: true },
        },
      },
    });

    // Score by domain overlap with thesis domains (soft match)
    const suggestions = instructors.map((instructor) => {
      const instructorDomainIds = instructor.instructorDomains.map(
        (d) => d.domain.id,
      );
      const matchingDomains = instructorDomainIds.filter((id) =>
        thesisDomainIds.includes(id),
      );

      return {
        ...instructor,
        domains: instructor.instructorDomains.map((d) => d.domain),
        instructorDomains: undefined,
        domainMatchCount: matchingDomains.length,
        currentWorkload: instructor._count.reviewerAssignments,
      };
    });

    // Sort by domain match (descending), then workload (ascending)
    suggestions.sort((a, b) => {
      if (b.domainMatchCount !== a.domainMatchCount) {
        return b.domainMatchCount - a.domainMatchCount;
      }
      return a.currentWorkload - b.currentWorkload;
    });

    return suggestions;
  }

  /**
   * Admin bulk assigns a single reviewer to multiple theses.
   * Each thesis must be SUBMITTED. Partial success is allowed.
   */
  async bulkAssignReviewer(
    dto: BulkAssignReviewerDto,
    adminId: string,
  ): Promise<{
    succeeded: string[];
    failed: { id: string; reason: string }[];
  }> {
    const reviewer = await this.prisma.user.findUnique({
      where: { id: dto.reviewerId },
    });

    if (!reviewer || reviewer.role !== UserRole.INSTRUCTOR) {
      throw new BadRequestException('Reviewer must be an active instructor');
    }

    const succeeded: string[] = [];
    const failed: { id: string; reason: string }[] = [];

    for (const thesisId of dto.thesisIds) {
      try {
        const thesis = await this.prisma.thesis.findUnique({
          where: { id: thesisId },
          include: { reviewer: true },
        });

        if (!thesis) {
          failed.push({ id: thesisId, reason: 'Thesis not found' });
          continue;
        }

        if (thesis.status !== ThesisStatus.SUBMITTED) {
          failed.push({
            id: thesisId,
            reason: `Thesis status is "${thesis.status}", must be SUBMITTED`,
          });
          continue;
        }

        if (thesis.reviewer) {
          failed.push({
            id: thesisId,
            reason: 'Thesis already has a reviewer assigned',
          });
          continue;
        }

        if (dto.reviewerId === thesis.instructorId) {
          failed.push({
            id: thesisId,
            reason: 'Reviewer cannot be the thesis supervisor',
          });
          continue;
        }

        await this.prisma.$transaction([
          this.prisma.thesisReviewer.create({
            data: {
              thesisId,
              reviewerId: dto.reviewerId,
              assignedBy: adminId,
            },
          }),
          this.prisma.thesis.update({
            where: { id: thesisId },
            data: { status: ThesisStatus.PHASE1_GRADING },
          }),
        ]);

        this.eventEmitter.emit(NOTIFICATION_EVENTS.REVIEWER_ASSIGNED, {
          thesisId: thesis.id,
          thesisTitle: thesis.thesisTitle,
          reviewerId: dto.reviewerId,
          reviewerName: reviewer.fullName,
          studentId: thesis.studentId,
          instructorId: thesis.instructorId,
        } as ReviewerAssignedEvent);

        succeeded.push(thesisId);
      } catch {
        failed.push({ id: thesisId, reason: 'Unexpected error during assignment' });
      }
    }

    return { succeeded, failed };
  }

  /**
   * Suggest reviewers for multiple theses based on union of all supervisors' domains.
   * Excludes all supervisors from the candidate pool.
   */
  async suggestReviewersForMultiple(thesisIds: string[]) {
    const theses = await this.prisma.thesis.findMany({
      where: { id: { in: thesisIds } },
      include: {
        domains: { select: { domainId: true } },
        instructor: {
          include: {
            instructorDomains: { select: { domainId: true } },
          },
        },
      },
    });

    if (theses.length === 0) {
      throw new NotFoundException('No theses found');
    }

    const supervisorIds = new Set(theses.map((t) => t.instructorId));
    // Use thesis domains if available, fallback to supervisor domains per thesis
    const allThesisDomainIds = new Set(
      theses.flatMap((t) =>
        t.domains.length > 0
          ? t.domains.map((d) => d.domainId)
          : t.instructor.instructorDomains.map((d) => d.domainId),
      ),
    );

    const instructors = await this.prisma.user.findMany({
      where: {
        role: UserRole.INSTRUCTOR,
        isActive: true,
        NOT: { id: { in: [...supervisorIds] } },
      },
      select: {
        id: true,
        userId: true,
        fullName: true,
        email: true,
        academicTitle: true,
        instructorDomains: {
          include: {
            domain: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: { reviewerAssignments: true },
        },
      },
    });

    const suggestions = instructors.map((instructor) => {
      const instructorDomainIds = instructor.instructorDomains.map(
        (d) => d.domain.id,
      );
      const matchingDomains = instructorDomainIds.filter((id) =>
        allThesisDomainIds.has(id),
      );

      return {
        ...instructor,
        domains: instructor.instructorDomains.map((d) => d.domain),
        instructorDomains: undefined,
        domainMatchCount: matchingDomains.length,
        currentWorkload: instructor._count.reviewerAssignments,
      };
    });

    suggestions.sort((a, b) => {
      if (b.domainMatchCount !== a.domainMatchCount) {
        return b.domainMatchCount - a.domainMatchCount;
      }
      return a.currentWorkload - b.currentWorkload;
    });

    return suggestions;
  }

  /**
   * Get reviewer workload summary for admin.
   */
  async getWorkloadSummary(periodId?: string) {
    const where = periodId
      ? { thesis: { periodId } }
      : {};

    const assignments = await this.prisma.thesisReviewer.groupBy({
      by: ['reviewerId'],
      where,
      _count: { reviewerId: true },
    });

    const reviewerIds = assignments.map((a) => a.reviewerId);
    const reviewers = await this.prisma.user.findMany({
      where: { id: { in: reviewerIds } },
      select: {
        id: true,
        userId: true,
        fullName: true,
        academicTitle: true,
      },
    });

    const reviewerMap = new Map(reviewers.map((r) => [r.id, r]));

    return assignments.map((a) => ({
      reviewer: reviewerMap.get(a.reviewerId),
      thesisCount: a._count.reviewerId,
    }));
  }
}
