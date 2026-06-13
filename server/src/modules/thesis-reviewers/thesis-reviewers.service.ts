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
import { GenerateReviewerPlanDto } from './dto/generate-reviewer-plan.dto';
import { ApplyReviewerPlanDto } from './dto/apply-reviewer-plan.dto';
import { SaveReviewerPlanDraftDto } from './dto/save-reviewer-plan-draft.dto';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type { ReviewerAssignedEvent } from '../notifications/notification-events';
import {
  GradeType,
  Prisma,
  SuggestionDraftStatus,
  SuggestionDraftType,
  ThesisStatus,
  UserRole,
} from '@prisma/client';
import {
  buildDomainGroupMap,
  computeDomainMatchScore,
} from '../../common/utils/domain-scoring.util';
import {
  matchReviewers,
  ReviewerCapacity,
  ReviewerMatchEdge,
} from './reviewer-matching.util';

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
   * Replace the reviewer for a thesis. Deletes the old reviewer's grade,
   * assigns the new reviewer, and reverts thesis to PHASE1_GRADING if it
   * had already progressed to ELIGIBLE_FOR_DEFENSE or NOT_ELIGIBLE.
   */
  async replaceReviewer(thesisId: string, newReviewerId: string) {
    const assignment = await this.prisma.thesisReviewer.findUnique({
      where: { thesisId },
    });

    if (!assignment) {
      throw new NotFoundException('No reviewer assigned to this thesis');
    }

    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
    });
    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Block replacement if thesis has progressed beyond Phase 1
    const allowedStatuses: ThesisStatus[] = [
      ThesisStatus.PHASE1_GRADING,
      ThesisStatus.ELIGIBLE_FOR_DEFENSE,
      ThesisStatus.NOT_ELIGIBLE,
    ];
    if (!allowedStatuses.includes(thesis.status)) {
      throw new BadRequestException(
        `Cannot replace reviewer — thesis is in "${thesis.status}". Reviewer can only be replaced during Phase 1.`,
      );
    }

    // Validate new reviewer is an instructor and not the supervisor
    const newReviewer = await this.prisma.user.findUnique({
      where: { id: newReviewerId },
    });
    if (!newReviewer || newReviewer.role !== UserRole.INSTRUCTOR) {
      throw new BadRequestException(
        'New reviewer must be an active instructor',
      );
    }
    if (thesis.instructorId === newReviewerId) {
      throw new BadRequestException('Reviewer cannot be the thesis supervisor');
    }
    if (assignment.reviewerId === newReviewerId) {
      throw new BadRequestException(
        'New reviewer is the same as the current reviewer',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Delete old reviewer's grade (if exists)
      await tx.thesisGrade.deleteMany({
        where: { thesisId, gradeType: GradeType.REVIEWER },
      });

      // Update reviewer assignment
      await tx.thesisReviewer.update({
        where: { thesisId },
        data: { reviewerId: newReviewerId },
      });

      // Revert thesis to PHASE1_GRADING if it had progressed
      if (
        thesis.status === ThesisStatus.ELIGIBLE_FOR_DEFENSE ||
        thesis.status === ThesisStatus.NOT_ELIGIBLE
      ) {
        await tx.thesis.update({
          where: { id: thesisId },
          data: { status: ThesisStatus.PHASE1_GRADING },
        });
      }
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.REVIEWER_ASSIGNED, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      reviewerId: newReviewerId,
      reviewerName: newReviewer.fullName,
      studentId: thesis.studentId,
      instructorId: thesis.instructorId,
    } as ReviewerAssignedEvent);

    return { message: 'Reviewer replaced successfully' };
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
    const thesisDomainIds =
      thesis.domains.length > 0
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

    // Load domain group map for tiered scoring
    const domainToGroups = await buildDomainGroupMap(this.prisma);
    const thesisDomainIdSet = new Set(thesisDomainIds);

    // Score by tiered domain matching (exact=1.0, same-group=0.5)
    const suggestions = instructors.map((instructor) => {
      const instructorDomainIdSet = new Set(
        instructor.instructorDomains.map((d) => d.domain.id),
      );
      const { exactCount, groupCount, tieredScore } = computeDomainMatchScore(
        thesisDomainIdSet,
        instructorDomainIdSet,
        domainToGroups,
      );

      return {
        ...instructor,
        domains: instructor.instructorDomains.map((d) => d.domain),
        instructorDomains: undefined,
        domainMatchCount: exactCount,
        domainGroupMatchCount: groupCount,
        domainScore: tieredScore,
        currentWorkload: instructor._count.reviewerAssignments,
      };
    });

    // Sort by tiered score (descending), then workload (ascending)
    suggestions.sort((a, b) => {
      if (b.domainScore !== a.domainScore) {
        return b.domainScore - a.domainScore;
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
        failed.push({
          id: thesisId,
          reason: 'Unexpected error during assignment',
        });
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

    // Load domain group map for tiered scoring
    const domainToGroups = await buildDomainGroupMap(this.prisma);

    const suggestions = instructors.map((instructor) => {
      const instructorDomainIdSet = new Set(
        instructor.instructorDomains.map((d) => d.domain.id),
      );
      const { exactCount, groupCount, tieredScore } = computeDomainMatchScore(
        allThesisDomainIds,
        instructorDomainIdSet,
        domainToGroups,
      );

      return {
        ...instructor,
        domains: instructor.instructorDomains.map((d) => d.domain),
        instructorDomains: undefined,
        domainMatchCount: exactCount,
        domainGroupMatchCount: groupCount,
        domainScore: tieredScore,
        currentWorkload: instructor._count.reviewerAssignments,
      };
    });

    suggestions.sort((a, b) => {
      if (b.domainScore !== a.domainScore) {
        return b.domainScore - a.domainScore;
      }
      return a.currentWorkload - b.currentWorkload;
    });

    return suggestions;
  }

  /**
   * Get reviewer workload summary for admin.
   */
  async getWorkloadSummary(periodId?: string) {
    const where = periodId ? { thesis: { periodId } } : {};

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

  // ============ BATCH REVIEWER PLAN ============

  /**
   * Generate a reviewer-centric assignment plan.
   * Uses a scoring matrix (domain match + workload balance) with greedy
   * best-match assignment. Output is grouped by reviewer for easy admin review.
   */
  async generateReviewerPlan(dto: GenerateReviewerPlanDto) {
    const balanceWeight = dto.balanceWeight ?? 1;
    const DOMAIN_MATCH_SCORE = 3;

    // Load domain group map once for tiered scoring
    const domainToGroups = await buildDomainGroupMap(this.prisma);

    // 1. Fetch all SUBMITTED theses without reviewers in this period
    const theses = await this.prisma.thesis.findMany({
      where: {
        periodId: dto.periodId,
        status: ThesisStatus.SUBMITTED,
        reviewer: null,
      },
      include: {
        instructor: {
          select: {
            id: true,
            fullName: true,
          },
        },
        student: {
          select: { userId: true },
        },
        domains: {
          include: { domain: { select: { id: true, name: true } } },
        },
      },
    });

    if (theses.length === 0) {
      throw new BadRequestException(
        'No SUBMITTED theses without reviewers found in this period',
      );
    }

    // 2. Fetch instructors eligible as reviewers (filtered if availableReviewerIds provided)
    const instructorWhere: {
      role: UserRole;
      isActive: true;
      id?: { in: string[] };
    } = {
      role: UserRole.INSTRUCTOR,
      isActive: true,
    };
    if (dto.availableReviewerIds && dto.availableReviewerIds.length > 0) {
      instructorWhere.id = { in: dto.availableReviewerIds };
    }
    const instructors = await this.prisma.user.findMany({
      where: instructorWhere,
      select: {
        id: true,
        fullName: true,
        academicTitle: true,
        instructorDomains: {
          include: { domain: { select: { id: true, name: true } } },
        },
        _count: { select: { reviewerAssignments: true } },
      },
    });

    // Compute adaptive maxReviewLoad if not provided
    const maxReviewLoad =
      dto.maxReviewLoad ?? Math.ceil(theses.length / instructors.length) + 2;

    // Build instructor lookup
    const instructorMap = new Map(
      instructors.map((inst) => [
        inst.id,
        {
          id: inst.id,
          fullName: inst.fullName,
          academicTitle: inst.academicTitle,
          domains: inst.instructorDomains.map((d) => d.domain),
          domainIds: new Set(inst.instructorDomains.map((d) => d.domain.id)),
          existingWorkload: inst._count.reviewerAssignments,
          newAssignments: 0,
        },
      ]),
    );

    // Resolve thesis domain IDs (fallback to supervisor domains)
    const thesisProfiles = theses.map((t) => {
      const thesisDomains =
        t.domains.length > 0 ? t.domains.map((d) => d.domain) : [];
      const thesisDomainIds =
        t.domains.length > 0
          ? new Set(t.domains.map((d) => d.domain.id))
          : (instructorMap.get(t.instructorId)?.domainIds ?? new Set<string>());

      // If thesis has no explicit domains, use supervisor's domains for display too
      const displayDomains =
        t.domains.length > 0
          ? thesisDomains
          : [...(instructorMap.get(t.instructorId)?.domains ?? [])];

      return {
        id: t.id,
        thesisTitle: t.thesisTitle,
        studentName: t.studentName,
        studentUserId: t.student?.userId ?? t.studentUserId ?? '',
        supervisorId: t.instructorId,
        supervisor: { id: t.instructor.id, fullName: t.instructor.fullName },
        domainIds: thesisDomainIds,
        domains: displayDomains,
      };
    });

    // 3. Build eligible (thesis, reviewer) edges with tiered domain scores.
    //    A pair is eligible when the reviewer is not the thesis supervisor;
    //    ineligible pairs are simply absent, so they can never be assigned.
    const edges: ReviewerMatchEdge[] = [];
    const exactMatchByPair = new Map<string, number>(); // `${thesisId}|${reviewerId}` → exactCount
    for (const thesis of thesisProfiles) {
      for (const inst of instructorMap.values()) {
        if (inst.id === thesis.supervisorId) continue; // reviewer !== supervisor
        const { exactCount, tieredScore } = computeDomainMatchScore(
          thesis.domainIds,
          inst.domainIds,
          domainToGroups,
        );
        edges.push({ thesisId: thesis.id, reviewerId: inst.id, tieredScore });
        exactMatchByPair.set(`${thesis.id}|${inst.id}`, exactCount);
      }
    }

    // 4. Optimal assignment via min-cost max-flow (replaces greedy best-match).
    //    Solves the SAME objective the greedy approximated locally
    //    (domainWeight·tieredScore − balanceWeight·load) but globally, and
    //    assigns every thesis that can be assigned (completeness).
    const reviewerCapacities: ReviewerCapacity[] = [
      ...instructorMap.values(),
    ].map((inst) => ({
      reviewerId: inst.id,
      remainingCapacity: Math.max(0, maxReviewLoad - inst.existingWorkload),
      existingWorkload: inst.existingWorkload,
    }));

    const matchResult = matchReviewers({
      thesisIds: thesisProfiles.map((t) => t.id),
      reviewers: reviewerCapacities,
      edges,
      domainWeight: DOMAIN_MATCH_SCORE,
      balanceWeight,
    });

    const assignments = matchResult.assignments; // thesisId → reviewerId
    const domainMatchCounts = new Map<string, number>(); // thesisId → exact match count
    const warnings: string[] = [];
    const unassigned: {
      thesisId: string;
      thesisTitle: string | null;
      supervisorId: string;
      reason: string;
    }[] = [];

    for (const [thesisId, reviewerId] of assignments) {
      const inst = instructorMap.get(reviewerId);
      if (inst) inst.newAssignments++;
      domainMatchCounts.set(
        thesisId,
        exactMatchByPair.get(`${thesisId}|${reviewerId}`) ?? 0,
      );
    }

    const profileById = new Map(thesisProfiles.map((t) => [t.id, t]));
    for (const thesisId of matchResult.unassignedThesisIds) {
      const thesis = profileById.get(thesisId)!;
      const hasEligibleReviewer = [...instructorMap.values()].some(
        (inst) => inst.id !== thesis.supervisorId,
      );
      unassigned.push({
        thesisId: thesis.id,
        thesisTitle: thesis.thesisTitle,
        supervisorId: thesis.supervisorId,
        reason: hasEligibleReviewer
          ? 'All eligible reviewers have reached maxReviewLoad'
          : 'No eligible reviewer available (only the supervisor matches)',
      });
    }

    // 5. Group output by reviewer
    const reviewerThesesMap = new Map<string, typeof thesisProfiles>();
    for (const [thesisId, reviewerId] of assignments) {
      if (!reviewerThesesMap.has(reviewerId)) {
        reviewerThesesMap.set(reviewerId, []);
      }
      reviewerThesesMap
        .get(reviewerId)!
        .push(thesisProfiles.find((t) => t.id === thesisId)!);
    }

    const reviewerGroups = [...reviewerThesesMap.entries()]
      .map(([reviewerId, assignedTheses]) => {
        const inst = instructorMap.get(reviewerId)!;
        return {
          reviewer: {
            id: inst.id,
            fullName: inst.fullName,
            academicTitle: inst.academicTitle,
            domains: inst.domains,
          },
          currentWorkload: inst.existingWorkload,
          newAssignments: inst.newAssignments,
          theses: assignedTheses.map((t) => ({
            id: t.id,
            thesisTitle: t.thesisTitle,
            studentName: t.studentName,
            studentUserId: t.studentUserId,
            supervisor: t.supervisor,
            domainMatchCount: domainMatchCounts.get(t.id) ?? 0,
            domains: t.domains,
          })),
        };
      })
      .sort((a, b) => b.newAssignments - a.newAssignments);

    // Workload imbalance warnings
    const avgLoad =
      reviewerGroups.length > 0 ? assignments.size / reviewerGroups.length : 0;
    for (const group of reviewerGroups) {
      if (group.newAssignments > avgLoad * 2 && group.newAssignments > 2) {
        warnings.push(
          `Reviewer "${group.reviewer.fullName}" has ${group.newAssignments} new assignments, exceeding 2x average (${Math.round(avgLoad * 100) / 100})`,
        );
      }
    }

    if (unassigned.length > 0) {
      warnings.push(
        `${unassigned.length} thesis(es) could not be assigned — no eligible reviewer with remaining capacity`,
      );
    }

    return {
      summary: {
        totalTheses: theses.length,
        totalReviewers: reviewerGroups.length,
        totalInstructors: instructors.length,
        averageLoad:
          reviewerGroups.length > 0
            ? Math.round((assignments.size / reviewerGroups.length) * 100) / 100
            : 0,
        maxReviewLoad,
        warnings,
      },
      reviewerGroups,
      unassigned,
    };
  }

  /**
   * Apply a reviewed reviewer plan. Validates and creates assignments in a transaction.
   */
  async applyReviewerPlan(
    dto: ApplyReviewerPlanDto,
    adminId: string,
  ): Promise<{
    succeeded: string[];
    failed: { id: string; reason: string }[];
  }> {
    const succeeded: string[] = [];
    const failed: { id: string; reason: string }[] = [];

    for (const item of dto.assignments) {
      try {
        const thesis = await this.prisma.thesis.findUnique({
          where: { id: item.thesisId },
          include: { reviewer: true },
        });

        if (!thesis) {
          failed.push({ id: item.thesisId, reason: 'Thesis not found' });
          continue;
        }

        if (thesis.periodId !== dto.periodId) {
          failed.push({
            id: item.thesisId,
            reason: 'Thesis does not belong to the specified period',
          });
          continue;
        }

        if (thesis.status !== ThesisStatus.SUBMITTED) {
          failed.push({
            id: item.thesisId,
            reason: `Thesis status is "${thesis.status}", must be SUBMITTED`,
          });
          continue;
        }

        if (thesis.reviewer) {
          failed.push({
            id: item.thesisId,
            reason: 'Thesis already has a reviewer assigned',
          });
          continue;
        }

        if (item.reviewerId === thesis.instructorId) {
          failed.push({
            id: item.thesisId,
            reason: 'Reviewer cannot be the thesis supervisor',
          });
          continue;
        }

        const reviewer = await this.prisma.user.findUnique({
          where: { id: item.reviewerId },
        });

        if (!reviewer || reviewer.role !== UserRole.INSTRUCTOR) {
          failed.push({
            id: item.thesisId,
            reason: 'Reviewer must be an active instructor',
          });
          continue;
        }

        await this.prisma.$transaction([
          this.prisma.thesisReviewer.create({
            data: {
              thesisId: item.thesisId,
              reviewerId: item.reviewerId,
              assignedBy: adminId,
            },
          }),
          this.prisma.thesis.update({
            where: { id: item.thesisId },
            data: { status: ThesisStatus.PHASE1_GRADING },
          }),
        ]);

        this.eventEmitter.emit(NOTIFICATION_EVENTS.REVIEWER_ASSIGNED, {
          thesisId: thesis.id,
          thesisTitle: thesis.thesisTitle,
          reviewerId: item.reviewerId,
          reviewerName: reviewer.fullName,
          studentId: thesis.studentId,
          instructorId: thesis.instructorId,
        } as ReviewerAssignedEvent);

        succeeded.push(item.thesisId);
      } catch {
        failed.push({
          id: item.thesisId,
          reason: 'Unexpected error during assignment',
        });
      }
    }

    // Mark draft as APPLIED if any assignments succeeded
    if (succeeded.length > 0) {
      await this.prisma.suggestionDraft.updateMany({
        where: {
          periodId: dto.periodId,
          type: SuggestionDraftType.REVIEWER_PLAN,
          status: SuggestionDraftStatus.SAVED,
        },
        data: { status: SuggestionDraftStatus.APPLIED },
      });
    }

    return { succeeded, failed };
  }

  // ============ Draft Methods ============

  async saveReviewerPlanDraft(dto: SaveReviewerPlanDraftDto, adminId: string) {
    // Store only IDs: assignments + config
    const slimData = {
      assignments: dto.assignments,
    };

    return this.prisma.suggestionDraft.upsert({
      where: {
        periodId_type: {
          periodId: dto.periodId,
          type: SuggestionDraftType.REVIEWER_PLAN,
        },
      },
      create: {
        periodId: dto.periodId,
        type: SuggestionDraftType.REVIEWER_PLAN,
        status: SuggestionDraftStatus.SAVED,
        data: slimData as unknown as Prisma.InputJsonValue,
        config: (dto.config ?? {}) as unknown as Prisma.InputJsonValue,
        createdBy: adminId,
      },
      update: {
        status: SuggestionDraftStatus.SAVED,
        data: slimData as unknown as Prisma.InputJsonValue,
        config: (dto.config ?? {}) as unknown as Prisma.InputJsonValue,
        createdBy: adminId,
        updatedAt: new Date(),
      },
    });
  }

  async getReviewerPlanDraft(periodId: string) {
    const draft = await this.prisma.suggestionDraft.findUnique({
      where: {
        periodId_type: {
          periodId,
          type: SuggestionDraftType.REVIEWER_PLAN,
        },
      },
    });

    if (!draft) return null;

    // Extract assignments from slim stored data
    const storedData = draft.data as {
      assignments: { thesisId: string; reviewerId: string }[];
    };
    const assignments = storedData.assignments ?? [];

    const thesisIds = assignments.map((a) => a.thesisId);
    const reviewerIds = [...new Set(assignments.map((a) => a.reviewerId))];

    // Hydrate thesis data from DB
    const theses =
      thesisIds.length > 0
        ? await this.prisma.thesis.findMany({
            where: { id: { in: thesisIds } },
            select: {
              id: true,
              thesisTitle: true,
              studentName: true,
              status: true,
              instructorId: true,
              instructor: { select: { id: true, fullName: true } },
              domains: {
                select: { domain: { select: { id: true, name: true } } },
              },
            },
          })
        : [];

    // Hydrate reviewer data from DB
    const reviewers =
      reviewerIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: reviewerIds } },
            select: {
              id: true,
              fullName: true,
              academicTitle: true,
              instructorDomains: {
                select: { domain: { select: { id: true, name: true } } },
              },
              reviewerAssignments: {
                select: { id: true },
              },
            },
          })
        : [];

    const thesisMap = new Map(theses.map((t) => [t.id, t]));
    const reviewerMap = new Map(reviewers.map((r) => [r.id, r]));

    // Compute domain match scores
    const domainToGroups = await buildDomainGroupMap(this.prisma);

    // Build staleness warnings
    const warnings: string[] = [];
    for (const thesis of theses) {
      if (thesis.status !== ThesisStatus.SUBMITTED) {
        warnings.push(
          `Thesis "${thesis.thesisTitle}" is now ${thesis.status} — generate a new plan before applying`,
        );
      }
    }

    // Group assignments by reviewer (same shape as generate output)
    const reviewerThesesMap = new Map<
      string,
      { thesisId: string; reviewerId: string }[]
    >();
    for (const assignment of assignments) {
      if (!reviewerThesesMap.has(assignment.reviewerId)) {
        reviewerThesesMap.set(assignment.reviewerId, []);
      }
      reviewerThesesMap.get(assignment.reviewerId)!.push(assignment);
    }

    const reviewerGroups = [...reviewerThesesMap.entries()]
      .map(([reviewerId, groupAssignments]) => {
        const reviewer = reviewerMap.get(reviewerId);
        if (!reviewer) return null;

        const reviewerDomainIds = new Set<string>(
          reviewer.instructorDomains.map((d) => d.domain.id),
        );

        return {
          reviewer: {
            id: reviewer.id,
            fullName: reviewer.fullName,
            academicTitle: reviewer.academicTitle,
            domains: reviewer.instructorDomains.map((d) => d.domain),
          },
          currentWorkload: reviewer.reviewerAssignments.length,
          newAssignments: groupAssignments.length,
          theses: groupAssignments
            .map((a) => {
              const thesis = thesisMap.get(a.thesisId);
              if (!thesis) return null;

              const thesisDomainIds = new Set<string>(
                thesis.domains.map((d) => d.domain.id),
              );
              const matchScore = computeDomainMatchScore(
                thesisDomainIds,
                reviewerDomainIds,
                domainToGroups,
              );

              return {
                id: thesis.id,
                thesisTitle: thesis.thesisTitle,
                studentName: thesis.studentName,
                supervisor: thesis.instructor,
                domainMatchCount: matchScore.exactCount,
                domainGroupMatchCount: matchScore.groupCount,
                domainScore: matchScore.tieredScore,
                domains: thesis.domains.map((d) => d.domain),
              };
            })
            .filter((t): t is NonNullable<typeof t> => t !== null),
        };
      })
      .filter((g): g is NonNullable<typeof g> => g !== null)
      .sort((a, b) => b.newAssignments - a.newAssignments);

    // Build hydrated plan (same shape as generate-plan response)
    const hydratedData = {
      summary: {
        totalTheses: thesisIds.length,
        totalReviewers: reviewerGroups.length,
        totalInstructors: reviewerIds.length,
        averageLoad:
          reviewerGroups.length > 0
            ? Math.round((thesisIds.length / reviewerGroups.length) * 100) / 100
            : 0,
        maxReviewLoad:
          (draft.config as { maxReviewLoad?: number })?.maxReviewLoad ?? 0,
        warnings: [],
      },
      reviewerGroups,
      unassigned: [] as {
        thesisId: string;
        thesisTitle: string | null;
        supervisorId: string;
        reason: string;
      }[],
    };

    return {
      ...draft,
      data: hydratedData,
      warnings,
    };
  }

  async deleteReviewerPlanDraft(periodId: string) {
    const draft = await this.prisma.suggestionDraft.findUnique({
      where: {
        periodId_type: {
          periodId,
          type: SuggestionDraftType.REVIEWER_PLAN,
        },
      },
    });
    if (!draft) {
      throw new NotFoundException(
        'No reviewer plan draft found for this period',
      );
    }
    await this.prisma.suggestionDraft.delete({ where: { id: draft.id } });
    return { deleted: true };
  }
}
