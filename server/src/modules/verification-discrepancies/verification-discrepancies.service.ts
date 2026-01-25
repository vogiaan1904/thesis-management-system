import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  CourseType,
  RegistrationType,
  RegistrationStatus,
  DiscrepancyType,
  DiscrepancyStatus,
} from '@prisma/client';

@Injectable()
export class VerificationDiscrepanciesService {
  private readonly logger = new Logger(VerificationDiscrepanciesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async detectDiscrepancies(batchId: string): Promise<void> {
    this.logger.log(`Detecting discrepancies for batch ${batchId}`);

    const batch = await this.prisma.enrollmentBatch.findUnique({
      where: { id: batchId },
      include: { enrollments: true },
    });

    if (!batch) {
      throw new BadRequestException('Batch not found');
    }

    const { periodId, courseType, enrollments } = batch;

    // Get TMS registrations for this period and course type
    const registrationType =
      courseType === CourseType.PRE_THESIS
        ? RegistrationType.PRE_THESIS_APPLICATION
        : RegistrationType.THESIS_REGISTRATION;

    const registrations = await this.prisma.registration.findMany({
      where: {
        periodId,
        registrationType,
      },
      include: {
        student: true,
      },
    });

    this.logger.log(
      `Found ${enrollments.length} enrollments and ${registrations.length} registrations`,
    );

    // Convert to Maps for efficient lookup
    const edusoftStudents = new Map(enrollments.map((e) => [e.studentId, e]));
    const tmsStudents = new Map(
      registrations.map((r) => [r.student.userId, r]),
    );

    const discrepanciesToCreate = [];

    // Case A: Students in EDUSoft but NOT in TMS
    for (const [studentId, enrollment] of edusoftStudents) {
      if (!tmsStudents.has(studentId)) {
        discrepanciesToCreate.push({
          periodId,
          courseType,
          batchId,
          discrepancyType: DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS,
          studentId,
          studentName: enrollment.studentName,
          relatedEntityId: null,
          status: DiscrepancyStatus.PENDING,
        });
      }
    }

    // Case B: Students in TMS but NOT in EDUSoft
    for (const [studentId, registration] of tmsStudents) {
      if (!edusoftStudents.has(studentId)) {
        discrepanciesToCreate.push({
          periodId,
          courseType,
          batchId,
          discrepancyType: DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT,
          studentId,
          studentName: registration.student.fullName,
          relatedEntityId: registration.id,
          status: DiscrepancyStatus.PENDING,
        });

        // Auto-flag registration as NOT_ENROLLED_EDUSOFT
        await this.prisma.registration.update({
          where: { id: registration.id },
          data: {
            status: RegistrationStatus.NOT_ENROLLED_EDUSOFT,
            adminComment: 'Student not found in EDUSoft enrollment data',
          },
        });
      }
    }

    this.logger.log(`Found ${discrepanciesToCreate.length} discrepancies`);

    // Bulk create discrepancies (delete existing for this batch first)
    await this.prisma.$transaction([
      this.prisma.verificationDiscrepancy.deleteMany({ where: { batchId } }),
      this.prisma.verificationDiscrepancy.createMany({
        data: discrepanciesToCreate,
      }),
    ]);

    this.logger.log('Discrepancies created successfully');
  }

  async findAll(filters: {
    periodId?: string;
    courseType?: CourseType;
    status?: DiscrepancyStatus;
    discrepancyType?: DiscrepancyType;
  }) {
    return this.prisma.verificationDiscrepancy.findMany({
      where: {
        periodId: filters.periodId,
        courseType: filters.courseType,
        status: filters.status,
        discrepancyType: filters.discrepancyType,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        batch: {
          select: {
            id: true,
            fileName: true,
            uploadedAt: true,
          },
        },
        resolver: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  }

  async getStatistics(periodId: string) {
    const [total, pending, inEdusoftNotTms, inTmsNotEdusoft] =
      await Promise.all([
        this.prisma.verificationDiscrepancy.count({
          where: { periodId },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: { periodId, status: DiscrepancyStatus.PENDING },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: {
            periodId,
            discrepancyType: DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS,
          },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: {
            periodId,
            discrepancyType: DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT,
          },
        }),
      ]);

    return {
      total,
      pending,
      inEdusoftNotTms,
      inTmsNotEdusoft,
    };
  }

  async resolve(id: string, resolution: string, resolvedBy: string) {
    return this.prisma.verificationDiscrepancy.update({
      where: { id },
      data: {
        status: DiscrepancyStatus.RESOLVED,
        resolution,
        resolvedBy,
        resolvedAt: new Date(),
      },
    });
  }

  async ignore(id: string, resolvedBy: string) {
    return this.prisma.verificationDiscrepancy.update({
      where: { id },
      data: {
        status: DiscrepancyStatus.IGNORED,
        resolvedBy,
        resolvedAt: new Date(),
      },
    });
  }
}
