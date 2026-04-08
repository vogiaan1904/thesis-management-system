import {
  Controller,
  Get,
  Post,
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
  @ApiOperation({ summary: 'Bulk assign a single reviewer to multiple theses (Admin only)' })
  @ApiResponse({ status: 201, description: 'Bulk assignment result with succeeded/failed arrays' })
  bulkAssign(
    @Body() dto: BulkAssignReviewerDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.thesisReviewersService.bulkAssignReviewer(dto, adminId);
  }

  @Get('bulk-suggestions')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get reviewer suggestions for multiple theses (union of domains)' })
  bulkSuggestReviewers(@Query('thesisIds') thesisIds: string) {
    const ids = thesisIds.split(',').filter(Boolean);
    return this.thesisReviewersService.suggestReviewersForMultiple(ids);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign a reviewer to a thesis (Admin only)' })
  @ApiResponse({ status: 201, description: 'Reviewer assigned' })
  @ApiResponse({ status: 409, description: 'Thesis already has a reviewer' })
  assign(
    @Body() dto: AssignReviewerDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.thesisReviewersService.assignReviewer(dto, adminId);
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
}
