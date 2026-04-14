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
   * Generate draft councils using supervisor/reviewer-based clustering.
   * Groups theses by shared supervisors and reviewers (Phase 1 grading network),
   * then selects council members prioritizing those already involved with the theses.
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

    // Step 1: Fetch eligible theses with thesis domains, supervisor domains, and reviewer info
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

    // Step 2: Cluster theses by supervisor, then merge by reviewer links
    const clusters = this.clusterThesesBySupervisorAndReviewer(
      eligibleTheses,
      maxPerCouncil,
    );

    // Step 3: Assign members to each cluster using Phase 1 grading network
    const globalWorkload = new Map<string, number>();
    for (const inst of instructors) {
      if (inst.councilMemberships.length > 0) {
        globalWorkload.set(inst.id, inst.councilMemberships.length);
      }
    }

    const draftCouncils = clusters.map((cluster, index) => {
      const clusterDomainIds = new Set<string>();
      const supervisorThesisCount = new Map<string, number>();
      const reviewerThesisCount = new Map<string, number>();

      for (const thesis of cluster) {
        // Track supervisor involvement
        supervisorThesisCount.set(
          thesis.instructorId,
          (supervisorThesisCount.get(thesis.instructorId) ?? 0) + 1,
        );
        // Track reviewer involvement
        if (thesis.reviewer) {
          reviewerThesisCount.set(
            thesis.reviewer.reviewerId,
            (reviewerThesisCount.get(thesis.reviewer.reviewerId) ?? 0) + 1,
          );
        }
        // Collect domains (thesis domains first, fallback to supervisor)
        const domainSource = thesis.domains.length > 0
          ? thesis.domains
          : thesis.instructor.instructorDomains;
        for (const d of domainSource) {
          clusterDomainIds.add(d.domainId);
        }
      }

      // Score instructors: supervisors > reviewers > domain match
      const scored = instructors.map((inst) => {
        const supCount = supervisorThesisCount.get(inst.id) ?? 0;
        const revCount = reviewerThesisCount.get(inst.id) ?? 0;
        const domainCoverage = inst.instructorDomains.filter((d) =>
          clusterDomainIds.has(d.domain.id),
        ).length;
        const workload = globalWorkload.get(inst.id) ?? 0;

        const score =
          supCount * 3 + revCount * 2 + domainCoverage - workload * 0.5;

        return {
          instructor: inst,
          supervisorCount: supCount,
          reviewerCount: revCount,
          domainCoverage,
          score,
          workload,
        };
      });

      scored.sort((a, b) => b.score - a.score || a.workload - b.workload);

      const selected = scored.slice(0, councilSize);
      for (const s of selected) {
        globalWorkload.set(
          s.instructor.id,
          (globalWorkload.get(s.instructor.id) ?? 0) + 1,
        );
      }

      return {
        name: `Council ${index + 1}`,
        members: selected.map((s, i) => ({
          userId: s.instructor.id,
          fullName: s.instructor.fullName,
          email: s.instructor.email,
          academicTitle: s.instructor.academicTitle,
          domains: s.instructor.instructorDomains.map((d) => d.domain),
          role: 'MEMBER' as CouncilRole,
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
          supervisorsIncluded: selected.filter((s) => s.supervisorCount > 0)
            .length,
          reviewersIncluded: selected.filter((s) => s.reviewerCount > 0).length,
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
   * Cluster theses by supervisor groups, then merge groups that share
   * reviewer links (a reviewer of one group is a supervisor/reviewer of another).
   * Uses Union-Find for efficient merging.
   */
  private clusterThesesBySupervisorAndReviewer<
    T extends {
      id: string;
      instructorId: string;
      domains: { domainId: string }[];
      instructor: { instructorDomains: { domainId: string }[] };
      reviewer: { reviewerId: string } | null;
    },
  >(theses: T[], maxPerCluster: number): T[][] {
    // Step 1: Group theses by supervisor
    const supervisorGroups = new Map<string, T[]>();
    for (const thesis of theses) {
      const group = supervisorGroups.get(thesis.instructorId) ?? [];
      group.push(thesis);
      supervisorGroups.set(thesis.instructorId, group);
    }

    const groupKeys = Array.from(supervisorGroups.keys());
    const groupIndex = new Map<string, number>();
    groupKeys.forEach((key, i) => groupIndex.set(key, i));

    // Step 2: Union-Find to merge groups connected by reviewer links
    const parent = groupKeys.map((_, i) => i);
    const rank = groupKeys.map(() => 0);
    const groupSize = groupKeys.map(
      (key) => supervisorGroups.get(key)!.length,
    );

    const find = (x: number): number => {
      if (parent[x] !== x) parent[x] = find(parent[x]);
      return parent[x];
    };

    const union = (a: number, b: number): boolean => {
      const ra = find(a);
      const rb = find(b);
      if (ra === rb) return false;
      // Don't merge if combined size exceeds max
      if (groupSize[ra] + groupSize[rb] > maxPerCluster) return false;
      if (rank[ra] < rank[rb]) {
        parent[ra] = rb;
        groupSize[rb] += groupSize[ra];
      } else if (rank[ra] > rank[rb]) {
        parent[rb] = ra;
        groupSize[ra] += groupSize[rb];
      } else {
        parent[rb] = ra;
        groupSize[ra] += groupSize[rb];
        rank[ra]++;
      }
      return true;
    };

    // Build connections: if a thesis's reviewer is the supervisor of another group,
    // or if the same reviewer appears across different supervisor groups
    const reviewerToGroups = new Map<string, Set<number>>();
    for (const thesis of theses) {
      if (!thesis.reviewer) continue;
      const reviewerId = thesis.reviewer.reviewerId;
      const thisGroupIdx = groupIndex.get(thesis.instructorId)!;

      // Reviewer is also a supervisor of another group → connect
      if (groupIndex.has(reviewerId)) {
        const otherGroupIdx = groupIndex.get(reviewerId)!;
        if (otherGroupIdx !== thisGroupIdx) {
          union(thisGroupIdx, otherGroupIdx);
        }
      }

      // Track reviewer across groups for cross-group reviewer links
      if (!reviewerToGroups.has(reviewerId)) {
        reviewerToGroups.set(reviewerId, new Set());
      }
      reviewerToGroups.get(reviewerId)!.add(thisGroupIdx);
    }

    // Merge groups that share the same reviewer
    for (const groupIdxSet of reviewerToGroups.values()) {
      const indices = Array.from(groupIdxSet);
      for (let i = 1; i < indices.length; i++) {
        union(indices[0], indices[i]);
      }
    }

    // Step 3: Collect merged clusters
    const clusterMap = new Map<number, T[]>();
    for (let i = 0; i < groupKeys.length; i++) {
      const root = find(i);
      if (!clusterMap.has(root)) clusterMap.set(root, []);
      clusterMap.get(root)!.push(...supervisorGroups.get(groupKeys[i])!);
    }

    let clusters = Array.from(clusterMap.values());

    // Step 4: Split oversized clusters by supervisor subgroups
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
      // Greedily pack supervisor subgroups into chunks
      const sortedSubGroups = Array.from(subGroups.values()).sort(
        (a, b) => b.length - a.length,
      );
      const chunks: T[][] = [];
      for (const sg of sortedSubGroups) {
        // Try to fit into an existing chunk
        let placed = false;
        for (const chunk of chunks) {
          if (chunk.length + sg.length <= maxPerCluster) {
            chunk.push(...sg);
            placed = true;
            break;
          }
        }
        if (!placed) {
          // If subgroup itself is oversized, split it
          if (sg.length > maxPerCluster) {
            for (let i = 0; i < sg.length; i += maxPerCluster) {
              chunks.push(sg.slice(i, i + maxPerCluster));
            }
          } else {
            chunks.push([...sg]);
          }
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
      // Prefer merging into a cluster that shares a supervisor or reviewer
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
          if (tinyInstructorIds.has(t.instructorId)) score += 3;
          if (t.reviewer && tinyReviewerIds.has(t.reviewer.reviewerId))
            score += 2;
          if (tinyInstructorIds.has(t.reviewer?.reviewerId ?? '')) score += 2;
        }

        // Fall back to domain overlap if no supervisor/reviewer link
        if (score === 0) {
          const tinyDomains = new Set<string>();
          for (const t of tiny) {
            const ds = t.domains.length > 0 ? t.domains : t.instructor.instructorDomains;
            for (const d of ds) {
              tinyDomains.add(d.domainId);
            }
          }
          for (const t of normalClusters[i]) {
            const ds = t.domains.length > 0 ? t.domains : t.instructor.instructorDomains;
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
