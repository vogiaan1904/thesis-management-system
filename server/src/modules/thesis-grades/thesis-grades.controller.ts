import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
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
import { SubmitGradeDto } from './dto/submit-grade.dto';
import { SubmitCouncilCriteriaGradeDto } from './dto/submit-council-criteria-grade.dto';
import { COUNCIL_GRADING_CRITERIA } from './council-criteria.constants';

@ApiTags('thesis-grades')
@Controller('thesis-grades')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ThesisGradesController {
  constructor(private readonly thesisGradesService: ThesisGradesService) {}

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
