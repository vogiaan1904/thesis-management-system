import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import { ThesisReviewersService } from './thesis-reviewers.service';
import { AssignReviewerDto } from './dto/assign-reviewer.dto';
import { BulkAssignReviewerDto } from './dto/bulk-assign-reviewer.dto';
import { ReplaceReviewerDto } from './dto/replace-reviewer.dto';
import { GenerateReviewerPlanDto } from './dto/generate-reviewer-plan.dto';
import { ApplyReviewerPlanDto } from './dto/apply-reviewer-plan.dto';
import { SaveReviewerPlanDraftDto } from './dto/save-reviewer-plan-draft.dto';

@ApiTags('thesis-reviewers')
@Controller('thesis-reviewers')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ThesisReviewersController {
  constructor(
    private readonly thesisReviewersService: ThesisReviewersService,
  ) {}

  @Post('bulk-assign')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Bulk assign a single reviewer to multiple theses (Admin only)',
  })
  @ApiResponse({
    status: 201,
    description: 'Bulk assignment result with succeeded/failed arrays',
  })
  bulkAssign(
    @Body() dto: BulkAssignReviewerDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.thesisReviewersService.bulkAssignReviewer(dto, adminId);
  }

  @Get('bulk-suggestions')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get reviewer suggestions for multiple theses (union of domains)',
  })
  bulkSuggestReviewers(@Query('thesisIds') thesisIds: string) {
    const ids = thesisIds.split(',').filter(Boolean);
    return this.thesisReviewersService.suggestReviewersForMultiple(ids);
  }

  @Post('generate-plan')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Generate a reviewer assignment plan using supervisor domain grouping (Admin only)',
  })
  @ApiResponse({ status: 201, description: 'Reviewer plan generated' })
  generatePlan(@Body() dto: GenerateReviewerPlanDto) {
    return this.thesisReviewersService.generateReviewerPlan(dto);
  }

  @Post('apply-plan')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Apply a reviewed reviewer assignment plan (Admin only)',
  })
  @ApiResponse({
    status: 201,
    description: 'Plan applied with succeeded/failed arrays',
  })
  applyPlan(
    @Body() dto: ApplyReviewerPlanDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.thesisReviewersService.applyReviewerPlan(dto, adminId);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign a reviewer to a thesis (Admin only)' })
  @ApiResponse({ status: 201, description: 'Reviewer assigned' })
  @ApiResponse({ status: 409, description: 'Thesis already has a reviewer' })
  assign(@Body() dto: AssignReviewerDto, @CurrentUser('id') adminId: string) {
    return this.thesisReviewersService.assignReviewer(dto, adminId);
  }

  @Patch(':thesisId/replace')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Replace reviewer for a thesis (deletes old grade, reverts thesis status)',
  })
  @ApiResponse({ status: 200, description: 'Reviewer replaced' })
  replaceReviewer(
    @Param('thesisId', ParseUUIDPipe) thesisId: string,
    @Body() dto: ReplaceReviewerDto,
  ) {
    return this.thesisReviewersService.replaceReviewer(
      thesisId,
      dto.newReviewerId,
    );
  }

  @Delete(':thesisId')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Remove reviewer from thesis (Admin only)' })
  remove(@Param('thesisId', ParseUUIDPipe) thesisId: string) {
    return this.thesisReviewersService.removeReviewer(thesisId);
  }

  @Get('thesis/:thesisId')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Get reviewer for a thesis' })
  getReviewer(@Param('thesisId', ParseUUIDPipe) thesisId: string) {
    return this.thesisReviewersService.getReviewer(thesisId);
  }

  @Get('suggestions/:thesisId')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get reviewer suggestions for a thesis (domain-based ranking)',
  })
  suggestReviewers(@Param('thesisId', ParseUUIDPipe) thesisId: string) {
    return this.thesisReviewersService.suggestReviewers(thesisId);
  }

  @Get('workload')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get reviewer workload summary' })
  getWorkload(@Query('periodId') periodId?: string) {
    return this.thesisReviewersService.getWorkloadSummary(periodId);
  }

  @Post('draft')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Save reviewer plan draft for a period (overwrites existing draft)',
  })
  @ApiResponse({ status: 201, description: 'Draft saved' })
  saveDraft(
    @Body() dto: SaveReviewerPlanDraftDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.thesisReviewersService.saveReviewerPlanDraft(dto, adminId);
  }

  @Get('draft')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Get saved reviewer plan draft for a period (with staleness warnings)',
  })
  @ApiResponse({ status: 200, description: 'Draft or null if none exists' })
  getDraft(@Query('periodId') periodId: string) {
    return this.thesisReviewersService.getReviewerPlanDraft(periodId);
  }

  @Delete('draft')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Discard saved reviewer plan draft for a period' })
  @ApiResponse({ status: 200, description: 'Draft deleted' })
  deleteDraft(@Query('periodId') periodId: string) {
    return this.thesisReviewersService.deleteReviewerPlanDraft(periodId);
  }
}
