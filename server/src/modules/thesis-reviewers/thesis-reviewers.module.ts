import { Module } from '@nestjs/common';
import { ThesisReviewersController } from './thesis-reviewers.controller';
import { ThesisReviewersService } from './thesis-reviewers.service';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ThesisReviewersController],
  providers: [ThesisReviewersService],
  exports: [ThesisReviewersService],
})
export class ThesisReviewersModule {}
