import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CreateCouncilDto } from './dto/create-council.dto';
import { AssignThesesDto } from './dto/assign-theses.dto';
import { GenerateCouncilsDto } from './dto/generate-councils.dto';
import { BulkCreateCouncilsDto } from './dto/bulk-create-councils.dto';
import { SaveCommitteeDraftDto } from './dto/save-committee-draft.dto';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type { ThesisAssignedToCouncilEvent } from '../notifications/notification-events';
import {
  CouncilRole,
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

@Injectable()
export class DefenseCouncilsService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  /**
   * Admin creates a defense council with members.
   */
  async create(dto: CreateCouncilDto) {
    // Validate period exists
    const period = await this.prisma.period.findUnique({
      where: { id: dto.periodId },
    });
    if (!period) {
      throw new NotFoundException('Period not found');
    }

    // Validate council composition: exactly 1 CHAIR, exactly 1 SECRETARY
    const chairs = dto.members.filter((m) => m.role === CouncilRole.CHAIR);
    const secretaries = dto.members.filter(
      (m) => m.role === CouncilRole.SECRETARY,
    );
    if (chairs.length !== 1) {
      throw new BadRequestException('Council must have exactly 1 CHAIR');
    }
    if (secretaries.length !== 1) {
      throw new BadRequestException('Council must have exactly 1 SECRETARY');
    }

    // Validate no duplicate users
    const userIds = dto.members.map((m) => m.userId);
    if (new Set(userIds).size !== userIds.length) {
      throw new BadRequestException('Same person cannot be on a council twice');
    }

    // Validate all members are instructors
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds }, role: UserRole.INSTRUCTOR, isActive: true },
    });
    if (users.length !== userIds.length) {
      throw new BadRequestException(
        'All council members must be active instructors',
      );
    }

    return this.prisma.defenseCouncil.create({
      data: {
        periodId: dto.periodId,
        name: dto.name,
        members: {
          create: dto.members.map((m) => ({
            userId: m.userId,
            role: m.role,
          })),
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                academicTitle: true,
              },
            },
          },
          orderBy: { role: 'asc' },
        },
      },
    });
  }

  /**
   * Assign theses to a council. Transitions theses to DEFENSE_SCHEDULED.
   */
  async assignTheses(councilId: string, dto: AssignThesesDto) {
    const council = await this.prisma.defenseCouncil.findUnique({
      where: { id: councilId },
      include: { members: true },
    });

    if (!council) {
      throw new NotFoundException('Defense council not found');
    }

    // Validate all theses exist and are ELIGIBLE_FOR_DEFENSE
    const theses = await this.prisma.thesis.findMany({
      where: { id: { in: dto.thesisIds } },
      include: { defenseCouncilThesis: true },
    });

    if (theses.length !== dto.thesisIds.length) {
      throw new NotFoundException('One or more theses not found');
    }

    for (const thesis of theses) {
      if (thesis.status !== ThesisStatus.ELIGIBLE_FOR_DEFENSE) {
        throw new BadRequestException(
          `Thesis "${thesis.thesisTitle}" has status "${thesis.status}". Only ELIGIBLE_FOR_DEFENSE theses can be assigned.`,
        );
      }
      if (thesis.defenseCouncilThesis) {
        throw new ConflictException(
          `Thesis "${thesis.thesisTitle}" is already assigned to a council`,
        );
      }
    }

    // Create assignments and update statuses in a transaction
    await this.prisma.$transaction([
      ...dto.thesisIds.map((thesisId) =>
        this.prisma.defenseCouncilThesis.create({
          data: { councilId, thesisId },
        }),
      ),
      ...dto.thesisIds.map((thesisId) =>
        this.prisma.thesis.update({
          where: { id: thesisId },
          data: { status: ThesisStatus.DEFENSE_SCHEDULED },
        }),
      ),
    ]);

    // Emit notifications
    const memberIds = council.members.map((m) => m.userId);
    for (const thesis of theses) {
      this.eventEmitter.emit(NOTIFICATION_EVENTS.THESIS_ASSIGNED_TO_COUNCIL, {
        thesisId: thesis.id,
        thesisTitle: thesis.thesisTitle,
        councilId: council.id,
        councilName: council.name,
        studentId: thesis.studentId,
        instructorId: thesis.instructorId,
        memberIds,
      } as ThesisAssignedToCouncilEvent);
    }

    return { message: `${dto.thesisIds.length} theses assigned to council` };
  }

  /**
   * Remove a thesis from a council. Reverts to ELIGIBLE_FOR_DEFENSE.
   */
  async removeThesis(councilId: string, thesisId: string) {
    const assignment = await this.prisma.defenseCouncilThesis.findFirst({
      where: { councilId, thesisId },
    });

    if (!assignment) {
      throw new NotFoundException('Thesis is not assigned to this council');
    }

    // Check no council grades exist
    const councilGrades = await this.prisma.thesisGrade.findFirst({
      where: { thesisId, gradeType: 'COUNCIL' },
    });

    if (councilGrades) {
      throw new BadRequestException(
        'Cannot remove thesis — council grades already submitted',
      );
    }

    await this.prisma.$transaction([
      this.prisma.defenseCouncilThesis.delete({
        where: { id: assignment.id },
      }),
      this.prisma.thesis.update({
        where: { id: thesisId },
        data: { status: ThesisStatus.ELIGIBLE_FOR_DEFENSE },
      }),
    ]);

    return { message: 'Thesis removed from council' };
  }

  /**
   * Get a council with members and assigned theses.
   */
  async findOne(councilId: string) {
    const council = await this.prisma.defenseCouncil.findUnique({
      where: { id: councilId },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                userId: true,
                fullName: true,
                email: true,
                academicTitle: true,
              },
            },
          },
          orderBy: { role: 'asc' },
        },
        theses: {
          include: {
            thesis: {
              select: {
                id: true,
                thesisTitle: true,
                status: true,
                finalGrade: true,
                studentUserId: true,
                studentName: true,
                instructor: {
                  select: {
                    fullName: true,
                    academicTitle: true,
                  },
                },
                reviewer: {
                  include: {
                    reviewer: {
                      select: {
                        fullName: true,
                        academicTitle: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!council) {
      throw new NotFoundException('Defense council not found');
    }

    return council;
  }

  /**
   * List all councils for a period.
   */
  async findByPeriod(periodId: string) {
    return this.prisma.defenseCouncil.findMany({
      where: { periodId },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                academicTitle: true,
              },
            },
          },
          orderBy: { role: 'asc' },
        },
        _count: { select: { theses: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * Delete a council (admin only). Only if no grades submitted.
   */
  async remove(councilId: string) {
    const council = await this.prisma.defenseCouncil.findUnique({
      where: { id: councilId },
      include: { theses: { select: { thesisId: true } } },
    });

    if (!council) {
      throw new NotFoundException('Defense council not found');
    }

    // Check no council grades exist for any thesis in this council
    if (council.theses.length > 0) {
      const thesisIds = council.theses.map((t) => t.thesisId);
      const councilGrades = await this.prisma.thesisGrade.findFirst({
        where: { thesisId: { in: thesisIds }, gradeType: 'COUNCIL' },
      });

      if (councilGrades) {
        throw new BadRequestException(
          'Cannot delete council — grades already submitted',
        );
      }

      // Revert theses to ELIGIBLE_FOR_DEFENSE
      await this.prisma.thesis.updateMany({
        where: { id: { in: thesisIds } },
        data: { status: ThesisStatus.ELIGIBLE_FOR_DEFENSE },
      });
    }

    await this.prisma.defenseCouncil.delete({ where: { id: councilId } });

    return { message: 'Council deleted' };
  }

  /**
   * Replace a council member. Deletes the old member's grades for all theses
   * in the council, reverts any COMPLETED/FAILED theses back to DEFENSE_SCHEDULED,
   * and assigns the new instructor to the same role.
   */
  async replaceMember(councilId: string, memberId: string, newUserId: string) {
    const council = await this.prisma.defenseCouncil.findUnique({
      where: { id: councilId },
      include: {
        members: true,
        theses: { select: { thesisId: true } },
      },
    });

    if (!council) {
      throw new NotFoundException('Defense council not found');
    }

    const oldMember = council.members.find((m) => m.id === memberId);
    if (!oldMember) {
      throw new NotFoundException('Member not found in this council');
    }

    if (oldMember.userId === newUserId) {
      throw new BadRequestException(
        'New member is the same as the current member',
      );
    }

    // Validate new user is an INSTRUCTOR
    const newUser = await this.prisma.user.findUnique({
      where: { id: newUserId },
    });
    if (!newUser || newUser.role !== UserRole.INSTRUCTOR) {
      throw new BadRequestException('New member must be an active instructor');
    }

    // Check new user is not already in this council
    const alreadyMember = council.members.find((m) => m.userId === newUserId);
    if (alreadyMember) {
      throw new ConflictException(
        'This instructor is already a member of this council',
      );
    }

    const thesisIds = council.theses.map((t) => t.thesisId);

    await this.prisma.$transaction(async (tx) => {
      // Delete old member's council grades and criteria for theses in this council
      if (thesisIds.length > 0) {
        const oldGrades = await tx.thesisGrade.findMany({
          where: {
            thesisId: { in: thesisIds },
            gradeType: GradeType.COUNCIL,
            graderId: oldMember.userId,
          },
          select: { id: true },
        });

        if (oldGrades.length > 0) {
          const gradeIds = oldGrades.map((g) => g.id);
          await tx.gradeCriteria.deleteMany({
            where: { thesisGradeId: { in: gradeIds } },
          });
          await tx.thesisGrade.deleteMany({
            where: { id: { in: gradeIds } },
          });
        }

        // Revert any COMPLETED/FAILED theses back to DEFENSE_SCHEDULED
        await tx.thesis.updateMany({
          where: {
            id: { in: thesisIds },
            status: { in: [ThesisStatus.COMPLETED, ThesisStatus.FAILED] },
          },
          data: {
            status: ThesisStatus.DEFENSE_SCHEDULED,
            finalGrade: null,
            completedAt: null,
          },
        });
      }

      // Replace the member
      await tx.councilMember.update({
        where: { id: memberId },
        data: { userId: newUserId },
      });
    });

    return this.findOne(councilId);
  }

  /**
   * Suggest council members for a period.
   * Ranks instructors by domain coverage of eligible theses and workload balance.
   */
  async suggestCouncilMembers(periodId: string) {
    // 1. Get all eligible theses and their domains (fallback to supervisor domains)
    const eligibleTheses = await this.prisma.thesis.findMany({
      where: {
        periodId,
        status: {
          in: [
            ThesisStatus.ELIGIBLE_FOR_DEFENSE,
            ThesisStatus.DEFENSE_SCHEDULED,
          ],
        },
      },
      select: {
        id: true,
        instructorId: true,
        domains: { select: { domainId: true } },
        instructor: {
          select: {
            instructorDomains: { select: { domainId: true } },
          },
        },
      },
    });

    // Collect all domain IDs across eligible theses (thesis domains first, fallback to supervisor)
    const thesisDomainIds = new Set<string>();
    for (const thesis of eligibleTheses) {
      const domainSource =
        thesis.domains.length > 0
          ? thesis.domains
          : thesis.instructor.instructorDomains;
      for (const d of domainSource) {
        thesisDomainIds.add(d.domainId);
      }
    }

    // 2. Get all active instructors with domains + existing council workload for this period
    const instructors = await this.prisma.user.findMany({
      where: {
        role: UserRole.INSTRUCTOR,
        isActive: true,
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
        councilMemberships: {
          where: {
            council: { periodId },
          },
          select: { id: true },
        },
      },
    });

    // 3. Load domain group map for tiered scoring
    const domainToGroups = await buildDomainGroupMap(this.prisma);

    // 4. Score each instructor
    const suggestions = instructors.map((instructor) => {
      const scores = this.scoreInstructor(
        instructor.instructorDomains.map((d) => d.domain.id),
        thesisDomainIds,
        instructor.councilMemberships.length,
        domainToGroups,
      );

      return {
        id: instructor.id,
        userId: instructor.userId,
        fullName: instructor.fullName,
        email: instructor.email,
        academicTitle: instructor.academicTitle,
        domains: instructor.instructorDomains.map((d) => d.domain),
        domainCoverageCount: scores.domainCoverageCount,
        domainGroupCoverageCount: scores.domainGroupCoverageCount,
        domainScore: scores.domainScore,
        currentCouncilCount: scores.currentCouncilCount,
        score: scores.compositeScore,
      };
    });

    // 5. Sort: higher composite score first
    suggestions.sort((a, b) => b.score - a.score);

    return suggestions;
  }

  // ============ Bulk Generation ============

  /**
   * Returns overview data for the generation dashboard.
   * Includes eligible thesis count, unresolved count, domain distribution,
   * and blocking reasons that prevent generation.
   */
  async getGenerationOverview(periodId: string) {
    const period = await this.prisma.period.findUnique({
      where: { id: periodId },
    });
    if (!period) {
      throw new NotFoundException('Period not found');
    }

    // Count theses by relevant statuses
    const [
      eligibleThesesCount,
      phase1GradingCount,
      unresolvedCount,
      existingCouncilsCount,
      availableInstructorsCount,
    ] = await Promise.all([
      this.prisma.thesis.count({
        where: { periodId, status: ThesisStatus.ELIGIBLE_FOR_DEFENSE },
      }),
      // PHASE1_GRADING: reviewer assigned but grading still in progress
      this.prisma.thesis.count({
        where: { periodId, status: ThesisStatus.PHASE1_GRADING },
      }),
      // Truly unresolved: no reviewer assigned yet
      this.prisma.thesis.count({
        where: {
          periodId,
          status: { in: [ThesisStatus.IN_PROGRESS, ThesisStatus.SUBMITTED] },
        },
      }),
      this.prisma.defenseCouncil.count({ where: { periodId } }),
      this.prisma.user.count({
        where: { role: UserRole.INSTRUCTOR, isActive: true },
      }),
    ]);

    // Domain distribution from eligible theses (thesis domains, fallback to supervisor)
    const eligibleTheses = await this.prisma.thesis.findMany({
      where: { periodId, status: ThesisStatus.ELIGIBLE_FOR_DEFENSE },
      select: {
        domains: {
          select: { domain: { select: { id: true, name: true } } },
        },
        instructor: {
          select: {
            instructorDomains: {
              select: { domain: { select: { id: true, name: true } } },
            },
          },
        },
      },
    });

    const domainCounts = new Map<
      string,
      { domainName: string; count: number }
    >();
    for (const thesis of eligibleTheses) {
      const domainSource =
        thesis.domains.length > 0
          ? thesis.domains.map((d) => d.domain)
          : thesis.instructor.instructorDomains.map((d) => d.domain);
      for (const domain of domainSource) {
        const existing = domainCounts.get(domain.id);
        if (existing) {
          existing.count++;
        } else {
          domainCounts.set(domain.id, {
            domainName: domain.name,
            count: 1,
          });
        }
      }
    }

    const domainDistribution = Array.from(domainCounts.entries())
      .map(([domainId, { domainName, count }]) => ({
        domainId,
        domainName,
        count,
      }))
      .sort((a, b) => b.count - a.count);

    // Determine blocking reasons
    // Note: PHASE1_GRADING theses (reviewer assigned, grading in progress) no longer block generation
    // They are included in draft generation but Apply is disabled until all reach ELIGIBLE_FOR_DEFENSE
    const blockingReasons: string[] = [];
    if (existingCouncilsCount > 0) {
      blockingReasons.push(
        'Councils already exist for this period. Delete them first.',
      );
    }
    if (unresolvedCount > 0) {
      blockingReasons.push(
        `${unresolvedCount} theses have no reviewer assigned yet (must be at least in Phase 1 grading).`,
      );
    }
    if (eligibleThesesCount === 0 && phase1GradingCount === 0) {
      blockingReasons.push('No theses with reviewers assigned found.');
    }

    return {
      eligibleThesesCount,
      phase1GradingCount,
      unresolvedCount,
      existingCouncilsCount,
      availableInstructorsCount,
      domainDistribution,
      canGenerate: blockingReasons.length === 0,
      // canApply is true only when all theses are fully graded (no PHASE1_GRADING theses)
      canApply: blockingReasons.length === 0 && phase1GradingCount === 0,
      blockingReasons,
    };
  }

  /**
   * Generate draft councils using supervisor-centric clustering.
   *
   * The algorithm groups theses by supervisor and merges supervisor groups
   * into clusters (constrained to ≤ councilSize unique supervisors per cluster).
   * Merging prefers groups linked through shared reviewers or domain overlap.
   *
   * All supervisors in a cluster become mandatory council members. Remaining
   * seats are filled by reviewers from the cluster, then domain-matched outsiders.
   * This guarantees each thesis's supervisor sits on the council.
   *
   * Returns draft data without persisting anything.
   */
  async generateDraftCouncils(dto: GenerateCouncilsDto) {
    const maxPerCouncil = dto.maxThesesPerCouncil ?? 8;
    const councilSize = dto.councilSize ?? 3;

    // Load domain group map for tiered scoring
    const domainToGroups = await buildDomainGroupMap(this.prisma);

    // Validate chair candidates are provided
    if (!dto.chairCandidates || dto.chairCandidates.length === 0) {
      throw new BadRequestException(
        'At least one chair candidate must be configured before generating committees',
      );
    }

    // Pre-validation: check blocking conditions
    const overview = await this.getGenerationOverview(dto.periodId);
    if (!overview.canGenerate) {
      throw new BadRequestException(
        `Cannot generate councils: ${overview.blockingReasons.join(' ')}`,
      );
    }

    // Step 1: Fetch eligible theses with supervisor, reviewer, and domain info
    // Includes both ELIGIBLE_FOR_DEFENSE and PHASE1_GRADING theses (reviewer assigned)
    const eligibleTheses = await this.prisma.thesis.findMany({
      where: {
        periodId: dto.periodId,
        status: {
          in: [ThesisStatus.ELIGIBLE_FOR_DEFENSE, ThesisStatus.PHASE1_GRADING],
        },
      },
      select: {
        id: true,
        thesisTitle: true,
        instructorId: true,
        studentName: true,
        domains: { select: { domainId: true } },
        instructor: {
          select: {
            id: true,
            fullName: true,
            instructorDomains: {
              select: { domainId: true },
            },
          },
        },
        reviewer: {
          select: {
            reviewerId: true,
            reviewer: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        },
      },
    });

    // Fetch all active instructors with domains + existing workload
    const instructors = await this.prisma.user.findMany({
      where: { role: UserRole.INSTRUCTOR, isActive: true },
      select: {
        id: true,
        fullName: true,
        email: true,
        academicTitle: true,
        instructorDomains: {
          include: { domain: { select: { id: true, name: true } } },
        },
        councilMemberships: {
          where: { council: { periodId: dto.periodId } },
          select: { id: true },
        },
      },
    });

    if (instructors.length < councilSize) {
      throw new BadRequestException(
        `Not enough instructors (need at least ${councilSize}, have ${instructors.length})`,
      );
    }

    // Step 2: Cluster theses by supervisor, merging groups with shared reviewers/domains
    const clusters = this.clusterThesesBySupervisor(
      eligibleTheses,
      maxPerCouncil,
      councilSize,
      domainToGroups,
    );

    // Step 3: Select members from each cluster's reviewer network
    const instructorMap = new Map(instructors.map((inst) => [inst.id, inst]));
    const globalWorkload = new Map<string, number>();
    for (const inst of instructors) {
      if (inst.councilMemberships.length > 0) {
        globalWorkload.set(inst.id, inst.councilMemberships.length);
      }
    }

    // Academic title ranking for Chair selection (higher = more senior)
    const titleRank = (title: string | null): number => {
      if (!title) return 0;
      if (title.includes('PGS')) return 4; // Associate Professor
      if (title.startsWith('TS')) return 3; // Doctor
      if (title.startsWith('THS') || title.startsWith('ThS')) return 2; // Master
      return 1;
    };

    // Build chair candidate tracking if provided
    const chairCandidateMap = dto.chairCandidates
      ? new Map(
          dto.chairCandidates.map((c) => [
            c.userId,
            { maxCouncils: c.maxCouncils, assigned: 0 },
          ]),
        )
      : null;

    const draftCouncils = clusters.map((cluster, index) => {
      // Collect cluster-level data
      const clusterSupervisorIds = new Set(cluster.map((t) => t.instructorId));
      const clusterReviewerIds = new Set(
        cluster.filter((t) => t.reviewer).map((t) => t.reviewer!.reviewerId),
      );
      const clusterDomainIds = new Set<string>();

      for (const thesis of cluster) {
        const domainSource =
          thesis.domains.length > 0
            ? thesis.domains
            : thesis.instructor.instructorDomains;
        for (const d of domainSource) {
          clusterDomainIds.add(d.domainId);
        }
      }

      // Helper: score an instructor for this cluster
      const scoreCandidate = (instId: string) => {
        const inst = instructorMap.get(instId);
        if (!inst) return null;

        const instDomainIds = new Set(
          inst.instructorDomains.map((d) => d.domain.id),
        );
        const { tieredScore: domainCoverage } = computeDomainMatchScore(
          clusterDomainIds,
          instDomainIds,
          domainToGroups,
        );
        const workload = globalWorkload.get(instId) ?? 0;
        const supCount = cluster.filter(
          (t) => t.instructorId === instId,
        ).length;
        const revCount = cluster.filter(
          (t) => t.reviewer?.reviewerId === instId,
        ).length;

        return {
          instructor: inst,
          supervisorCount: supCount,
          reviewerCount: revCount,
          domainCoverage,
          score: revCount * 3 + supCount * 2 + domainCoverage - workload * 0.5,
          workload,
          isSupervisor: clusterSupervisorIds.has(instId),
        };
      };

      // Mandatory: all supervisors in this cluster
      const mandatoryMembers = [...clusterSupervisorIds]
        .map((id) => scoreCandidate(id))
        .filter(
          (m): m is NonNullable<ReturnType<typeof scoreCandidate>> =>
            m !== null,
        );

      const selectedIds = new Set(mandatoryMembers.map((m) => m.instructor.id));
      const remainingSeats = Math.max(0, councilSize - mandatoryMembers.length);

      // Fill remaining seats: prefer reviewers from cluster, then domain-matched outsiders
      type ScoredMember = NonNullable<ReturnType<typeof scoreCandidate>>;
      let fillers: ScoredMember[] = [];

      if (remainingSeats > 0) {
        // Reviewers from this cluster who aren't already selected as supervisors
        const reviewerCandidates = [...clusterReviewerIds]
          .filter((rid) => !selectedIds.has(rid))
          .map((rid) => scoreCandidate(rid))
          .filter((m): m is ScoredMember => m !== null)
          .sort((a, b) => b.score - a.score || a.workload - b.workload);

        fillers = reviewerCandidates.slice(0, remainingSeats);

        // If still not enough, fill from domain-matched outsiders
        if (fillers.length < remainingSeats) {
          const usedIds = new Set([
            ...selectedIds,
            ...fillers.map((f) => f.instructor.id),
          ]);
          const outsiders = instructors
            .filter((inst) => !usedIds.has(inst.id))
            .map((inst) => {
              const instDomainIds = new Set(
                inst.instructorDomains.map((d) => d.domain.id),
              );
              const { tieredScore: domainCoverage } = computeDomainMatchScore(
                clusterDomainIds,
                instDomainIds,
                domainToGroups,
              );
              const workload = globalWorkload.get(inst.id) ?? 0;
              return {
                instructor: inst,
                supervisorCount: 0,
                reviewerCount: 0,
                domainCoverage,
                score: domainCoverage - workload * 0.5,
                workload,
                isSupervisor: false,
              };
            })
            .sort((a, b) => b.score - a.score || a.workload - b.workload);

          fillers = [
            ...fillers,
            ...outsiders.slice(0, remainingSeats - fillers.length),
          ];
        }
      }

      const allSelected = [...mandatoryMembers, ...fillers];

      // Update global workload tracking
      for (const s of allSelected) {
        globalWorkload.set(
          s.instructor.id,
          (globalWorkload.get(s.instructor.id) ?? 0) + 1,
        );
      }

      // Assign roles with chair candidate constraints
      const assignRoles = (
        members: typeof allSelected,
      ): ((typeof allSelected)[0] & { role: CouncilRole })[] => {
        let chairId: string | null = null;

        if (chairCandidateMap) {
          // Select chair from candidate list, respecting constraints:
          // 1) Must be in chairCandidates list
          // 2) Cannot supervise any thesis in this council
          // 3) Must not have exceeded their maxCouncils cap
          // 4) Among uncapped chairs, pick the one with fewest assignments (balance)
          const eligibleChairs = members
            .filter((m) => {
              const candidate = chairCandidateMap.get(m.instructor.id);
              if (!candidate) return false;
              // Chair cannot supervise any thesis in this council
              if (clusterSupervisorIds.has(m.instructor.id)) return false;
              // Respect maxCouncils cap
              if (
                candidate.maxCouncils !== undefined &&
                candidate.assigned >= candidate.maxCouncils
              )
                return false;
              return true;
            })
            .sort((a, b) => {
              const aCandidate = chairCandidateMap.get(a.instructor.id)!;
              const bCandidate = chairCandidateMap.get(b.instructor.id)!;
              // Prefer uncapped candidates with fewer assignments (balance)
              const aUncapped = aCandidate.maxCouncils === undefined;
              const bUncapped = bCandidate.maxCouncils === undefined;
              if (aUncapped && bUncapped) {
                // Both uncapped: pick fewest assigned for balance
                if (aCandidate.assigned !== bCandidate.assigned) {
                  return aCandidate.assigned - bCandidate.assigned;
                }
              }
              // Tie-break by academic title (higher = better)
              return (
                titleRank(b.instructor.academicTitle) -
                titleRank(a.instructor.academicTitle)
              );
            });

          // If no eligible chair among current members, try adding one from the candidate list
          if (eligibleChairs.length > 0) {
            chairId = eligibleChairs[0].instructor.id;
          } else {
            // Try to find an external chair candidate not already on the council
            const usedIds = new Set(members.map((m) => m.instructor.id));
            const externalChairs = [...chairCandidateMap.entries()]
              .filter(([userId, candidate]) => {
                if (usedIds.has(userId)) return false;
                // Cannot supervise any thesis in this council
                if (clusterSupervisorIds.has(userId)) return false;
                if (
                  candidate.maxCouncils !== undefined &&
                  candidate.assigned >= candidate.maxCouncils
                )
                  return false;
                return instructorMap.has(userId);
              })
              .sort(([, a], [, b]) => {
                const aUncapped = a.maxCouncils === undefined;
                const bUncapped = b.maxCouncils === undefined;
                if (aUncapped && bUncapped) return a.assigned - b.assigned;
                return 0;
              });

            if (externalChairs.length > 0) {
              const [extChairId] = externalChairs[0];
              const extScored = scoreCandidate(extChairId);
              if (extScored) {
                // Replace the lowest-scoring non-supervisor filler, or add if under councilSize
                const nonSupervisorFillers = members.filter(
                  (m) => !m.isSupervisor,
                );
                if (
                  members.length >= councilSize &&
                  nonSupervisorFillers.length > 0
                ) {
                  const weakest = nonSupervisorFillers.sort(
                    (a, b) => a.score - b.score,
                  )[0];
                  const idx = members.findIndex(
                    (m) => m.instructor.id === weakest.instructor.id,
                  );
                  members[idx] = extScored;
                } else {
                  members.push(extScored);
                }
                chairId = extChairId;
                globalWorkload.set(
                  extChairId,
                  (globalWorkload.get(extChairId) ?? 0) + 1,
                );
              }
            }
          }

          // Track chair assignment
          if (chairId) {
            const candidate = chairCandidateMap.get(chairId);
            if (candidate) candidate.assigned++;
          }
        }

        // Fallback: original logic (non-supervisor with highest title)
        if (!chairId) {
          const sorted = [...members].sort((a, b) => {
            if (a.isSupervisor !== b.isSupervisor) {
              return a.isSupervisor ? 1 : -1;
            }
            return (
              titleRank(b.instructor.academicTitle) -
              titleRank(a.instructor.academicTitle)
            );
          });
          chairId = sorted[0].instructor.id;
        }

        // Secretary: prefer a supervisor
        const remaining = members.filter((m) => m.instructor.id !== chairId);
        const secretaryCandidate = remaining.find((m) => m.isSupervisor);
        const secretaryId = (secretaryCandidate ?? remaining[0]).instructor.id;

        return members.map((m) => ({
          ...m,
          role:
            m.instructor.id === chairId
              ? CouncilRole.CHAIR
              : m.instructor.id === secretaryId
                ? CouncilRole.SECRETARY
                : CouncilRole.MEMBER,
        }));
      };

      const membersWithRoles = assignRoles(allSelected);

      return {
        name: `Council ${index + 1}`,
        members: membersWithRoles.map((s) => ({
          userId: s.instructor.id,
          fullName: s.instructor.fullName,
          email: s.instructor.email,
          academicTitle: s.instructor.academicTitle,
          domains: s.instructor.instructorDomains.map((d) => d.domain),
          role: s.role,
          isSupervisor: s.isSupervisor,
          isReviewer: s.reviewerCount > 0,
          score: s.score,
        })),
        theses: cluster.map((t) => ({
          id: t.id,
          thesisTitle: t.thesisTitle,
          studentName: t.studentName,
          supervisorName: t.instructor.fullName,
          supervisorId: t.instructorId,
          reviewerName: t.reviewer?.reviewer.fullName ?? null,
          reviewerId: t.reviewer?.reviewerId ?? null,
        })),
        stats: {
          thesisCount: cluster.length,
          supervisorsIncluded: membersWithRoles.filter((s) => s.isSupervisor)
            .length,
          reviewersIncluded: membersWithRoles.filter((s) => s.reviewerCount > 0)
            .length,
        },
      };
    });

    return {
      councils: draftCouncils,
      // Apply is only available when all included theses are ELIGIBLE_FOR_DEFENSE
      canApply: overview.canApply,
    };
  }

  /**
   * Create all councils in a single transaction.
   * Validates composition, assigns theses, and transitions statuses.
   */
  async bulkCreate(dto: BulkCreateCouncilsDto) {
    // Validate period exists
    const period = await this.prisma.period.findUnique({
      where: { id: dto.periodId },
    });
    if (!period) {
      throw new NotFoundException('Period not found');
    }

    // Block if councils already exist
    const existingCount = await this.prisma.defenseCouncil.count({
      where: { periodId: dto.periodId },
    });
    if (existingCount > 0) {
      throw new BadRequestException(
        'Councils already exist for this period. Delete them first.',
      );
    }

    // Collect all thesis IDs and member IDs for cross-council validation
    const allThesisIds: string[] = [];
    const allMemberUserIds = new Set<string>();

    for (let i = 0; i < dto.councils.length; i++) {
      const council = dto.councils[i];

      // Per-council composition validation
      const chairs = council.members.filter(
        (m) => m.role === CouncilRole.CHAIR,
      );
      const secretaries = council.members.filter(
        (m) => m.role === CouncilRole.SECRETARY,
      );
      if (chairs.length !== 1) {
        throw new BadRequestException(
          `Council "${council.name}": must have exactly 1 CHAIR`,
        );
      }
      if (secretaries.length !== 1) {
        throw new BadRequestException(
          `Council "${council.name}": must have exactly 1 SECRETARY`,
        );
      }

      // No duplicate users within council
      const userIds = council.members.map((m) => m.userId);
      if (new Set(userIds).size !== userIds.length) {
        throw new BadRequestException(
          `Council "${council.name}": duplicate members`,
        );
      }

      for (const uid of userIds) allMemberUserIds.add(uid);

      // Collect thesis IDs and check for cross-council duplicates
      for (const tid of council.thesisIds) {
        if (allThesisIds.includes(tid)) {
          throw new BadRequestException(
            `Thesis ${tid} appears in multiple councils`,
          );
        }
        allThesisIds.push(tid);
      }
    }

    // Validate all members are active instructors
    const users = await this.prisma.user.findMany({
      where: {
        id: { in: Array.from(allMemberUserIds) },
        role: UserRole.INSTRUCTOR,
        isActive: true,
      },
      select: { id: true },
    });
    if (users.length !== allMemberUserIds.size) {
      throw new BadRequestException(
        'All council members must be active instructors',
      );
    }

    // Validate all theses exist and are ELIGIBLE_FOR_DEFENSE
    if (allThesisIds.length > 0) {
      const theses = await this.prisma.thesis.findMany({
        where: { id: { in: allThesisIds } },
        select: { id: true, status: true, thesisTitle: true },
      });

      if (theses.length !== allThesisIds.length) {
        throw new NotFoundException('One or more theses not found');
      }

      for (const thesis of theses) {
        if (thesis.status !== ThesisStatus.ELIGIBLE_FOR_DEFENSE) {
          throw new BadRequestException(
            `Thesis "${thesis.thesisTitle}" has status "${thesis.status}". Only ELIGIBLE_FOR_DEFENSE theses can be assigned.`,
          );
        }
      }
    }

    // Execute everything in a single transaction
    const createdCouncils = await this.prisma.$transaction(async (tx) => {
      const councils = [];

      for (const councilDto of dto.councils) {
        const council = await tx.defenseCouncil.create({
          data: {
            periodId: dto.periodId,
            name: councilDto.name,
            members: {
              create: councilDto.members.map((m) => ({
                userId: m.userId,
                role: m.role,
              })),
            },
          },
          include: {
            members: {
              include: {
                user: {
                  select: {
                    id: true,
                    userId: true,
                    fullName: true,
                    academicTitle: true,
                  },
                },
              },
              orderBy: { role: 'asc' },
            },
          },
        });

        // Assign theses
        if (councilDto.thesisIds.length > 0) {
          await tx.defenseCouncilThesis.createMany({
            data: councilDto.thesisIds.map((thesisId) => ({
              councilId: council.id,
              thesisId,
            })),
          });

          await tx.thesis.updateMany({
            where: { id: { in: councilDto.thesisIds } },
            data: { status: ThesisStatus.DEFENSE_SCHEDULED },
          });
        }

        councils.push({
          ...council,
          _count: { theses: councilDto.thesisIds.length },
        });
      }

      return councils;
    });

    // Emit notifications for each thesis assignment
    for (const councilDto of dto.councils) {
      const council = createdCouncils.find((c) => c.name === councilDto.name);
      if (!council) continue;

      const memberIds = council.members.map((m) => m.userId);

      // Fetch thesis data for notifications
      if (councilDto.thesisIds.length > 0) {
        const theses = await this.prisma.thesis.findMany({
          where: { id: { in: councilDto.thesisIds } },
          select: {
            id: true,
            thesisTitle: true,
            studentId: true,
            instructorId: true,
          },
        });

        for (const thesis of theses) {
          this.eventEmitter.emit(
            NOTIFICATION_EVENTS.THESIS_ASSIGNED_TO_COUNCIL,
            {
              thesisId: thesis.id,
              thesisTitle: thesis.thesisTitle,
              councilId: council.id,
              councilName: council.name,
              studentId: thesis.studentId,
              instructorId: thesis.instructorId,
              memberIds,
            } as ThesisAssignedToCouncilEvent,
          );
        }
      }
    }

    // Mark committee draft as APPLIED if one exists
    await this.prisma.suggestionDraft.updateMany({
      where: {
        periodId: dto.periodId,
        type: SuggestionDraftType.COMMITTEE_SUGGESTION,
        status: SuggestionDraftStatus.SAVED,
      },
      data: { status: SuggestionDraftStatus.APPLIED },
    });

    return createdCouncils;
  }

  // ============ Draft Methods ============

  async saveCommitteeDraft(dto: SaveCommitteeDraftDto, adminId: string) {
    // Store only IDs: committee structures with member user IDs and thesis IDs
    const slimData = dto.committees.map((c) => ({
      name: c.name,
      members: c.members.map((m) => ({ userId: m.userId, role: m.role })),
      thesisIds: c.thesisIds,
    }));

    return this.prisma.suggestionDraft.upsert({
      where: {
        periodId_type: {
          periodId: dto.periodId,
          type: SuggestionDraftType.COMMITTEE_SUGGESTION,
        },
      },
      create: {
        periodId: dto.periodId,
        type: SuggestionDraftType.COMMITTEE_SUGGESTION,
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

  async getCommitteeDraft(periodId: string) {
    const draft = await this.prisma.suggestionDraft.findUnique({
      where: {
        periodId_type: {
          periodId,
          type: SuggestionDraftType.COMMITTEE_SUGGESTION,
        },
      },
    });

    if (!draft) return null;

    // Extract slim stored data
    const storedData = draft.data as {
      name: string;
      members: { userId: string; role: string }[];
      thesisIds: string[];
    }[];

    const committees = Array.isArray(storedData) ? storedData : [];

    // Collect all unique IDs for hydration
    const allThesisIds = committees.flatMap((c) => c.thesisIds);
    const allMemberIds = [
      ...new Set(committees.flatMap((c) => c.members.map((m) => m.userId))),
    ];

    // Hydrate thesis data
    const theses =
      allThesisIds.length > 0
        ? await this.prisma.thesis.findMany({
            where: { id: { in: allThesisIds } },
            select: {
              id: true,
              thesisTitle: true,
              studentName: true,
              status: true,
              instructorId: true,
              instructor: { select: { id: true, fullName: true } },
              reviewer: {
                select: {
                  reviewerId: true,
                  reviewer: { select: { id: true, fullName: true } },
                },
              },
            },
          })
        : [];

    // Hydrate member data
    const members =
      allMemberIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: allMemberIds } },
            select: {
              id: true,
              fullName: true,
              email: true,
              academicTitle: true,
              instructorDomains: {
                select: { domain: { select: { id: true, name: true } } },
              },
            },
          })
        : [];

    const thesisMap = new Map(theses.map((t) => [t.id, t]));
    const memberMap = new Map(members.map((m) => [m.id, m]));

    // Compute staleness warnings
    const warnings: string[] = [];
    const staleStatuses: ThesisStatus[] = [
      ThesisStatus.NOT_ELIGIBLE,
      ThesisStatus.DROPPED,
      ThesisStatus.DEFENSE_SCHEDULED,
      ThesisStatus.COMPLETED,
      ThesisStatus.FAILED,
    ];
    for (const thesis of theses) {
      if (staleStatuses.includes(thesis.status)) {
        warnings.push(
          `Thesis "${thesis.thesisTitle}" is now ${thesis.status} — generate a new suggestion before applying`,
        );
      }
    }

    // Compute canApply: all draft theses must be ELIGIBLE_FOR_DEFENSE
    let canApply = warnings.length === 0;
    if (canApply && allThesisIds.length > 0) {
      const phase1GradingTheses = theses.filter(
        (t) => t.status === ThesisStatus.PHASE1_GRADING,
      ).length;
      if (phase1GradingTheses > 0) canApply = false;
    }

    // Hydrate full committee objects (same shape as generateDraftCouncils output)
    const hydratedData = committees.map((committee) => {
      const committeeTheses = committee.thesisIds
        .map((tid) => thesisMap.get(tid))
        .filter((t): t is NonNullable<typeof t> => t !== null);

      const supervisorIds = new Set(committeeTheses.map((t) => t.instructorId));

      return {
        name: committee.name,
        members: committee.members
          .map((m) => {
            const user = memberMap.get(m.userId);
            if (!user) return null;
            return {
              userId: user.id,
              fullName: user.fullName,
              email: user.email,
              academicTitle: user.academicTitle,
              domains: user.instructorDomains.map((d) => d.domain),
              role: m.role,
              isSupervisor: supervisorIds.has(user.id),
              score: 0,
            };
          })
          .filter((m): m is NonNullable<typeof m> => m !== null),
        theses: committeeTheses.map((t) => ({
          id: t.id,
          thesisTitle: t.thesisTitle,
          studentName: t.studentName,
          supervisorName: t.instructor.fullName,
          supervisorId: t.instructorId,
          reviewerName: t.reviewer?.reviewer.fullName ?? null,
          reviewerId: t.reviewer?.reviewerId ?? null,
        })),
        stats: {
          thesisCount: committeeTheses.length,
          supervisorsIncluded: committee.members.filter((m) =>
            supervisorIds.has(m.userId),
          ).length,
        },
      };
    });

    return { ...draft, data: hydratedData, warnings, canApply };
  }

  async deleteCommitteeDraft(periodId: string) {
    const draft = await this.prisma.suggestionDraft.findUnique({
      where: {
        periodId_type: {
          periodId,
          type: SuggestionDraftType.COMMITTEE_SUGGESTION,
        },
      },
    });
    if (!draft) {
      throw new NotFoundException('No committee draft found for this period');
    }
    await this.prisma.suggestionDraft.delete({ where: { id: draft.id } });
    return { deleted: true };
  }

  // ============ Private Helpers ============

  /**
   * Cluster theses by supervisor, merging supervisor groups that share
   * reviewers or domain overlap.
   *
   * Constraints per cluster:
   *  - unique supervisors ≤ councilSize (so all supervisors fit as council members)
   *  - thesis count ≤ maxPerCluster
   *
   * Oversized supervisor groups (one supervisor with too many theses) are
   * split into chunks; the supervisor appears in each resulting council.
   */
  private clusterThesesBySupervisor<
    T extends {
      id: string;
      instructorId: string;
      domains: { domainId: string }[];
      instructor: { instructorDomains: { domainId: string }[] };
      reviewer: { reviewerId: string } | null;
    },
  >(
    theses: T[],
    maxPerCluster: number,
    councilSize: number,
    domainToGroups: Map<string, Set<string>>,
  ): T[][] {
    // Step 1: Group theses by supervisor
    const supervisorGroups = new Map<string, T[]>();
    for (const t of theses) {
      if (!supervisorGroups.has(t.instructorId)) {
        supervisorGroups.set(t.instructorId, []);
      }
      supervisorGroups.get(t.instructorId)!.push(t);
    }

    // Step 2: Create initial clusters — one per supervisor, split oversized ones
    type Cluster = { supervisorIds: Set<string>; theses: T[] };
    const clusters: Cluster[] = [];

    for (const [supId, group] of supervisorGroups) {
      if (group.length <= maxPerCluster) {
        clusters.push({
          supervisorIds: new Set([supId]),
          theses: [...group],
        });
      } else {
        // Split into chunks of maxPerCluster; supervisor is mandatory in each
        for (let i = 0; i < group.length; i += maxPerCluster) {
          clusters.push({
            supervisorIds: new Set([supId]),
            theses: group.slice(i, i + maxPerCluster),
          });
        }
      }
    }

    // Step 3: Iteratively merge best pair of clusters
    // Constraints: combined unique supervisors ≤ councilSize, combined theses ≤ maxPerCluster
    const computeMergeScore = (a: Cluster, b: Cluster): number => {
      const aReviewerIds = new Set(
        a.theses.filter((t) => t.reviewer).map((t) => t.reviewer!.reviewerId),
      );
      const bReviewerIds = new Set(
        b.theses.filter((t) => t.reviewer).map((t) => t.reviewer!.reviewerId),
      );

      let score = 0;

      // Shared reviewers between clusters (strong signal)
      for (const rid of bReviewerIds) {
        if (aReviewerIds.has(rid)) score += 3;
      }

      // Cross-links: one cluster's supervisor is reviewer in the other
      for (const supId of b.supervisorIds) {
        if (aReviewerIds.has(supId)) score += 2;
      }
      for (const supId of a.supervisorIds) {
        if (bReviewerIds.has(supId)) score += 2;
      }

      // Domain overlap as secondary signal
      const aDomains = new Set<string>();
      for (const t of a.theses) {
        const ds =
          t.domains.length > 0 ? t.domains : t.instructor.instructorDomains;
        for (const d of ds) aDomains.add(d.domainId);
      }
      const bDomains = new Set<string>();
      for (const t of b.theses) {
        const ds =
          t.domains.length > 0 ? t.domains : t.instructor.instructorDomains;
        for (const d of ds) bDomains.add(d.domainId);
      }
      const { tieredScore } = computeDomainMatchScore(
        aDomains,
        bDomains,
        domainToGroups,
      );
      score += tieredScore * 0.5;

      return score;
    };

    let changed = true;
    while (changed) {
      changed = false;
      let bestI = -1;
      let bestJ = -1;
      let bestScore = 0;

      for (let i = 0; i < clusters.length; i++) {
        for (let j = i + 1; j < clusters.length; j++) {
          // Check constraints
          const combinedSupervisors = new Set([
            ...clusters[i].supervisorIds,
            ...clusters[j].supervisorIds,
          ]);
          if (combinedSupervisors.size > councilSize) continue;
          if (
            clusters[i].theses.length + clusters[j].theses.length >
            maxPerCluster
          )
            continue;

          const score = computeMergeScore(clusters[i], clusters[j]);
          if (score > bestScore) {
            bestScore = score;
            bestI = i;
            bestJ = j;
          }
        }
      }

      if (bestI >= 0 && bestJ >= 0 && bestScore > 0) {
        // Merge j into i
        for (const id of clusters[bestJ].supervisorIds) {
          clusters[bestI].supervisorIds.add(id);
        }
        clusters[bestI].theses.push(...clusters[bestJ].theses);
        clusters.splice(bestJ, 1);
        changed = true;
      }
    }

    return clusters.map((c) => c.theses);
  }

  /**
   * Score an instructor for council suggestion.
   * Separating scoring logic makes it easy to upgrade the algorithm later.
   */
  private scoreInstructor(
    instructorDomainIds: string[],
    thesisDomainIds: Set<string>,
    currentCouncilCount: number,
    domainToGroups: Map<string, Set<string>>,
  ) {
    // Tiered domain scoring: exact match = 1.0, same-group match = 0.5
    const { exactCount, groupCount, tieredScore } = computeDomainMatchScore(
      thesisDomainIds,
      new Set(instructorDomainIds),
      domainToGroups,
    );

    // Composite score: tiered domain coverage (primary), lower workload (secondary)
    // workload penalty: each existing council membership reduces score by 0.5
    const compositeScore = tieredScore - currentCouncilCount * 0.5;

    return {
      domainCoverageCount: exactCount,
      domainGroupCoverageCount: groupCount,
      domainScore: tieredScore,
      currentCouncilCount,
      compositeScore,
    };
  }
}
