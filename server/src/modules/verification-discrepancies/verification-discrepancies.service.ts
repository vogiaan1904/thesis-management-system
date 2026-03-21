import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  CourseType,
  DiscrepancyType,
  DiscrepancyStatus,
  PreThesisApplicationStatus,
  ThesisEnrollmentStatus,
} from '@prisma/client';
import {
  getPaginationParams,
  createPaginationMeta,
  getSortParams,
} from '../../common/utils/pagination.util';
import { PaginationDto } from '../../common/dto/pagination.dto';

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

    // Get TMS applications/enrollments based on course type
    let tmsRecords: Array<{
      studentId: string;
      studentName: string;
      id: string;
    }> = [];

    if (courseType === CourseType.PRE_THESIS) {
      const applications = await this.prisma.preThesisApplication.findMany({
        where: { periodId },
        include: { student: true },
      });
      tmsRecords = applications.map((app) => ({
        studentId: app.student.userId,
        studentName: app.student.fullName,
        id: app.id,
      }));
    } else if (courseType === CourseType.THESIS) {
      const thesisEnrollments = await this.prisma.thesisEnrollment.findMany({
        where: { periodId },
        include: { student: true },
      });
      tmsRecords = thesisEnrollments.map((te) => ({
        studentId: te.student.userId,
        studentName: te.student.fullName,
        id: te.id,
      }));
    }

    this.logger.log(
      `Found ${enrollments.length} enrollments and ${tmsRecords.length} TMS records`,
    );

    // Convert to Maps for efficient lookup
    const edusoftStudents = new Map(enrollments.map((e) => [e.studentId, e]));
    const tmsStudents = new Map(tmsRecords.map((r) => [r.studentId, r]));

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
    for (const [studentId, record] of tmsStudents) {
      if (!edusoftStudents.has(studentId)) {
        discrepanciesToCreate.push({
          periodId,
          courseType,
          batchId,
          discrepancyType: DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT,
          studentId,
          studentName: record.studentName,
          relatedEntityId: record.id,
          status: DiscrepancyStatus.PENDING,
        });

        // Auto-flag based on course type
        if (courseType === CourseType.PRE_THESIS) {
          await this.prisma.preThesisApplication.update({
            where: { id: record.id },
            data: {
              status: PreThesisApplicationStatus.NOT_ENROLLED_EDUSOFT,
              adminComment: 'Student not found in EDUSoft enrollment data',
            },
          });
        } else if (courseType === CourseType.THESIS) {
          await this.prisma.thesisEnrollment.update({
            where: { id: record.id },
            data: {
              status: ThesisEnrollmentStatus.NOT_ENROLLED_EDUSOFT,
              adminComment: 'Student not found in EDUSoft enrollment data',
            },
          });
        }
      }
    }

    this.logger.log(`Found ${discrepanciesToCreate.length} discrepancies`);

    // Bulk create discrepancies (delete existing for this period+courseType first)
    await this.prisma.$transaction([
      this.prisma.verificationDiscrepancy.deleteMany({ where: { periodId, courseType } }),
      this.prisma.verificationDiscrepancy.createMany({
        data: discrepanciesToCreate,
      }),
    ]);

    this.logger.log('Discrepancies created successfully');
  }

  async findAll(
    filters: {
      periodId?: string;
      courseType?: CourseType;
      status?: DiscrepancyStatus;
      discrepancyType?: DiscrepancyType;
      search?: string;
    },
    pagination?: PaginationDto,
  ) {
    const where = {
      periodId: filters.periodId,
      courseType: filters.courseType,
      status: filters.status,
      discrepancyType: filters.discrepancyType,
      ...(filters.search
        ? {
            OR: [
              { studentId: { contains: filters.search, mode: 'insensitive' as const } },
              { studentName: { contains: filters.search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const { skip, take } = getPaginationParams(pagination);

    const include = {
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
    };

    const [data, total] = await Promise.all([
      this.prisma.verificationDiscrepancy.findMany({
        where,
        orderBy: getSortParams(pagination, ['createdAt', 'studentId', 'discrepancyType', 'status'], 'createdAt', 'desc'),
        include,
        skip,
        take,
      }),
      this.prisma.verificationDiscrepancy.count({ where }),
    ]);

    return {
      data,
      meta: createPaginationMeta(total, pagination),
    };
  }

  async getStatistics(periodId: string) {
    const [total, typeA, typeB, pending, resolved, ignored] =
      await Promise.all([
        this.prisma.verificationDiscrepancy.count({
          where: { periodId },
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
        this.prisma.verificationDiscrepancy.count({
          where: { periodId, status: DiscrepancyStatus.PENDING },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: { periodId, status: DiscrepancyStatus.RESOLVED },
        }),
        this.prisma.verificationDiscrepancy.count({
          where: { periodId, status: DiscrepancyStatus.IGNORED },
        }),
      ]);

    return {
      total,
      typeA,
      typeB,
      pending,
      resolved,
      ignored,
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

  async bulkResolve(ids: string[], resolution: string, adminId: string) {
    const result = await this.prisma.verificationDiscrepancy.updateMany({
      where: { id: { in: ids } },
      data: {
        status: DiscrepancyStatus.RESOLVED,
        resolution,
        resolvedBy: adminId,
        resolvedAt: new Date(),
      },
    });

    return { resolved: result.count };
  }

  async bulkIgnore(ids: string[], adminId: string) {
    const result = await this.prisma.verificationDiscrepancy.updateMany({
      where: { id: { in: ids } },
      data: {
        status: DiscrepancyStatus.IGNORED,
        resolvedBy: adminId,
        resolvedAt: new Date(),
      },
    });

    return { ignored: result.count };
  }

  async exportDiscrepancies(
    periodId: string,
    courseType?: string,
    status?: string,
  ) {
    const where: Record<string, unknown> = { periodId };
    if (courseType) where.courseType = courseType;
    if (status) where.status = status;

    return this.prisma.verificationDiscrepancy.findMany({
      where,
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
      orderBy: { createdAt: 'desc' },
    });
  }
}
