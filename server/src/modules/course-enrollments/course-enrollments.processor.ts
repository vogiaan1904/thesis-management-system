import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { CourseEnrollmentsService } from './course-enrollments.service';

@Processor('enrollment-queue')
export class CourseEnrollmentsProcessor {
  private readonly logger = new Logger(CourseEnrollmentsProcessor.name);

  constructor(
    private readonly courseEnrollmentsService: CourseEnrollmentsService,
  ) {}

  @Process('process-enrollment-excel')
  async handleProcessExcel(job: Job<{ batchId: string; fileUrl: string }>) {
    this.logger.log(
      `Processing enrollment Excel for batch ${job.data.batchId}`,
    );

    try {
      await this.courseEnrollmentsService.processEnrollmentExcel(
        job.data.batchId,
        job.data.fileUrl,
      );
      this.logger.log(`Completed processing batch ${job.data.batchId}`);
    } catch (error) {
      this.logger.error(`Failed to process batch ${job.data.batchId}:`, error);
      throw error;
    }
  }
}
