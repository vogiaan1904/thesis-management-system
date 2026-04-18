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
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type { ThesisAssignedToCouncilEvent } from '../notifications/notification-events';
import { CouncilRole, GradeType, ThesisStatus, UserRole } from '@prisma/client';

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

    // Validate no duplicate positions
    const positions = dto.members.map((m) => m.position);
    if (new Set(positions).size !== positions.length) {
      throw new BadRequestException('Each member must have a unique position');
    }

    // Validate no duplicate users
    const userIds = dto.members.map((m) => m.userId);
    if (new Set(userIds).size !== userIds.length) {
      throw new BadRequestException(
        'Same person cannot be on a council twice',
      );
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
            position: m.position,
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
          orderBy: { position: 'asc' },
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
          orderBy: { position: 'asc' },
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
          orderBy: { position: 'asc' },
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
   * and assigns the new instructor to the same position/role.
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
      throw new BadRequestException('New member is the same as the current member');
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
      throw new ConflictException('This instructor is already a member of this council');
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
          await tx.councilGradeCriteria.deleteMany({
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
      const domainSource = thesis.domains.length > 0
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

    // 3. Score each instructor
    const suggestions = instructors.map((instructor) => {
      const scores = this.scoreInstructor(
        instructor.instructorDomains.map((d) => d.domain.id),
        thesisDomainIds,
        instructor.councilMemberships.length,
      );

      return {
        id: instructor.id,
        userId: instructor.userId,
        fullName: instructor.fullName,
        email: instructor.email,
        academicTitle: instructor.academicTitle,
        domains: instructor.instructorDomains.map((d) => d.domain),
        domainCoverageCount: scores.domainCoverageCount,
        currentCouncilCount: scores.currentCouncilCount,
        score: scores.compositeScore,
      };
    });

    // 4. Sort: higher composite score first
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
      unresolvedCount,
      existingCouncilsCount,
      availableInstructorsCount,
    ] = await Promise.all([
      this.prisma.thesis.count({
        where: { periodId, status: ThesisStatus.ELIGIBLE_FOR_DEFENSE },
      }),
      this.prisma.thesis.count({
        where: {
          periodId,
          status: {
            in: [
              ThesisStatus.IN_PROGRESS,
              ThesisStatus.SUBMITTED,
              ThesisStatus.PHASE1_GRADING,
            ],
          },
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

    const domainCounts = new Map<string, { domainName: string; count: number }>();
    for (const thesis of eligibleTheses) {
      const domainSource = thesis.domains.length > 0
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
    const blockingReasons: string[] = [];
    if (existingCouncilsCount > 0) {
      blockingReasons.push(
        'Councils already exist for this period. Delete them first.',
      );
    }
    if (unresolvedCount > 0) {
      blockingReasons.push(
        `${unresolvedCount} theses still in unresolved states (must reach Eligible/Not Eligible/Dropped).`,
      );
    }
    if (eligibleThesesCount === 0) {
      blockingReasons.push('No eligible theses to assign.');
    }

    return {
      eligibleThesesCount,
      unresolvedCount,
      existingCouncilsCount,
      availableInstructorsCount,
      domainDistribution,
      canGenerate: blockingReasons.length === 0,
      blockingReasons,
    };
  }

  /**
   * Generate draft councils using the reviewer network algorithm.
   *
   * The algorithm builds a graph of instructors connected through reviewer
   * assignments (supervisor ↔ reviewer edges), finds connected components,
   * and uses those components to determine both thesis groupings AND council
   * members. This mirrors real practice where councils are formed from the
   * Phase 1 grading network — supervisors who cross-review each other's
   * students naturally form a council together.
   *
   * Returns draft data without persisting anything.
   */
  async generateDraftCouncils(dto: GenerateCouncilsDto) {
    const maxPerCouncil = dto.maxThesesPerCouncil ?? 8;
    const councilSize = dto.councilSize ?? 3;

    // Pre-validation: check blocking conditions
    const overview = await this.getGenerationOverview(dto.periodId);
    if (!overview.canGenerate) {
      throw new BadRequestException(
        `Cannot generate councils: ${overview.blockingReasons.join(' ')}`,
      );
    }

    // Step 1: Fetch eligible theses with supervisor, reviewer, and domain info
    const eligibleTheses = await this.prisma.thesis.findMany({
      where: {
        periodId: dto.periodId,
        status: ThesisStatus.ELIGIBLE_FOR_DEFENSE,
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

    // Step 2: Build reviewer network and cluster theses by connected components
    const clusters = this.clusterThesesByReviewerNetwork(
      eligibleTheses,
      maxPerCouncil,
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

    const draftCouncils = clusters.map((cluster, index) => {
      // Identify all instructors involved in this cluster (supervisors + reviewers)
      const supervisorThesisCount = new Map<string, number>();
      const reviewerThesisCount = new Map<string, number>();
      const clusterDomainIds = new Set<string>();

      for (const thesis of cluster) {
        supervisorThesisCount.set(
          thesis.instructorId,
          (supervisorThesisCount.get(thesis.instructorId) ?? 0) + 1,
        );
        if (thesis.reviewer) {
          reviewerThesisCount.set(
            thesis.reviewer.reviewerId,
            (reviewerThesisCount.get(thesis.reviewer.reviewerId) ?? 0) + 1,
          );
        }
        const domainSource =
          thesis.domains.length > 0
            ? thesis.domains
            : thesis.instructor.instructorDomains;
        for (const d of domainSource) {
          clusterDomainIds.add(d.domainId);
        }
      }

      // Collect network members: instructors who appear as supervisor OR reviewer
      const networkMemberIds = new Set<string>();
      for (const id of supervisorThesisCount.keys()) networkMemberIds.add(id);
      for (const id of reviewerThesisCount.keys()) networkMemberIds.add(id);

      // Score network members — prefer reviewers-only for Chair, supervisors for Member/Secretary
      const networkScored: {
        instructor: (typeof instructors)[0];
        supervisorCount: number;
        reviewerCount: number;
        domainCoverage: number;
        score: number;
        workload: number;
        isReviewerOnly: boolean;
      }[] = [];

      for (const memberId of networkMemberIds) {
        const inst = instructorMap.get(memberId);
        if (!inst) continue;

        const supCount = supervisorThesisCount.get(memberId) ?? 0;
        const revCount = reviewerThesisCount.get(memberId) ?? 0;
        const domainCoverage = inst.instructorDomains.filter((d) =>
          clusterDomainIds.has(d.domain.id),
        ).length;
        const workload = globalWorkload.get(memberId) ?? 0;

        // Reviewers who aren't supervisors are most valuable (independent evaluators)
        // Supervisors are valuable too but they already grade HD
        const score =
          revCount * 3 + supCount * 2 + domainCoverage - workload * 0.5;

        networkScored.push({
          instructor: inst,
          supervisorCount: supCount,
          reviewerCount: revCount,
          domainCoverage,
          score,
          workload,
          isReviewerOnly: supCount === 0 && revCount > 0,
        });
      }

      networkScored.sort(
        (a, b) => b.score - a.score || a.workload - b.workload,
      );

      // Select members: pick from network first, fill from outside if needed
      let selected = networkScored.slice(0, councilSize);

      // If network doesn't have enough members, fill from domain-matched instructors
      if (selected.length < councilSize) {
        const selectedIds = new Set(selected.map((s) => s.instructor.id));
        const fillers = instructors
          .filter((inst) => !selectedIds.has(inst.id))
          .map((inst) => {
            const domainCoverage = inst.instructorDomains.filter((d) =>
              clusterDomainIds.has(d.domain.id),
            ).length;
            const workload = globalWorkload.get(inst.id) ?? 0;
            return {
              instructor: inst,
              supervisorCount: 0,
              reviewerCount: 0,
              domainCoverage,
              score: domainCoverage - workload * 0.5,
              workload,
              isReviewerOnly: false,
            };
          })
          .sort((a, b) => b.score - a.score || a.workload - b.workload);

        selected = [
          ...selected,
          ...fillers.slice(0, councilSize - selected.length),
        ];
      }

      // Update global workload tracking
      for (const s of selected) {
        globalWorkload.set(
          s.instructor.id,
          (globalWorkload.get(s.instructor.id) ?? 0) + 1,
        );
      }

      // Assign roles: CHAIR goes to reviewer-only with highest academic title,
      // SECRETARY to a supervisor, remaining are MEMBER
      const assignRoles = (
        members: typeof selected,
      ): (typeof selected[0] & { role: CouncilRole })[] => {
        // Find best Chair candidate: reviewer-only first, then highest title
        const sorted = [...members].sort((a, b) => {
          // Prefer reviewer-only (not supervisor) for Chair
          if (a.isReviewerOnly !== b.isReviewerOnly) {
            return a.isReviewerOnly ? -1 : 1;
          }
          // Then by academic title rank
          return (
            titleRank(b.instructor.academicTitle) -
            titleRank(a.instructor.academicTitle)
          );
        });

        const chairId = sorted[0].instructor.id;

        // Secretary: prefer a supervisor (they handle admin docs for the council)
        const remaining = members.filter(
          (m) => m.instructor.id !== chairId,
        );
        const secretaryCandidate = remaining.find((m) => m.supervisorCount > 0);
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

      const membersWithRoles = assignRoles(selected);

      return {
        name: `Council ${index + 1}`,
        members: membersWithRoles.map((s, i) => ({
          userId: s.instructor.id,
          fullName: s.instructor.fullName,
          email: s.instructor.email,
          academicTitle: s.instructor.academicTitle,
          domains: s.instructor.instructorDomains.map((d) => d.domain),
          role: s.role,
          position: i + 1,
          isSupervisor: s.supervisorCount > 0,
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
          supervisorsIncluded: membersWithRoles.filter(
            (s) => s.supervisorCount > 0,
          ).length,
          reviewersIncluded: membersWithRoles.filter(
            (s) => s.reviewerCount > 0,
          ).length,
        },
      };
    });

    return draftCouncils;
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
      const chairs = council.members.filter((m) => m.role === CouncilRole.CHAIR);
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

      // Unique positions
      const positions = council.members.map((m) => m.position);
      if (new Set(positions).size !== positions.length) {
        throw new BadRequestException(
          `Council "${council.name}": each member must have a unique position`,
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
                position: m.position,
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
              orderBy: { position: 'asc' as const },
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

    return createdCouncils;
  }

  // ============ Private Helpers ============

  /**
   * Cluster theses by reviewer network connected components.
   *
   * Builds a graph where nodes are instructors (supervisors + reviewers)
   * and edges connect supervisor ↔ reviewer for each thesis. Finds connected
   * components using Union-Find — each component represents a group of
   * instructors linked through cross-review relationships.
   *
   * All theses whose supervisor belongs to a component are assigned to that
   * component's cluster. Oversized clusters are split while preserving
   * cross-supervisor diversity; tiny clusters are merged into compatible ones.
   */
  private clusterThesesByReviewerNetwork<
    T extends {
      id: string;
      instructorId: string;
      domains: { domainId: string }[];
      instructor: { instructorDomains: { domainId: string }[] };
      reviewer: { reviewerId: string } | null;
    },
  >(theses: T[], maxPerCluster: number): T[][] {
    // Step 1: Collect all instructor IDs that appear as supervisor or reviewer
    const allInstructorIds = new Set<string>();
    for (const thesis of theses) {
      allInstructorIds.add(thesis.instructorId);
      if (thesis.reviewer) {
        allInstructorIds.add(thesis.reviewer.reviewerId);
      }
    }

    const nodeIds = Array.from(allInstructorIds);
    const nodeIndex = new Map<string, number>();
    nodeIds.forEach((id, i) => nodeIndex.set(id, i));

    // Step 2: Union-Find on the instructor graph
    const parent = nodeIds.map((_, i) => i);
    const rank = nodeIds.map(() => 0);

    const find = (x: number): number => {
      if (parent[x] !== x) parent[x] = find(parent[x]);
      return parent[x];
    };

    const union = (a: number, b: number): void => {
      const ra = find(a);
      const rb = find(b);
      if (ra === rb) return;
      if (rank[ra] < rank[rb]) {
        parent[ra] = rb;
      } else if (rank[ra] > rank[rb]) {
        parent[rb] = ra;
      } else {
        parent[rb] = ra;
        rank[ra]++;
      }
    };

    // Connect supervisor ↔ reviewer for each thesis
    for (const thesis of theses) {
      if (!thesis.reviewer) continue;
      const supIdx = nodeIndex.get(thesis.instructorId)!;
      const revIdx = nodeIndex.get(thesis.reviewer.reviewerId)!;
      union(supIdx, revIdx);
    }

    // Step 3: Group theses by their supervisor's connected component
    const componentTheses = new Map<number, T[]>();
    for (const thesis of theses) {
      const root = find(nodeIndex.get(thesis.instructorId)!);
      if (!componentTheses.has(root)) componentTheses.set(root, []);
      componentTheses.get(root)!.push(thesis);
    }

    let clusters = Array.from(componentTheses.values());

    // Step 4: Split oversized clusters using round-robin distribution
    // to ensure each chunk has theses from multiple supervisors.
    const finalClusters: T[][] = [];
    for (const cluster of clusters) {
      if (cluster.length <= maxPerCluster) {
        finalClusters.push(cluster);
        continue;
      }

      // Re-group by supervisor within the oversized cluster
      const subGroups = new Map<string, T[]>();
      for (const t of cluster) {
        const sg = subGroups.get(t.instructorId) ?? [];
        sg.push(t);
        subGroups.set(t.instructorId, sg);
      }

      // Create target number of chunks
      const numChunks = Math.ceil(cluster.length / maxPerCluster);
      const chunks: T[][] = Array.from({ length: numChunks }, () => []);

      // Sort supervisor groups by size descending — distribute larger groups first
      // so they spread evenly across chunks
      const sortedGroups = Array.from(subGroups.values()).sort(
        (a, b) => b.length - a.length,
      );

      // Distribute each supervisor's theses across chunks round-robin,
      // always placing into the chunk with the fewest theses (greedy balance).
      for (const sg of sortedGroups) {
        for (const thesis of sg) {
          // Find the chunk with the fewest theses that isn't full
          let bestIdx = 0;
          let bestSize = Infinity;
          for (let i = 0; i < chunks.length; i++) {
            if (
              chunks[i].length < maxPerCluster &&
              chunks[i].length < bestSize
            ) {
              bestSize = chunks[i].length;
              bestIdx = i;
            }
          }
          chunks[bestIdx].push(thesis);
        }
      }

      finalClusters.push(...chunks);
    }

    // Step 5: Merge tiny clusters (1-2 theses) into compatible larger clusters
    const tinyClusters: T[][] = [];
    const normalClusters: T[][] = [];
    for (const c of finalClusters) {
      if (c.length <= 2 && finalClusters.length > 1) {
        tinyClusters.push(c);
      } else {
        normalClusters.push(c);
      }
    }

    for (const tiny of tinyClusters) {
      const tinyInstructorIds = new Set(tiny.map((t) => t.instructorId));
      const tinyReviewerIds = new Set(
        tiny.filter((t) => t.reviewer).map((t) => t.reviewer!.reviewerId),
      );

      let bestIdx = -1;
      let bestScore = -1;

      for (let i = 0; i < normalClusters.length; i++) {
        if (normalClusters[i].length + tiny.length > maxPerCluster) continue;

        let score = 0;
        for (const t of normalClusters[i]) {
          // Shared supervisor or cross-review link
          if (tinyInstructorIds.has(t.instructorId)) score += 3;
          if (t.reviewer && tinyReviewerIds.has(t.reviewer.reviewerId))
            score += 2;
          if (tinyInstructorIds.has(t.reviewer?.reviewerId ?? '')) score += 2;
          // Reverse: cluster's reviewer is tiny's supervisor
          if (
            t.reviewer &&
            tinyInstructorIds.has(t.reviewer.reviewerId)
          )
            score += 2;
        }

        // Fall back to domain overlap if no supervisor/reviewer link
        if (score === 0) {
          const tinyDomains = new Set<string>();
          for (const t of tiny) {
            const ds =
              t.domains.length > 0
                ? t.domains
                : t.instructor.instructorDomains;
            for (const d of ds) tinyDomains.add(d.domainId);
          }
          for (const t of normalClusters[i]) {
            const ds =
              t.domains.length > 0
                ? t.domains
                : t.instructor.instructorDomains;
            for (const d of ds) {
              if (tinyDomains.has(d.domainId)) score += 0.5;
            }
          }
        }

        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }

      if (bestIdx >= 0) {
        normalClusters[bestIdx].push(...tiny);
      } else {
        normalClusters.push(tiny);
      }
    }

    return normalClusters;
  }

  /**
   * Score an instructor for council suggestion.
   * Separating scoring logic makes it easy to upgrade the algorithm later.
   */
  private scoreInstructor(
    instructorDomainIds: string[],
    thesisDomainIds: Set<string>,
    currentCouncilCount: number,
  ) {
    // Domain coverage: how many of the period's thesis domains this instructor covers
    const domainCoverageCount = instructorDomainIds.filter((id) =>
      thesisDomainIds.has(id),
    ).length;

    // Composite score: domain coverage (primary), lower workload (secondary)
    // workload penalty: each existing council membership reduces score by 0.5
    const compositeScore = domainCoverageCount - currentCouncilCount * 0.5;

    return { domainCoverageCount, currentCouncilCount, compositeScore };
  }
}
