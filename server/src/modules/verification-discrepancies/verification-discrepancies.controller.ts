import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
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
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const pagination = new PaginationDto();
    if (page) pagination.page = parseInt(page, 10);
    if (limit) pagination.limit = parseInt(limit, 10);

    return this.verificationDiscrepanciesService.findAll(
      {
        periodId,
        courseType,
        status,
        discrepancyType: normalizeDiscrepancyType(discrepancyType),
      },
      pagination,
    );
  }

  @Get('statistics')
  async getStatistics(@Query('periodId') periodId: string) {
    return this.verificationDiscrepanciesService.getStatistics(periodId);
  }

  @Put(':id/resolve')
  async resolve(
    @Param('id') id: string,
    @Body() dto: { resolution: string },
    @CurrentUser() user: User,
  ) {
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
}
