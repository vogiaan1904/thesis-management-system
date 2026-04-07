import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AssignReviewerDto } from './dto/assign-reviewer.dto';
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
      student1Id: thesis.student1Id,
      student2Id: thesis.student2Id,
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

    const supervisorDomainIds = thesis.instructor.instructorDomains.map(
      (d) => d.domainId,
    );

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

    // Score by domain overlap with supervisor's domains (soft match)
    const suggestions = instructors.map((instructor) => {
      const instructorDomainIds = instructor.instructorDomains.map(
        (d) => d.domain.id,
      );
      const matchingDomains = instructorDomainIds.filter((id) =>
        supervisorDomainIds.includes(id),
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
