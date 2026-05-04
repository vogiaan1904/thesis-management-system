import { Module } from '@nestjs/common';
import { DefenseCouncilsController } from './defense-councils.controller';
import { DefenseCouncilsService } from './defense-councils.service';
import { PrismaModule } from '../../infra/prisma/prisma.module';
import { ThesisGradesModule } from '../thesis-grades/thesis-grades.module';

@Module({
  imports: [PrismaModule, ThesisGradesModule],
  controllers: [DefenseCouncilsController],
  providers: [DefenseCouncilsService],
  exports: [DefenseCouncilsService],
})
export class DefenseCouncilsModule {}
