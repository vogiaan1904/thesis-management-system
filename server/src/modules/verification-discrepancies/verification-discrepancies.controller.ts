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
import { UserRole, User } from '@prisma/client';
import { VerificationDiscrepanciesService } from './verification-discrepancies.service';

@Controller('verification-discrepancies')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class VerificationDiscrepanciesController {
  constructor(
    private readonly verificationDiscrepanciesService: VerificationDiscrepanciesService,
  ) {}

  @Get()
  async getAll(@Query() filters: any) {
    return this.verificationDiscrepanciesService.findAll(filters);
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
