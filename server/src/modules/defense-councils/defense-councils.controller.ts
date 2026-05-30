import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { DefenseCouncilsService } from './defense-councils.service';
import { GradeExportService } from '../thesis-grades/grade-export.service';
import { CreateCouncilDto } from './dto/create-council.dto';
import { AssignThesesDto } from './dto/assign-theses.dto';
import { GenerateCouncilsDto } from './dto/generate-councils.dto';
import { BulkCreateCouncilsDto } from './dto/bulk-create-councils.dto';
import { ReplaceMemberDto } from './dto/replace-member.dto';
import { SaveCommitteeDraftDto } from './dto/save-committee-draft.dto';

@ApiTags('defense-councils')
@Controller('defense-councils')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class DefenseCouncilsController {
  constructor(
    private readonly defenseCouncilsService: DefenseCouncilsService,
    private readonly gradeExportService: GradeExportService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a defense council with members (Admin)' })
  @ApiResponse({ status: 201, description: 'Council created' })
  create(@Body() dto: CreateCouncilDto) {
    return this.defenseCouncilsService.create(dto);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List all councils for a period' })
  findByPeriod(@Query('periodId') periodId: string) {
    return this.defenseCouncilsService.findByPeriod(periodId);
  }

  @Get('generation-overview')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get overview data for council generation dashboard',
  })
  getGenerationOverview(@Query('periodId') periodId: string) {
    return this.defenseCouncilsService.getGenerationOverview(periodId);
  }

  @Post('generate')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Generate draft councils using domain-based algorithm (not persisted)',
  })
  @ApiResponse({ status: 201, description: 'Draft councils generated' })
  generateDraftCouncils(@Body() dto: GenerateCouncilsDto) {
    return this.defenseCouncilsService.generateDraftCouncils(dto);
  }

  @Post('check-feasibility')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Validate that draft generation would succeed with the given config (chair caps, councilSize, etc.) without producing a draft',
  })
  @ApiResponse({
    status: 200,
    description:
      'Feasibility verdict with infeasibility reasons when applicable',
  })
  checkFeasibility(@Body() dto: GenerateCouncilsDto) {
    return this.defenseCouncilsService.checkChairFeasibility(dto);
  }

  @Post('bulk-create')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Create multiple councils with thesis assignments in one transaction',
  })
  @ApiResponse({ status: 201, description: 'All councils created' })
  bulkCreate(@Body() dto: BulkCreateCouncilsDto) {
    return this.defenseCouncilsService.bulkCreate(dto);
  }

  @Get('suggestions')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Suggest council members ranked by domain coverage and workload',
  })
  suggestCouncilMembers(@Query('periodId') periodId: string) {
    return this.defenseCouncilsService.suggestCouncilMembers(periodId);
  }

  @Post('draft')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Save committee suggestion draft for a period (overwrites existing draft)',
  })
  @ApiResponse({ status: 201, description: 'Draft saved' })
  saveDraft(
    @Body() dto: SaveCommitteeDraftDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.defenseCouncilsService.saveCommitteeDraft(dto, adminId);
  }

  @Get('draft')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Get saved committee suggestion draft for a period (with staleness warnings)',
  })
  @ApiResponse({ status: 200, description: 'Draft or null if none exists' })
  getDraft(@Query('periodId') periodId: string) {
    return this.defenseCouncilsService.getCommitteeDraft(periodId);
  }

  @Delete('draft')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Discard saved committee suggestion draft for a period',
  })
  @ApiResponse({ status: 200, description: 'Draft deleted' })
  deleteDraft(@Query('periodId') periodId: string) {
    return this.defenseCouncilsService.deleteCommitteeDraft(periodId);
  }

  // ─── Export endpoints (MUST be before :id param route) ──────────────

  @Get(':id/export/grade-summary')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Export committee grade summary as Excel',
  })
  @ApiResponse({ status: 200, description: 'Excel file generated' })
  async exportGradeSummary(
    @Param('id', ParseUUIDPipe) councilId: string,
    @Res() res: Response,
  ) {
    const workbook =
      await this.gradeExportService.generateCommitteeGradeSummary(councilId);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=committee-grade-summary-${Date.now()}.xlsx`,
    );
    await workbook.xlsx.write(res);
    res.end();
  }

  @Get(':id/export/member-grade')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary:
      'Export committee member grading sheet as Excel (one sheet per thesis)',
  })
  @ApiResponse({ status: 200, description: 'Excel file generated' })
  async exportMemberGrade(
    @Param('id', ParseUUIDPipe) councilId: string,
    @CurrentUser('id') memberId: string,
    @Res() res: Response,
  ) {
    const workbook = await this.gradeExportService.generateMemberGradeSheet(
      councilId,
      memberId,
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=committee-member-grade-${Date.now()}.xlsx`,
    );
    await workbook.xlsx.write(res);
    res.end();
  }

  // ─── Data endpoints ──────────────────────────────────────────────────

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Get council with members and assigned theses' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.defenseCouncilsService.findOne(id);
  }

  @Post(':id/assign-theses')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign theses to a defense council' })
  assignTheses(
    @Param('id', ParseUUIDPipe) councilId: string,
    @Body() dto: AssignThesesDto,
  ) {
    return this.defenseCouncilsService.assignTheses(councilId, dto);
  }

  @Patch(':id/members/:memberId/replace')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Replace a council member (deletes their grades, reverts affected theses)',
  })
  @ApiResponse({ status: 200, description: 'Member replaced' })
  replaceMember(
    @Param('id', ParseUUIDPipe) councilId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() dto: ReplaceMemberDto,
  ) {
    return this.defenseCouncilsService.replaceMember(
      councilId,
      memberId,
      dto.newUserId,
    );
  }

  @Delete(':id/theses/:thesisId')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Remove a thesis from a council' })
  removeThesis(
    @Param('id', ParseUUIDPipe) councilId: string,
    @Param('thesisId', ParseUUIDPipe) thesisId: string,
  ) {
    return this.defenseCouncilsService.removeThesis(councilId, thesisId);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a council (only if no grades submitted)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.defenseCouncilsService.remove(id);
  }
}
