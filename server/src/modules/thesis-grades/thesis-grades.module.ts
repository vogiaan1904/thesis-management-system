import { Module } from '@nestjs/common';
import { ThesisGradesController } from './thesis-grades.controller';
import { ThesisGradesService } from './thesis-grades.service';
import { GradeExportService } from './grade-export.service';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ThesisGradesController],
  providers: [ThesisGradesService, GradeExportService],
  exports: [ThesisGradesService, GradeExportService],
})
export class ThesisGradesModule {}
