import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { SubmitGradeDto } from './dto/submit-grade.dto';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';
import type {
  Phase1GradeSubmittedEvent,
  DefenseEligibilityEvent,
  Phase2GradeSubmittedEvent,
  FinalGradeCalculatedEvent,
} from '../notifications/notification-events';
import { GradeType, ThesisStatus } from '@prisma/client';

@Injectable()
export class ThesisGradesService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  /**
   * Supervisor submits HD grade.
   */
  async submitSupervisorGrade(dto: SubmitGradeDto, graderId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: dto.thesisId },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.instructorId !== graderId) {
      throw new ForbiddenException(
        'Only the thesis supervisor can submit the HD grade',
      );
    }

    if (thesis.status !== ThesisStatus.PHASE1_GRADING) {
      throw new BadRequestException(
        `Cannot grade thesis with status "${thesis.status}". Thesis must be in PHASE1_GRADING.`,
      );
    }

    const grade = await this.prisma.thesisGrade.upsert({
      where: {
        thesisId_gradeType_graderId: {
          thesisId: dto.thesisId,
          gradeType: GradeType.SUPERVISOR,
          graderId,
        },
      },
      create: {
        thesisId: dto.thesisId,
        graderId,
        gradeType: GradeType.SUPERVISOR,
        score: dto.score,
        comment: dto.comment,
      },
      update: {
        score: dto.score,
        comment: dto.comment,
        gradedAt: new Date(),
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.PHASE1_GRADE_SUBMITTED, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      graderId,
      gradeType: 'SUPERVISOR',
      score: dto.score,
    } as Phase1GradeSubmittedEvent);

    // Check if both Phase 1 grades are in
    await this.checkPhase1Completion(dto.thesisId);

    return grade;
  }

  /**
   * Reviewer submits PB grade.
   */
  async submitReviewerGrade(dto: SubmitGradeDto, graderId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: dto.thesisId },
      include: { reviewer: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (!thesis.reviewer || thesis.reviewer.reviewerId !== graderId) {
      throw new ForbiddenException(
        'Only the assigned reviewer can submit the PB grade',
      );
    }

    if (thesis.status !== ThesisStatus.PHASE1_GRADING) {
      throw new BadRequestException(
        `Cannot grade thesis with status "${thesis.status}". Thesis must be in PHASE1_GRADING.`,
      );
    }

    const grade = await this.prisma.thesisGrade.upsert({
      where: {
        thesisId_gradeType_graderId: {
          thesisId: dto.thesisId,
          gradeType: GradeType.REVIEWER,
          graderId,
        },
      },
      create: {
        thesisId: dto.thesisId,
        graderId,
        gradeType: GradeType.REVIEWER,
        score: dto.score,
        comment: dto.comment,
      },
      update: {
        score: dto.score,
        comment: dto.comment,
        gradedAt: new Date(),
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.PHASE1_GRADE_SUBMITTED, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      graderId,
      gradeType: 'REVIEWER',
      score: dto.score,
    } as Phase1GradeSubmittedEvent);

    await this.checkPhase1Completion(dto.thesisId);

    return grade;
  }

  /**
   * Council member submits UV grade.
   */
  async submitCouncilGrade(dto: SubmitGradeDto, graderId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: dto.thesisId },
      include: { defenseCouncilThesis: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.status !== ThesisStatus.DEFENSE_SCHEDULED) {
      throw new BadRequestException(
        `Cannot submit council grade for thesis with status "${thesis.status}". Thesis must be DEFENSE_SCHEDULED.`,
      );
    }

    if (!thesis.defenseCouncilThesis) {
      throw new BadRequestException('Thesis is not assigned to a council');
    }

    // Verify grader is a member of the council this thesis belongs to
    const councilMember = await this.prisma.councilMember.findFirst({
      where: {
        councilId: thesis.defenseCouncilThesis.councilId,
        userId: graderId,
      },
    });

    if (!councilMember) {
      throw new ForbiddenException(
        'Only council members can submit UV grades for theses in their council',
      );
    }

    const grade = await this.prisma.thesisGrade.upsert({
      where: {
        thesisId_gradeType_graderId: {
          thesisId: dto.thesisId,
          gradeType: GradeType.COUNCIL,
          graderId,
        },
      },
      create: {
        thesisId: dto.thesisId,
        graderId,
        gradeType: GradeType.COUNCIL,
        score: dto.score,
        comment: dto.comment,
      },
      update: {
        score: dto.score,
        comment: dto.comment,
        gradedAt: new Date(),
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.PHASE2_GRADE_SUBMITTED, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      graderId,
      score: dto.score,
    } as Phase2GradeSubmittedEvent);

    await this.checkPhase2Completion(dto.thesisId);

    return grade;
  }

  /**
   * Check if both Phase 1 grades (HD + PB) are submitted.
   * If so, auto-calculate and transition status.
   */
  private async checkPhase1Completion(thesisId: string) {
    const grades = await this.prisma.thesisGrade.findMany({
      where: { thesisId, gradeType: { in: [GradeType.SUPERVISOR, GradeType.REVIEWER] } },
    });

    const supervisorGrade = grades.find((g) => g.gradeType === GradeType.SUPERVISOR);
    const reviewerGrade = grades.find((g) => g.gradeType === GradeType.REVIEWER);

    if (!supervisorGrade || !reviewerGrade) return; // Not all grades submitted yet

    const phase1Average = (supervisorGrade.score + reviewerGrade.score) / 2;
    const eligible = phase1Average >= 50;

    const thesis = await this.prisma.thesis.update({
      where: { id: thesisId },
      data: {
        status: eligible
          ? ThesisStatus.ELIGIBLE_FOR_DEFENSE
          : ThesisStatus.NOT_ELIGIBLE,
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.DEFENSE_ELIGIBILITY, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      student1Id: thesis.student1Id,
      student2Id: thesis.student2Id,
      instructorId: thesis.instructorId,
      eligible,
      phase1Average,
    } as DefenseEligibilityEvent);
  }

  /**
   * Check if all Phase 2 council grades are submitted.
   * If so, calculate final grade and transition status.
   */
  private async checkPhase2Completion(thesisId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      include: {
        defenseCouncilThesis: {
          include: {
            council: {
              include: { members: true },
            },
          },
        },
      },
    });

    if (!thesis?.defenseCouncilThesis) return;

    const councilMemberCount =
      thesis.defenseCouncilThesis.council.members.length;

    // Get all council grades for this thesis
    const councilGrades = await this.prisma.thesisGrade.findMany({
      where: { thesisId, gradeType: GradeType.COUNCIL },
    });

    if (councilGrades.length < councilMemberCount) return; // Not all council members graded

    // Get all grades (supervisor + reviewer + council)
    const allGrades = await this.prisma.thesisGrade.findMany({
      where: { thesisId },
    });

    const totalScore = allGrades.reduce((sum, g) => sum + g.score, 0);
    const finalGrade = totalScore / allGrades.length;
    const passed = finalGrade >= 50;

    const updated = await this.prisma.thesis.update({
      where: { id: thesisId },
      data: {
        status: passed ? ThesisStatus.COMPLETED : ThesisStatus.FAILED,
        finalGrade,
        completedAt: passed ? new Date() : undefined,
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.FINAL_GRADE_CALCULATED, {
      thesisId: updated.id,
      thesisTitle: updated.thesisTitle,
      student1Id: updated.student1Id,
      student2Id: updated.student2Id,
      instructorId: updated.instructorId,
      finalGrade,
      passed,
    } as FinalGradeCalculatedEvent);
  }

  /**
   * Get theses pending grading for the current instructor.
   * Groups by role: supervisor, reviewer, council member.
   */
  async getMyPendingGrades(instructorId: string, periodId?: string) {
    const periodFilter = periodId ? { periodId } : {};

    // 1. As Supervisor: PHASE1_GRADING theses where instructor is supervisor
    const supervisorTheses = await this.prisma.thesis.findMany({
      where: {
        instructorId,
        status: ThesisStatus.PHASE1_GRADING,
        ...periodFilter,
      },
      select: {
        id: true,
        thesisTitle: true,
        status: true,
        student1UserId: true,
        student1Name: true,
        student2UserId: true,
        student2Name: true,
        periodId: true,
        grades: {
          where: { gradeType: GradeType.SUPERVISOR, graderId: instructorId },
          select: { id: true, score: true, comment: true, gradedAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // 2. As Reviewer: PHASE1_GRADING theses where instructor is assigned reviewer
    const reviewerAssignments = await this.prisma.thesisReviewer.findMany({
      where: {
        reviewerId: instructorId,
        thesis: {
          status: ThesisStatus.PHASE1_GRADING,
          ...periodFilter,
        },
      },
      select: {
        thesis: {
          select: {
            id: true,
            thesisTitle: true,
            status: true,
            student1UserId: true,
            student1Name: true,
            student2UserId: true,
            student2Name: true,
            periodId: true,
            instructor: {
              select: { fullName: true, academicTitle: true },
            },
            grades: {
              where: { gradeType: GradeType.REVIEWER, graderId: instructorId },
              select: { id: true, score: true, comment: true, gradedAt: true },
            },
          },
        },
      },
    });

    // 3. As Council Member: DEFENSE_SCHEDULED theses in instructor's councils
    const councilMemberships = await this.prisma.councilMember.findMany({
      where: { userId: instructorId },
      select: {
        role: true,
        position: true,
        council: {
          select: {
            id: true,
            name: true,
            theses: {
              where: {
                thesis: {
                  status: ThesisStatus.DEFENSE_SCHEDULED,
                  ...periodFilter,
                },
              },
              select: {
                thesis: {
                  select: {
                    id: true,
                    thesisTitle: true,
                    status: true,
                    student1UserId: true,
                    student1Name: true,
                    student2UserId: true,
                    student2Name: true,
                    periodId: true,
                    instructor: {
                      select: { fullName: true, academicTitle: true },
                    },
                    grades: {
                      where: { gradeType: GradeType.COUNCIL, graderId: instructorId },
                      select: {
                        id: true,
                        score: true,
                        comment: true,
                        gradedAt: true,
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

    // Flatten council member results
    const councilTheses = councilMemberships.flatMap((membership) =>
      membership.council.theses.map((ct) => ({
        ...ct.thesis,
        councilId: membership.council.id,
        councilName: membership.council.name,
        councilRole: membership.role,
        councilPosition: membership.position,
        existingGrade: ct.thesis.grades[0] || null,
      })),
    );

    return {
      asSupervisor: supervisorTheses.map((t) => ({
        id: t.id,
        thesisTitle: t.thesisTitle,
        status: t.status,
        student1UserId: t.student1UserId,
        student1Name: t.student1Name,
        student2UserId: t.student2UserId,
        student2Name: t.student2Name,
        periodId: t.periodId,
        existingGrade: t.grades[0] || null,
      })),
      asReviewer: reviewerAssignments.map((ra) => ({
        id: ra.thesis.id,
        thesisTitle: ra.thesis.thesisTitle,
        status: ra.thesis.status,
        student1UserId: ra.thesis.student1UserId,
        student1Name: ra.thesis.student1Name,
        student2UserId: ra.thesis.student2UserId,
        student2Name: ra.thesis.student2Name,
        periodId: ra.thesis.periodId,
        supervisorName: ra.thesis.instructor?.fullName,
        existingGrade: ra.thesis.grades[0] || null,
      })),
      asCouncilMember: councilTheses,
    };
  }

  /**
   * Get all grades for a thesis.
   */
  async getGrades(thesisId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
      select: {
        id: true,
        thesisTitle: true,
        status: true,
        finalGrade: true,
        instructorId: true,
        student1Id: true,
        student2Id: true,
      },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    const grades = await this.prisma.thesisGrade.findMany({
      where: { thesisId },
      include: {
        grader: {
          select: {
            id: true,
            userId: true,
            fullName: true,
            academicTitle: true,
          },
        },
      },
      orderBy: [{ gradeType: 'asc' }, { gradedAt: 'asc' }],
    });

    const supervisorGrade = grades.find((g) => g.gradeType === GradeType.SUPERVISOR);
    const reviewerGrade = grades.find((g) => g.gradeType === GradeType.REVIEWER);
    const councilGrades = grades.filter((g) => g.gradeType === GradeType.COUNCIL);

    const phase1Average =
      supervisorGrade && reviewerGrade ? (supervisorGrade.score + reviewerGrade.score) / 2 : null;

    return {
      thesis,
      grades,
      summary: {
        supervisorScore: supervisorGrade?.score ?? null,
        reviewerScore: reviewerGrade?.score ?? null,
        councilGrades: councilGrades.map((g) => ({
          graderId: g.graderId,
          graderName: g.grader.fullName,
          score: g.score,
        })),
        phase1Average,
        finalGrade: thesis.finalGrade,
        totalGrades: grades.length,
      },
    };
  }

  /**
   * Get grade summary for all theses in a period (admin view).
   */
  async getPeriodGradeSummary(periodId: string) {
    const theses = await this.prisma.thesis.findMany({
      where: { periodId },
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
          select: { fullName: true, academicTitle: true },
        },
        reviewer: {
          include: {
            reviewer: {
              select: { fullName: true, academicTitle: true },
            },
          },
        },
        grades: {
          include: {
            grader: {
              select: { id: true, fullName: true, academicTitle: true },
            },
          },
          orderBy: [{ gradeType: 'asc' }, { gradedAt: 'asc' }],
        },
        defenseCouncilThesis: {
          include: {
            council: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: { student1UserId: 'asc' },
    });

    return theses.map((thesis) => {
      const supervisorGrade = thesis.grades.find((g) => g.gradeType === GradeType.SUPERVISOR);
      const reviewerGrade = thesis.grades.find((g) => g.gradeType === GradeType.REVIEWER);
      const councilGrades = thesis.grades.filter(
        (g) => g.gradeType === GradeType.COUNCIL,
      );

      return {
        thesisId: thesis.id,
        student1UserId: thesis.student1UserId,
        student1Name: thesis.student1Name,
        student2UserId: thesis.student2UserId,
        student2Name: thesis.student2Name,
        thesisTitle: thesis.thesisTitle,
        supervisor: thesis.instructor,
        reviewer: thesis.reviewer?.reviewer,
        council: thesis.defenseCouncilThesis?.council,
        status: thesis.status,
        supervisorScore: supervisorGrade?.score ?? null,
        reviewerScore: reviewerGrade?.score ?? null,
        councilGrades: councilGrades.map((g) => ({
          graderName: g.grader.fullName,
          score: g.score,
        })),
        finalGrade: thesis.finalGrade,
      };
    });
  }
}
