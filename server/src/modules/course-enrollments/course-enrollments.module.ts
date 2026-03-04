import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { CourseEnrollmentsController } from './course-enrollments.controller';
import { CourseEnrollmentsService } from './course-enrollments.service';
import { CourseEnrollmentsProcessor } from './course-enrollments.processor';
import { CourseEnrollmentsGateway } from './course-enrollments.gateway';
import { CreditCheckerService } from '../../shared/services/credit-checker.service';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'enrollment-queue',
    }),
  ],
  controllers: [CourseEnrollmentsController],
  providers: [
    CourseEnrollmentsService,
    CourseEnrollmentsProcessor,
    CourseEnrollmentsGateway,
    CreditCheckerService,
  ],
  exports: [CourseEnrollmentsService],
})
export class CourseEnrollmentsModule {}
