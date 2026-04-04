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

    // Check no UV grades exist
    const uvGrades = await this.prisma.thesisGrade.findFirst({
      where: { thesisId, gradeType: 'UV' },
    });

    if (uvGrades) {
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

    // Check no UV grades exist for any thesis in this council
    if (council.theses.length > 0) {
      const thesisIds = council.theses.map((t) => t.thesisId);
      const uvGrades = await this.prisma.thesisGrade.findFirst({
        where: { thesisId: { in: thesisIds }, gradeType: 'UV' },
      });

      if (uvGrades) {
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
