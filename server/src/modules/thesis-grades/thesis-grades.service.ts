import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { SubmitGradeDto } from './dto/submit-grade.dto';
import { SubmitCouncilCriteriaGradeDto } from './dto/submit-council-criteria-grade.dto';
import { COUNCIL_GRADING_CRITERIA } from './council-criteria.constants';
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

    // Allow grading in PHASE1_GRADING, or correction in ELIGIBLE_FOR_DEFENSE / NOT_ELIGIBLE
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

    // Check if both Phase 1 grades are in (also handles recalculation for corrections)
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

    // Allow grading in PHASE1_GRADING, or correction in ELIGIBLE_FOR_DEFENSE / NOT_ELIGIBLE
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
   * Council member submits criteria-based grade (7 criteria, total = 100).
   */
  async submitCouncilGrade(
    dto: SubmitCouncilCriteriaGradeDto,
    graderId: string,
  ) {
    const thesis = await this.prisma.thesis.findUnique({
      where: { id: dto.thesisId },
      include: { defenseCouncilThesis: true },
    });

    if (!thesis) {
      throw new NotFoundException('Thesis not found');
    }

    // Allow grading in DEFENSE_SCHEDULED, or correction in COMPLETED / FAILED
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

    // Verify grader is a member of the council this thesis belongs to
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

    // Validate each criterion score against its max
    for (const c of dto.criteria) {
      const def = COUNCIL_GRADING_CRITERIA.find(
        (d) => d.index === c.criterionIndex,
      );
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

    // Compute total score from criteria
    const totalScore = dto.criteria.reduce((sum, c) => sum + c.score, 0);

    // Upsert grade + criteria in a transaction
    const grade = await this.prisma.$transaction(async (tx) => {
      const thesisGrade = await tx.thesisGrade.upsert({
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
          score: totalScore,
          comment: dto.comment,
        },
        update: {
          score: totalScore,
          comment: dto.comment,
          gradedAt: new Date(),
        },
      });

      // Upsert each criterion score
      for (const c of dto.criteria) {
        const def = COUNCIL_GRADING_CRITERIA.find(
          (d) => d.index === c.criterionIndex,
        )!;
        await tx.councilGradeCriteria.upsert({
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
   * Check if both Phase 1 grades (HD + PB) are submitted.
   * If so, auto-calculate and transition status.
   * Also handles recalculation when grades are corrected after initial calculation.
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

    if (!supervisorGrade || !reviewerGrade) return; // Not all grades submitted yet

    const phase1Average = (supervisorGrade.score + reviewerGrade.score) / 2;
    const eligible = phase1Average >= 50;
    const newStatus = eligible
      ? ThesisStatus.ELIGIBLE_FOR_DEFENSE
      : ThesisStatus.NOT_ELIGIBLE;

    // Only update if status is in a Phase 1 result state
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
   * Also handles recalculation when grades are corrected after initial calculation.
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

    // Only proceed if thesis is in a Phase 2 result state
    const phase2States: ThesisStatus[] = [
      ThesisStatus.DEFENSE_SCHEDULED,
      ThesisStatus.COMPLETED,
      ThesisStatus.FAILED,
    ];
    if (!phase2States.includes(thesis.status)) return;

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
        studentUserId: true,
        studentName: true,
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
            studentUserId: true,
            studentName: true,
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
        studentUserId: t.studentUserId,
        studentName: t.studentName,
        periodId: t.periodId,
        existingGrade: t.grades[0] || null,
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
