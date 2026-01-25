import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { MinioService } from '../../infra/minio/minio.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { CourseType, BatchStatus } from '@prisma/client';
import * as XLSX from 'xlsx';

const BUCKETS = {
  ENROLLMENT_FILES: 'enrollment-files',
};

@Injectable()
export class CourseEnrollmentsService {
  private readonly logger = new Logger(CourseEnrollmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly minioService: MinioService,
    @InjectQueue('enrollment-queue') private readonly enrollmentQueue: Queue,
  ) {}

  async uploadExcel(
    file: Express.Multer.File,
    periodId: string,
    courseType: CourseType,
    uploadedBy: string,
  ) {
    // Check if there's already a PROCESSING batch for this period/courseType
    const processingBatch = await this.prisma.enrollmentBatch.findFirst({
      where: {
        periodId,
        courseType,
        status: BatchStatus.PROCESSING,
      },
    });

    if (processingBatch) {
      throw new BadRequestException(
        'Another Excel file is currently being processed. Please wait.',
      );
    }

    // Upload to MinIO
    const timestamp = Date.now();
    const objectName = `${periodId}/${courseType}/${timestamp}_${file.originalname}`;

    await this.minioService.uploadFile(
      BUCKETS.ENROLLMENT_FILES,
      objectName,
      file.buffer,
      { 'Content-Type': file.mimetype },
    );

    // Create EnrollmentBatch
    const batch = await this.prisma.enrollmentBatch.create({
      data: {
        periodId,
        courseType,
        fileName: file.originalname,
        fileUrl: objectName,
        uploadedBy,
        totalStudents: 0, // Will be updated after processing
        status: BatchStatus.PENDING,
      },
    });

    // Queue processing job
    await this.enrollmentQueue.add('process-enrollment-excel', {
      batchId: batch.id,
      fileUrl: objectName,
    });

    return {
      batchId: batch.id,
      message: 'Excel file uploaded successfully. Processing started.',
    };
  }

  async processEnrollmentExcel(
    batchId: string,
    fileUrl: string,
  ): Promise<void> {
    // Update batch status to PROCESSING
    await this.prisma.enrollmentBatch.update({
      where: { id: batchId },
      data: { status: BatchStatus.PROCESSING },
    });

    try {
      const batch = await this.prisma.enrollmentBatch.findUnique({
        where: { id: batchId },
      });

      if (!batch) {
        throw new Error(`Batch ${batchId} not found`);
      }

      // Download from MinIO
      this.logger.log(`Downloading Excel from MinIO: ${fileUrl}`);
      const fileBuffer = await this.minioService.downloadFile(
        BUCKETS.ENROLLMENT_FILES,
        fileUrl,
      );

      // Parse Excel
      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows: any[] = XLSX.utils.sheet_to_json(worksheet);

      this.logger.log(`Parsed ${rows.length} rows from Excel`);

      // Validate and create CourseEnrollment records
      const enrollments = [];
      for (const row of rows) {
        // Validate required fields
        if (!row['Student ID'] || !row['Student Name'] || !row['Credits']) {
          this.logger.warn(`Skipping invalid row: ${JSON.stringify(row)}`);
          continue;
        }

        const enrollment = {
          periodId: batch.periodId,
          courseType: batch.courseType,
          studentId: String(row['Student ID']).trim().toUpperCase(),
          studentName: String(row['Student Name']).trim(),
          credits: parseInt(row['Credits']),
          major: String(row['Major'] || '').trim(),
          program: String(row['Program'] || '').trim(),
          batchId,
        };

        enrollments.push(enrollment);
      }

      this.logger.log(`Creating ${enrollments.length} enrollment records`);

      // Bulk create (delete existing for this batch first)
      await this.prisma.$transaction([
        this.prisma.courseEnrollment.deleteMany({ where: { batchId } }),
        this.prisma.courseEnrollment.createMany({ data: enrollments }),
      ]);

      // Update batch with total students and mark COMPLETED
      await this.prisma.enrollmentBatch.update({
        where: { id: batchId },
        data: {
          totalStudents: enrollments.length,
          processedAt: new Date(),
          status: BatchStatus.COMPLETED,
        },
      });

      this.logger.log(`Batch ${batchId} processed successfully`);

      // Trigger verification discrepancy detection
      const { VerificationDiscrepanciesService } = await import(
        '../verification-discrepancies/verification-discrepancies.service'
      );
      const verificationService = new VerificationDiscrepanciesService(
        this.prisma,
      );
      await verificationService.detectDiscrepancies(batchId);
    } catch (error) {
      this.logger.error(`Failed to process batch ${batchId}:`, error);

      // Mark batch as FAILED
      await this.prisma.enrollmentBatch.update({
        where: { id: batchId },
        data: { status: BatchStatus.FAILED },
      });

      throw error;
    }
  }

  async findAllBatches(filters: { periodId?: string; courseType?: string }) {
    return this.prisma.enrollmentBatch.findMany({
      where: {
        periodId: filters.periodId,
        courseType: filters.courseType as CourseType,
      },
      orderBy: { uploadedAt: 'desc' },
      include: {
        uploader: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });
  }

  async findAllEnrollments(filters: {
    periodId?: string;
    courseType?: string;
    batchId?: string;
  }) {
    return this.prisma.courseEnrollment.findMany({
      where: {
        periodId: filters.periodId,
        courseType: filters.courseType as CourseType,
        batchId: filters.batchId,
      },
      orderBy: { studentId: 'asc' },
    });
  }

  async reprocessBatch(batchId: string) {
    const batch = await this.prisma.enrollmentBatch.findUnique({
      where: { id: batchId },
    });

    if (!batch) {
      throw new BadRequestException('Batch not found');
    }

    if (batch.status === BatchStatus.PROCESSING) {
      throw new BadRequestException('Batch is already being processed');
    }

    // Queue reprocessing
    await this.enrollmentQueue.add('process-enrollment-excel', {
      batchId: batch.id,
      fileUrl: batch.fileUrl,
    });

    return {
      message: 'Batch reprocessing started',
    };
  }
}
