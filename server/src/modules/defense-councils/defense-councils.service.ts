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
        student1Id: thesis.student1Id,
        student2Id: thesis.student2Id,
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
                student1UserId: true,
                student1Name: true,
                student2UserId: true,
                student2Name: true,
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
    // 1. Get all eligible theses and their supervisors' domains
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
        instructor: {
          select: {
            instructorDomains: { select: { domainId: true } },
          },
        },
      },
    });

    // Collect all domain IDs across eligible theses (via supervisors)
    const thesisDomainIds = new Set<string>();
    for (const thesis of eligibleTheses) {
      for (const d of thesis.instructor.instructorDomains) {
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

    // Domain distribution from eligible theses' supervisors
    const eligibleTheses = await this.prisma.thesis.findMany({
      where: { periodId, status: ThesisStatus.ELIGIBLE_FOR_DEFENSE },
      select: {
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
      for (const d of thesis.instructor.instructorDomains) {
        const existing = domainCounts.get(d.domain.id);
        if (existing) {
          existing.count++;
        } else {
          domainCounts.set(d.domain.id, {
            domainName: d.domain.name,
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
   * Generate draft councils using domain-based clustering and instructor scoring.
   * Returns draft data without persisting anything.
   */
  async generateDraftCouncils(dto: GenerateCouncilsDto) {
    const maxPerCouncil = dto.maxThesesPerCouncil ?? 10;
    const councilSize = dto.councilSize ?? 3;

    // Pre-validation: check blocking conditions
    const overview = await this.getGenerationOverview(dto.periodId);
    if (!overview.canGenerate) {
      throw new BadRequestException(
        `Cannot generate councils: ${overview.blockingReasons.join(' ')}`,
      );
    }

    // Step 1: Fetch eligible theses with supervisor domains
    const eligibleTheses = await this.prisma.thesis.findMany({
      where: {
        periodId: dto.periodId,
        status: ThesisStatus.ELIGIBLE_FOR_DEFENSE,
      },
      select: {
        id: true,
        thesisTitle: true,
        instructorId: true,
        student1Name: true,
        student2Name: true,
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
            reviewer: { select: { fullName: true } },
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

    // Step 2: Cluster theses by domain similarity
    const clusters = this.clusterThesesByDomain(eligibleTheses, maxPerCouncil);

    // Step 3: Assign members to each cluster
    const globalWorkload = new Map<string, number>();
    for (const inst of instructors) {
      if (inst.councilMemberships.length > 0) {
        globalWorkload.set(inst.id, inst.councilMemberships.length);
      }
    }

    const draftCouncils = clusters.map((cluster, index) => {
      const clusterDomainIds = new Set<string>();
      const supervisorIds = new Set<string>();
      for (const thesis of cluster) {
        supervisorIds.add(thesis.instructorId);
        for (const d of thesis.instructor.instructorDomains) {
          clusterDomainIds.add(d.domainId);
        }
      }

      // Score and select members
      const scored = instructors.map((inst) => {
        const domainCoverage = inst.instructorDomains.filter((d) =>
          clusterDomainIds.has(d.domain.id),
        ).length;
        const supervisorBonus = supervisorIds.has(inst.id) ? 2 : 0;
        const workload = globalWorkload.get(inst.id) ?? 0;
        const score = domainCoverage + supervisorBonus - workload * 0.5;

        return { instructor: inst, domainCoverage, supervisorBonus, score, workload };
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
          isSupervisor: supervisorIds.has(s.instructor.id),
          score: s.score,
        })),
        theses: cluster.map((t) => ({
          id: t.id,
          thesisTitle: t.thesisTitle,
          student1Name: t.student1Name,
          student2Name: t.student2Name,
          supervisorName: t.instructor.fullName,
          supervisorId: t.instructorId,
        })),
        stats: {
          thesisCount: cluster.length,
          supervisorsIncluded: selected.filter((s) =>
            supervisorIds.has(s.instructor.id),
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
            student1Id: true,
            student2Id: true,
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
              student1Id: thesis.student1Id,
              student2Id: thesis.student2Id,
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
   * Cluster theses by supervisor domain similarity using greedy approach.
   */
  private clusterThesesByDomain<
    T extends {
      instructor: { instructorDomains: { domainId: string }[] };
    },
  >(theses: T[], maxPerCluster: number): T[][] {
    const getDomains = (t: T) =>
      new Set(t.instructor.instructorDomains.map((d) => d.domainId));

    // Sort by domain count descending for deterministic seeding
    const remaining = [...theses].sort(
      (a, b) =>
        b.instructor.instructorDomains.length -
        a.instructor.instructorDomains.length,
    );

    const clusters: T[][] = [];

    while (remaining.length > 0) {
      const seed = remaining.shift()!;
      const cluster: T[] = [seed];
      const seedDomains = getDomains(seed);

      // Find theses with overlapping domains, sorted by overlap desc
      const candidates = remaining.map((t, idx) => {
        const tDomains = getDomains(t);
        let overlap = 0;
        for (const d of tDomains) {
          if (seedDomains.has(d)) overlap++;
        }
        return { idx, overlap };
      });

      candidates.sort((a, b) => b.overlap - a.overlap);

      const toRemove: number[] = [];
      for (const c of candidates) {
        if (cluster.length >= maxPerCluster) break;
        if (c.overlap > 0) {
          cluster.push(remaining[c.idx]);
          toRemove.push(c.idx);
        }
      }

      // Remove added theses from remaining (reverse order to preserve indices)
      toRemove.sort((a, b) => b - a);
      for (const idx of toRemove) {
        remaining.splice(idx, 1);
      }

      // Fill remaining slots with any thesis
      while (cluster.length < maxPerCluster && remaining.length > 0) {
        cluster.push(remaining.shift()!);
      }

      clusters.push(cluster);
    }

    // Merge tiny clusters (size 1-2) into the most compatible larger cluster
    const tinyClusters: T[][] = [];
    const normalClusters: T[][] = [];
    for (const c of clusters) {
      if (c.length <= 2 && clusters.length > 1) {
        tinyClusters.push(c);
      } else {
        normalClusters.push(c);
      }
    }

    for (const tiny of tinyClusters) {
      const tinyDomains = new Set<string>();
      for (const t of tiny) {
        for (const d of t.instructor.instructorDomains) {
          tinyDomains.add(d.domainId);
        }
      }

      // Find best target cluster with room and domain overlap
      let bestIdx = -1;
      let bestOverlap = -1;
      for (let i = 0; i < normalClusters.length; i++) {
        if (normalClusters[i].length + tiny.length > maxPerCluster) continue;
        const clusterDomains = new Set<string>();
        for (const t of normalClusters[i]) {
          for (const d of t.instructor.instructorDomains) {
            clusterDomains.add(d.domainId);
          }
        }
        let overlap = 0;
        for (const d of tinyDomains) {
          if (clusterDomains.has(d)) overlap++;
        }
        if (overlap > bestOverlap) {
          bestOverlap = overlap;
          bestIdx = i;
        }
      }

      if (bestIdx >= 0) {
        normalClusters[bestIdx].push(...tiny);
      } else {
        // No room anywhere, keep as standalone cluster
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
