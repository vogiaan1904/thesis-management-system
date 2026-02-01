import { Module } from '@nestjs/common';
import { ThesisEnrollmentsService } from './thesis-enrollments.service';
import { ThesisEnrollmentsController } from './thesis-enrollments.controller';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ThesisEnrollmentsController],
  providers: [ThesisEnrollmentsService],
  exports: [ThesisEnrollmentsService],
})
export class ThesisEnrollmentsModule {}
