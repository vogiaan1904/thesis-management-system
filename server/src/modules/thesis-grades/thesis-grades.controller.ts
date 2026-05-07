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
import { SubmitCriteriaGradeDto } from './dto/submit-criteria-grade.dto';
import { GRADING_CRITERIA } from './grading-criteria.constants';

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
    summary: 'Submit supervisor grade with criteria scores for a thesis',
  })
  @ApiResponse({ status: 201, description: 'Supervisor grade submitted' })
  submitSupervisorGrade(
    @Body() dto: SubmitCriteriaGradeDto,
    @CurrentUser('id') graderId: string,
  ) {
    return this.thesisGradesService.submitSupervisorGrade(dto, graderId);
  }

  @Post('reviewer')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary:
      'Submit reviewer grade with criteria scores for an assigned thesis',
  })
  @ApiResponse({ status: 201, description: 'Reviewer grade submitted' })
  submitReviewerGrade(
    @Body() dto: SubmitCriteriaGradeDto,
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
    @Body() dto: SubmitCriteriaGradeDto,
    @CurrentUser('id') graderId: string,
  ) {
    return this.thesisGradesService.submitCouncilGrade(dto, graderId);
  }

  @Get('grading-criteria')
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get the 7 grading criteria definitions (used by all grade types)',
  })
  getGradingCriteria() {
    return GRADING_CRITERIA;
  }

  @Get('my-grades')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary:
      'Get all grading theses for the current instructor (as supervisor, reviewer, or council member). Returns all statuses from PHASE1_GRADING onward, including already-graded theses. Each thesis includes isEditable flag.',
  })
  getMyGrades(
    @CurrentUser('id') instructorId: string,
    @Query('periodId') periodId?: string,
  ) {
    return this.thesisGradesService.getMyGrades(instructorId, periodId);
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

  @Get('export/reviewer-assignments')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Export reviewer assignment list as Excel (applied assignments)',
  })
  @ApiResponse({ status: 200, description: 'Excel file generated' })
  async exportReviewerAssignments(
    @Query('periodId') periodId: string,
    @Res() res: Response,
  ) {
    const workbook =
      await this.gradeExportService.generateReviewerAssignmentSummary(periodId);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=reviewer-assignments-${Date.now()}.xlsx`,
    );
    await workbook.xlsx.write(res);
    res.end();
  }

  @Get('export/reviewer-plan')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Export reviewer plan draft as Excel (from saved draft)',
  })
  @ApiResponse({ status: 200, description: 'Excel file generated' })
  async exportReviewerPlan(
    @Query('periodId') periodId: string,
    @Res() res: Response,
  ) {
    const workbook =
      await this.gradeExportService.generateReviewerPlanExport(periodId);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=reviewer-plan-draft-${Date.now()}.xlsx`,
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
