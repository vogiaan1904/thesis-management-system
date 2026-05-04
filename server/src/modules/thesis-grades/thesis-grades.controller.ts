import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import { ThesisGradesService } from './thesis-grades.service';
import { GradeExportService } from './grade-export.service';
import { SubmitGradeDto } from './dto/submit-grade.dto';
import { SubmitCouncilCriteriaGradeDto } from './dto/submit-council-criteria-grade.dto';
import { COUNCIL_GRADING_CRITERIA } from './council-criteria.constants';

@ApiTags('thesis-grades')
@Controller('thesis-grades')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ThesisGradesController {
  constructor(
    private readonly thesisGradesService: ThesisGradesService,
    private readonly gradeExportService: GradeExportService,
  ) {}

  @Post('supervisor')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Submit supervisor grade for a thesis',
  })
  @ApiResponse({ status: 201, description: 'Supervisor grade submitted' })
  submitSupervisorGrade(
    @Body() dto: SubmitGradeDto,
    @CurrentUser('id') graderId: string,
  ) {
    return this.thesisGradesService.submitSupervisorGrade(dto, graderId);
  }

  @Post('reviewer')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Submit reviewer grade for an assigned thesis',
  })
  @ApiResponse({ status: 201, description: 'Reviewer grade submitted' })
  submitReviewerGrade(
    @Body() dto: SubmitGradeDto,
    @CurrentUser('id') graderId: string,
  ) {
    return this.thesisGradesService.submitReviewerGrade(dto, graderId);
  }

  @Post('council')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary:
      'Submit council member grade with criteria scores for a thesis in your council',
  })
  @ApiResponse({ status: 201, description: 'Council grade submitted' })
  submitCouncilGrade(
    @Body() dto: SubmitCouncilCriteriaGradeDto,
    @CurrentUser('id') graderId: string,
  ) {
    return this.thesisGradesService.submitCouncilGrade(dto, graderId);
  }

  @Get('council-criteria')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Get the 7 council grading criteria definitions',
  })
  getCouncilCriteria() {
    return COUNCIL_GRADING_CRITERIA;
  }

  @Get('my-pending')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary:
      'Get theses pending grading for the current instructor (as supervisor, reviewer, or council member)',
  })
  getMyPendingGrades(
    @CurrentUser('id') instructorId: string,
    @Query('periodId') periodId?: string,
  ) {
    return this.thesisGradesService.getMyPendingGrades(instructorId, periodId);
  }

  // ─── Export endpoints (MUST be before :thesisId param route) ────────

  @Get('export/phase1-summary')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Export Phase 1 grade summary as Excel (Admin)',
  })
  @ApiResponse({ status: 200, description: 'Excel file generated' })
  async exportPhase1Summary(
    @Query('periodId') periodId: string,
    @Res() res: Response,
  ) {
    const workbook =
      await this.gradeExportService.generatePhase1GradeSummary(periodId);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=phase1-grade-summary-${Date.now()}.xlsx`,
    );
    await workbook.xlsx.write(res);
    res.end();
  }

  @Get('export/supervisor-form/:thesisId')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Export supervisor grading form as DOCX (Instructor)',
  })
  @ApiResponse({ status: 200, description: 'DOCX file generated' })
  async exportSupervisorForm(
    @Param('thesisId', ParseUUIDPipe) thesisId: string,
    @CurrentUser('id') instructorId: string,
    @Res() res: Response,
  ) {
    const buffer = await this.gradeExportService.generateSupervisorForm(
      thesisId,
      instructorId,
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=supervisor-grade-${Date.now()}.docx`,
    );
    res.send(buffer);
  }

  @Get('export/reviewer-form/:thesisId')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Export reviewer grading form as DOCX (Instructor)',
  })
  @ApiResponse({ status: 200, description: 'DOCX file generated' })
  async exportReviewerForm(
    @Param('thesisId', ParseUUIDPipe) thesisId: string,
    @CurrentUser('id') instructorId: string,
    @Res() res: Response,
  ) {
    const buffer = await this.gradeExportService.generateReviewerForm(
      thesisId,
      instructorId,
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=reviewer-grade-${Date.now()}.docx`,
    );
    res.send(buffer);
  }

  // ─── Data endpoints ──────────────────────────────────────────────────

  @Get('thesis/:thesisId')
  @ApiOperation({ summary: 'Get all grades for a thesis' })
  getGrades(@Param('thesisId', ParseUUIDPipe) thesisId: string) {
    return this.thesisGradesService.getGrades(thesisId);
  }

  @Get('period-summary')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get grade summary for all theses in a period (admin)',
  })
  getPeriodSummary(@Query('periodId') periodId: string) {
    return this.thesisGradesService.getPeriodGradeSummary(periodId);
  }
}
