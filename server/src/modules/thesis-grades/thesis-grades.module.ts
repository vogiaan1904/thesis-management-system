import { Module } from '@nestjs/common';
import { ThesisGradesController } from './thesis-grades.controller';
import { ThesisGradesService } from './thesis-grades.service';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ThesisGradesController],
  providers: [ThesisGradesService],
  exports: [ThesisGradesService],
})
export class ThesisGradesModule {}
