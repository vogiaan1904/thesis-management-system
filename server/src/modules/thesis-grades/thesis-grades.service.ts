import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { SubmitCriteriaGradeDto } from './dto/submit-criteria-grade.dto';
import { GRADING_CRITERIA } from './grading-criteria.constants';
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
   * Validate criteria scores against their max values and compute total.
   */
  private validateAndComputeTotal(
    criteria: { criterionIndex: number; score: number }[],
  ): number {
    for (const c of criteria) {
      const def = GRADING_CRITERIA.find((d) => d.index === c.criterionIndex);
      if (!def) {
        throw new BadRequestException(
          `Invalid criterion index: ${c.criterionIndex}`,
        );
      }
      if (c.score > def.maxScore) {
        throw new BadRequestException(
          `Criterion ${c.criterionIndex} score (${c.score}) exceeds maximum (${def.maxScore})`,
        );
      }
    }
    return criteria.reduce((sum, c) => sum + c.score, 0);
  }

  /**
   * Upsert a grade with criteria in a transaction.
   */
  private async upsertGradeWithCriteria(
    thesisId: string,
    graderId: string,
    gradeType: GradeType,
    totalScore: number,
    criteria: { criterionIndex: number; score: number }[],
    comment?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const thesisGrade = await tx.thesisGrade.upsert({
        where: {
          thesisId_gradeType_graderId: {
            thesisId,
            gradeType,
            graderId,
          },
        },
        create: {
          thesisId,
          graderId,
          gradeType,
          score: totalScore,
          comment,
        },
        update: {
          score: totalScore,
          comment,
          gradedAt: new Date(),
        },
      });

      for (const c of criteria) {
        const def = GRADING_CRITERIA.find(
          (d) => d.index === c.criterionIndex,
        )!;
        await tx.gradeCriteria.upsert({
          where: {
            thesisGradeId_criterionIndex: {
              thesisGradeId: thesisGrade.id,
              criterionIndex: c.criterionIndex,
            },
          },
          create: {
            thesisGradeId: thesisGrade.id,
            criterionIndex: c.criterionIndex,
            maxScore: def.maxScore,
            score: c.score,
          },
          update: {
            score: c.score,
          },
        });
      }

      return thesisGrade;
    });
  }

  /**
   * Supervisor submits criteria-based grade.
   */
  async submitSupervisorGrade(dto: SubmitCriteriaGradeDto, graderId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: dto.thesisId },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (thesis.instructorId !== graderId) {
      throw new ForbiddenException(
        'Only the thesis supervisor can submit the supervisor grade',
      );
    }

    const allowedForPhase1: ThesisStatus[] = [
      ThesisStatus.PHASE1_GRADING,
      ThesisStatus.ELIGIBLE_FOR_DEFENSE,
      ThesisStatus.NOT_ELIGIBLE,
    ];
    if (!allowedForPhase1.includes(thesis.status)) {
      throw new BadRequestException(
        `Cannot grade thesis with status "${thesis.status}". Thesis must be in PHASE1_GRADING, ELIGIBLE_FOR_DEFENSE, or NOT_ELIGIBLE.`,
      );
    }

    const totalScore = this.validateAndComputeTotal(dto.criteria);

    const grade = await this.upsertGradeWithCriteria(
      dto.thesisId,
      graderId,
      GradeType.SUPERVISOR,
      totalScore,
      dto.criteria,
      dto.comment,
    );

    this.eventEmitter.emit(NOTIFICATION_EVENTS.PHASE1_GRADE_SUBMITTED, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      graderId,
      gradeType: 'SUPERVISOR',
      score: totalScore,
    } as Phase1GradeSubmittedEvent);

    await this.checkPhase1Completion(dto.thesisId);

    return grade;
  }

  /**
   * Reviewer submits criteria-based grade.
   */
  async submitReviewerGrade(dto: SubmitCriteriaGradeDto, graderId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: dto.thesisId },
      include: { reviewer: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    if (!thesis.reviewer || thesis.reviewer.reviewerId !== graderId) {
      throw new ForbiddenException(
        'Only the assigned reviewer can submit the reviewer grade',
      );
    }

    const allowedForPhase1: ThesisStatus[] = [
      ThesisStatus.PHASE1_GRADING,
      ThesisStatus.ELIGIBLE_FOR_DEFENSE,
      ThesisStatus.NOT_ELIGIBLE,
    ];
    if (!allowedForPhase1.includes(thesis.status)) {
      throw new BadRequestException(
        `Cannot grade thesis with status "${thesis.status}". Thesis must be in PHASE1_GRADING, ELIGIBLE_FOR_DEFENSE, or NOT_ELIGIBLE.`,
      );
    }

    const totalScore = this.validateAndComputeTotal(dto.criteria);

    const grade = await this.upsertGradeWithCriteria(
      dto.thesisId,
      graderId,
      GradeType.REVIEWER,
      totalScore,
      dto.criteria,
      dto.comment,
    );

    this.eventEmitter.emit(NOTIFICATION_EVENTS.PHASE1_GRADE_SUBMITTED, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      graderId,
      gradeType: 'REVIEWER',
      score: totalScore,
    } as Phase1GradeSubmittedEvent);

    await this.checkPhase1Completion(dto.thesisId);

    return grade;
  }

  /**
   * Council member submits criteria-based grade.
   */
  async submitCouncilGrade(dto: SubmitCriteriaGradeDto, graderId: string) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: dto.thesisId },
      include: { defenseCouncilThesis: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    const allowedForPhase2: ThesisStatus[] = [
      ThesisStatus.DEFENSE_SCHEDULED,
      ThesisStatus.COMPLETED,
      ThesisStatus.FAILED,
    ];
    if (!allowedForPhase2.includes(thesis.status)) {
      throw new BadRequestException(
        `Cannot submit council grade for thesis with status "${thesis.status}". Thesis must be DEFENSE_SCHEDULED, COMPLETED, or FAILED.`,
      );
    }

    if (!thesis.defenseCouncilThesis) {
      throw new BadRequestException('Thesis is not assigned to a council');
    }

    const councilMember = await this.prisma.councilMember.findFirst({
      where: {
        councilId: thesis.defenseCouncilThesis.councilId,
        userId: graderId,
      },
    });

    if (!councilMember) {
      throw new ForbiddenException(
        'Only council members can submit grades for theses in their council',
      );
    }

    const totalScore = this.validateAndComputeTotal(dto.criteria);

    const grade = await this.upsertGradeWithCriteria(
      dto.thesisId,
      graderId,
      GradeType.COUNCIL,
      totalScore,
      dto.criteria,
      dto.comment,
    );

    this.eventEmitter.emit(NOTIFICATION_EVENTS.PHASE2_GRADE_SUBMITTED, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      graderId,
      score: totalScore,
    } as Phase2GradeSubmittedEvent);

    await this.checkPhase2Completion(dto.thesisId);

    return grade;
  }

  /**
   * Check if both Phase 1 grades (supervisor + reviewer) are submitted.
   * If so, auto-calculate and transition status.
   */
  private async checkPhase1Completion(thesisId: string) {
    const grades = await this.prisma.thesisGrade.findMany({
      where: {
        thesisId,
        gradeType: { in: [GradeType.SUPERVISOR, GradeType.REVIEWER] },
      },
    });

    const supervisorGrade = grades.find(
      (g) => g.gradeType === GradeType.SUPERVISOR,
    );
    const reviewerGrade = grades.find(
      (g) => g.gradeType === GradeType.REVIEWER,
    );

    if (!supervisorGrade || !reviewerGrade) return;

    const phase1Average = (supervisorGrade.score + reviewerGrade.score) / 2;
    const eligible = phase1Average >= 50;
    const newStatus = eligible
      ? ThesisStatus.ELIGIBLE_FOR_DEFENSE
      : ThesisStatus.NOT_ELIGIBLE;

    const currentThesis = await this.prisma.thesis.findUnique({
      where: { id: thesisId },
    });
    if (!currentThesis) return;

    const phase1States: ThesisStatus[] = [
      ThesisStatus.PHASE1_GRADING,
      ThesisStatus.ELIGIBLE_FOR_DEFENSE,
      ThesisStatus.NOT_ELIGIBLE,
    ];
    if (!phase1States.includes(currentThesis.status)) return;

    const thesis = await this.prisma.thesis.update({
      where: { id: thesisId },
      data: { status: newStatus },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.DEFENSE_ELIGIBILITY, {
      thesisId: thesis.id,
      thesisTitle: thesis.thesisTitle,
      studentId: thesis.studentId,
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

    const phase2States: ThesisStatus[] = [
      ThesisStatus.DEFENSE_SCHEDULED,
      ThesisStatus.COMPLETED,
      ThesisStatus.FAILED,
    ];
    if (!phase2States.includes(thesis.status)) return;

    const councilMemberCount =
      thesis.defenseCouncilThesis.council.members.length;

    const councilGrades = await this.prisma.thesisGrade.findMany({
      where: { thesisId, gradeType: GradeType.COUNCIL },
    });

    if (councilGrades.length < councilMemberCount) return;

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
        completedAt: passed ? new Date() : null,
      },
    });

    this.eventEmitter.emit(NOTIFICATION_EVENTS.FINAL_GRADE_CALCULATED, {
      thesisId: updated.id,
      thesisTitle: updated.thesisTitle,
      studentId: updated.studentId,
      instructorId: updated.instructorId,
      finalGrade,
      passed,
    } as FinalGradeCalculatedEvent);
  }

  /**
   * Determine if a supervisor/reviewer grade is still editable based on thesis status.
   * Phase 1 grades are locked once a thesis reaches DEFENSE_SCHEDULED or beyond.
   */
  private isSupervisorReviewerEditable(status: ThesisStatus): boolean {
    const editableStatuses: ThesisStatus[] = [
      ThesisStatus.PHASE1_GRADING,
      ThesisStatus.ELIGIBLE_FOR_DEFENSE,
      ThesisStatus.NOT_ELIGIBLE,
    ];
    return editableStatuses.includes(status);
  }

  /**
   * Get all grading theses for the current instructor (as supervisor, reviewer, or council member).
   * Returns all theses involved in grading, including already-graded ones.
   * Each thesis includes an `isEditable` flag indicating whether the grade can still be modified.
   */
  async getMyGrades(instructorId: string, periodId?: string) {
    const periodFilter = periodId ? { periodId } : {};

    // Phase 1 statuses: supervisor and reviewer can see theses in these states
    const phase1Statuses: ThesisStatus[] = [
      ThesisStatus.PHASE1_GRADING,
      ThesisStatus.ELIGIBLE_FOR_DEFENSE,
      ThesisStatus.NOT_ELIGIBLE,
      ThesisStatus.DEFENSE_SCHEDULED,
      ThesisStatus.COMPLETED,
      ThesisStatus.FAILED,
    ];

    // Phase 2 statuses: council members can see theses in these states
    const phase2Statuses: ThesisStatus[] = [
      ThesisStatus.DEFENSE_SCHEDULED,
      ThesisStatus.COMPLETED,
      ThesisStatus.FAILED,
    ];

    // 1. As Supervisor: all phase1+ theses where instructor is supervisor
    const supervisorTheses = await this.prisma.thesis.findMany({
      where: {
        instructorId,
        status: { in: phase1Statuses },
        ...periodFilter,
      },
      select: {
        id: true,
        thesisTitle: true,
        status: true,
        studentUserId: true,
        studentName: true,
        periodId: true,
        grades: {
          where: { gradeType: GradeType.SUPERVISOR, graderId: instructorId },
          select: {
            id: true,
            score: true,
            comment: true,
            gradedAt: true,
            criteria: {
              select: { criterionIndex: true, maxScore: true, score: true },
              orderBy: { criterionIndex: 'asc' },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // 2. As Reviewer: all phase1+ theses where instructor is assigned reviewer
    const reviewerAssignments = await this.prisma.thesisReviewer.findMany({
      where: {
        reviewerId: instructorId,
        thesis: {
          status: { in: phase1Statuses },
          ...periodFilter,
        },
      },
      select: {
        thesis: {
          select: {
            id: true,
            thesisTitle: true,
            status: true,
            studentUserId: true,
            studentName: true,
            periodId: true,
            instructor: {
              select: { fullName: true, academicTitle: true },
            },
            grades: {
              where: { gradeType: GradeType.REVIEWER, graderId: instructorId },
              select: {
                id: true,
                score: true,
                comment: true,
                gradedAt: true,
                criteria: {
                  select: { criterionIndex: true, maxScore: true, score: true },
                  orderBy: { criterionIndex: 'asc' },
                },
              },
            },
          },
        },
      },
    });

    // 3. As Council Member: all phase2 theses in instructor's councils
    const councilMemberships = await this.prisma.councilMember.findMany({
      where: { userId: instructorId },
      select: {
        role: true,
        council: {
          select: {
            id: true,
            name: true,
            theses: {
              where: {
                thesis: {
                  status: { in: phase2Statuses },
                  ...periodFilter,
                },
              },
              select: {
                thesis: {
                  select: {
                    id: true,
                    thesisTitle: true,
                    status: true,
                    studentUserId: true,
                    studentName: true,
                    periodId: true,
                    instructor: {
                      select: { fullName: true, academicTitle: true },
                    },
                    grades: {
                      where: {
                        gradeType: GradeType.COUNCIL,
                        graderId: instructorId,
                      },
                      select: {
                        id: true,
                        score: true,
                        comment: true,
                        gradedAt: true,
                        criteria: {
                          select: {
                            criterionIndex: true,
                            maxScore: true,
                            score: true,
                          },
                          orderBy: { criterionIndex: 'asc' },
                        },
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

    const councilTheses = councilMemberships.flatMap((membership) =>
      membership.council.theses.map((ct) => ({
        ...ct.thesis,
        councilId: membership.council.id,
        councilName: membership.council.name,
        councilRole: membership.role,
        existingGrade: ct.thesis.grades[0] || null,
        // Council grades are always editable within their allowed statuses;
        // the backend enforces the actual status check on submit.
        isEditable: true,
      })),
    );

    return {
      asSupervisor: supervisorTheses.map((t) => ({
        id: t.id,
        thesisTitle: t.thesisTitle,
        status: t.status,
        studentUserId: t.studentUserId,
        studentName: t.studentName,
        periodId: t.periodId,
        existingGrade: t.grades[0] || null,
        isEditable: this.isSupervisorReviewerEditable(t.status),
      })),
      asReviewer: reviewerAssignments.map((ra) => ({
        id: ra.thesis.id,
        thesisTitle: ra.thesis.thesisTitle,
        status: ra.thesis.status,
        studentUserId: ra.thesis.studentUserId,
        studentName: ra.thesis.studentName,
        periodId: ra.thesis.periodId,
        supervisorName: ra.thesis.instructor?.fullName,
        existingGrade: ra.thesis.grades[0] || null,
        isEditable: this.isSupervisorReviewerEditable(ra.thesis.status),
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
        studentId: true,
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
        criteria: {
          select: { criterionIndex: true, maxScore: true, score: true },
          orderBy: { criterionIndex: 'asc' },
        },
      },
      orderBy: [{ gradeType: 'asc' }, { gradedAt: 'asc' }],
    });

    const supervisorGrade = grades.find(
      (g) => g.gradeType === GradeType.SUPERVISOR,
    );
    const reviewerGrade = grades.find(
      (g) => g.gradeType === GradeType.REVIEWER,
    );
    const councilGrades = grades.filter(
      (g) => g.gradeType === GradeType.COUNCIL,
    );

    const phase1Average =
      supervisorGrade && reviewerGrade
        ? (supervisorGrade.score + reviewerGrade.score) / 2
        : null;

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
        studentUserId: true,
        studentName: true,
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
      orderBy: { studentUserId: 'asc' },
    });

    return theses.map((thesis) => {
      const supervisorGrade = thesis.grades.find(
        (g) => g.gradeType === GradeType.SUPERVISOR,
      );
      const reviewerGrade = thesis.grades.find(
        (g) => g.gradeType === GradeType.REVIEWER,
      );
      const councilGrades = thesis.grades.filter(
        (g) => g.gradeType === GradeType.COUNCIL,
      );

      return {
        thesisId: thesis.id,
        studentUserId: thesis.studentUserId,
        studentName: thesis.studentName,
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
