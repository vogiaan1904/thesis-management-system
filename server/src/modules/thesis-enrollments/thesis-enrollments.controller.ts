import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { ThesisEnrollmentsService } from './thesis-enrollments.service';
import { VerifyEnrollmentDto } from './dto/verify-enrollment.dto';
import { EnrollmentFilterDto } from './dto/enrollment-filter.dto';
import { BatchVerifyDto } from './dto/batch-verify.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('thesis-enrollments')
@Controller('thesis-enrollments')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ThesisEnrollmentsController {
  constructor(
    private readonly enrollmentsService: ThesisEnrollmentsService,
  ) {}

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get()
  @ApiOperation({ summary: 'Get all thesis enrollments (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Enrollments retrieved successfully',
  })
  findAll(@Query() filters: EnrollmentFilterDto) {
    return this.enrollmentsService.findAll(filters);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('period/:periodId')
  @ApiOperation({ summary: 'Get enrollments by period (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Enrollments retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Period not found',
  })
  findByPeriod(@Param('periodId') periodId: string) {
    return this.enrollmentsService.findByPeriod(periodId);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get('thesis/:thesisId')
  @ApiOperation({
    summary: 'Get enrollments for a thesis (Instructor/Admin only)',
  })
  @ApiResponse({
    status: 200,
    description: 'Enrollments retrieved successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to view enrollments for this thesis',
  })
  @ApiResponse({
    status: 404,
    description: 'Thesis not found',
  })
  findByThesis(
    @Param('thesisId') thesisId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: string,
  ) {
    return this.enrollmentsService.findByThesis(thesisId, userId, userRole);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post(':id/verify')
  @ApiOperation({ summary: 'Verify single enrollment (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Enrollment verified successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Enrollment not found',
  })
  verify(
    @Param('id') id: string,
    @Body() dto: VerifyEnrollmentDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.enrollmentsService.verify(id, dto, adminId);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post(':id/revoke')
  @ApiOperation({ summary: 'Revoke a thesis enrollment (Admin only)' })
  @ApiResponse({ status: 200, description: 'Enrollment revoked successfully' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  revoke(
    @Param('id') id: string,
    @Body() dto: { comment?: string },
    @CurrentUser('id') adminId: string,
  ) {
    return this.enrollmentsService.revoke(id, adminId, dto.comment);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('verify-batch')
  @ApiOperation({
    summary: 'Batch verify enrollments from EDUSoft data (Admin only)',
  })
  @ApiResponse({
    status: 200,
    description: 'Batch verification completed',
  })
  @ApiResponse({
    status: 400,
    description:
      'Some enrollments not found or do not belong to the specified period',
  })
  @ApiResponse({
    status: 404,
    description: 'Period not found',
  })
  verifyBatch(
    @Body() dto: BatchVerifyDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.enrollmentsService.verifyBatch(dto, adminId);
  }
}
