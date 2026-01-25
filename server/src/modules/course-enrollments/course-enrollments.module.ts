import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { CourseEnrollmentsController } from './course-enrollments.controller';
import { CourseEnrollmentsService } from './course-enrollments.service';
import { CourseEnrollmentsProcessor } from './course-enrollments.processor';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'enrollment-queue',
    }),
  ],
  controllers: [CourseEnrollmentsController],
  providers: [CourseEnrollmentsService, CourseEnrollmentsProcessor],
  exports: [CourseEnrollmentsService],
})
export class CourseEnrollmentsModule {}
