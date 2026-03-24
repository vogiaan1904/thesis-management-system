import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import {
  UserRole,
  User,
  CourseType,
  DiscrepancyStatus,
  DiscrepancyType,
  DiscrepancyAction,
} from '@prisma/client';
import { VerificationDiscrepanciesService } from './verification-discrepancies.service';

// Map shorthand discrepancy types to full enum values
function normalizeDiscrepancyType(
  type?: string,
): DiscrepancyType | undefined {
  if (!type) return undefined;

  // Handle shorthand variations (backwards compatibility)
  const normalized = type.toUpperCase();
  if (
    normalized === 'IN_EDUSOFT_NOT_TMS' ||
    normalized === 'STUDENT_IN_EDUSOFT_NOT_TMS'
  ) {
    return DiscrepancyType.STUDENT_IN_EDUSOFT_NOT_TMS;
  }
  if (
    normalized === 'IN_TMS_NOT_EDUSOFT' ||
    normalized === 'STUDENT_IN_TMS_NOT_EDUSOFT'
  ) {
    return DiscrepancyType.STUDENT_IN_TMS_NOT_EDUSOFT;
  }

  // Check if it's a valid enum value
  if (Object.values(DiscrepancyType).includes(type as DiscrepancyType)) {
    return type as DiscrepancyType;
  }

  return undefined;
}

@Controller('verification-discrepancies')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class VerificationDiscrepanciesController {
  constructor(
    private readonly verificationDiscrepanciesService: VerificationDiscrepanciesService,
  ) {}

  @Get()
  async getAll(
    @Query('periodId') periodId?: string,
    @Query('courseType') courseType?: CourseType,
    @Query('status') status?: DiscrepancyStatus,
    @Query('discrepancyType') discrepancyType?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    const pagination = new PaginationDto();
    if (page) pagination.page = parseInt(page, 10);
    if (limit) pagination.limit = parseInt(limit, 10);
    if (sortBy) pagination.sortBy = sortBy;
    if (sortOrder) pagination.sortOrder = sortOrder;

    return this.verificationDiscrepanciesService.findAll(
      {
        periodId,
        courseType,
        status,
        discrepancyType: normalizeDiscrepancyType(discrepancyType),
        search: search || undefined,
      },
      pagination,
    );
  }

  @Get('statistics')
  async getStatistics(@Query('periodId') periodId: string) {
    return this.verificationDiscrepanciesService.getStatistics(periodId);
  }

  @Post('bulk-resolve')
  async bulkResolve(
    @Body() dto: { ids: string[]; resolution: string },
    @CurrentUser() user: User,
  ) {
    return this.verificationDiscrepanciesService.bulkResolve(
      dto.ids,
      dto.resolution,
      user.id,
    );
  }

  @Post('bulk-ignore')
  async bulkIgnore(
    @Body() dto: { ids: string[] },
    @CurrentUser() user: User,
  ) {
    return this.verificationDiscrepanciesService.bulkIgnore(dto.ids, user.id);
  }

  @Post('bulk-action')
  async bulkAction(
    @Body()
    dto: { ids: string[]; action: DiscrepancyAction; resolution?: string },
    @CurrentUser() user: User,
  ) {
    return this.verificationDiscrepanciesService.bulkResolveWithAction(
      dto.ids,
      dto.action,
      dto.resolution,
      user.id,
    );
  }

  @Get('export')
  async exportDiscrepancies(
    @Query('periodId') periodId: string,
    @Query('courseType') courseType?: string,
    @Query('status') status?: string,
    @Res() res?: Response,
  ) {
    const discrepancies =
      await this.verificationDiscrepanciesService.exportDiscrepancies(
        periodId,
        courseType,
        status,
      );

    const header = [
      'Student ID',
      'Student Name',
      'Discrepancy Type',
      'Course Type',
      'Status',
      'Action',
      'Resolution',
      'Resolved By',
      'Resolved At',
      'Created At',
    ].join(',');

    const rows = discrepancies.map((d) =>
      [
        d.studentId,
        `"${(d.studentName || '').replace(/"/g, '""')}"`,
        d.discrepancyType,
        d.courseType,
        d.status,
        d.action || '',
        `"${(d.resolution || '').replace(/"/g, '""')}"`,
        d.resolver?.fullName || '',
        d.resolvedAt ? new Date(d.resolvedAt).toISOString() : '',
        new Date(d.createdAt).toISOString(),
      ].join(','),
    );

    const csv = [header, ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=discrepancies-${periodId}.csv`,
    );
    res.send(csv);
  }

  @Put(':id/resolve')
  async resolve(
    @Param('id') id: string,
    @Body() dto: { resolution: string; action?: DiscrepancyAction },
    @CurrentUser() user: User,
  ) {
    if (dto.action) {
      return this.verificationDiscrepanciesService.resolveWithAction(
        id,
        dto.action,
        dto.resolution,
        user.id,
      );
    }
    return this.verificationDiscrepanciesService.resolve(
      id,
      dto.resolution,
      user.id,
    );
  }

  @Put(':id/ignore')
  async ignore(@Param('id') id: string, @CurrentUser() user: User) {
    return this.verificationDiscrepanciesService.ignore(id, user.id);
  }

  @Put(':id/add-note')
  async addNote(
    @Param('id') id: string,
    @Body() dto: { note: string },
    @CurrentUser() user: User,
  ) {
    return this.verificationDiscrepanciesService.resolveWithAction(
      id,
      DiscrepancyAction.AWAITING_STUDENT,
      dto.note,
      user.id,
    );
  }
}
