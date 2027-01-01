import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { toCsvCell } from '../../common/utils/csv.util';
import { AdminUpdateApplicationDto } from './dto/admin-update-application.dto';
import { ApplicationFilterDto } from './dto/application-filter.dto';
import { ApplyTopicDto } from './dto/apply-topic.dto';
import { BulkReviewDto } from './dto/bulk-review.dto';
import { ReviewApplicationDto } from './dto/review-application.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { PreThesisApplicationsService } from './pre-thesis-applications.service';

@ApiTags('pre-thesis-applications')
@Controller('pre-thesis-applications')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class PreThesisApplicationsController {
  constructor(
    private readonly applicationsService: PreThesisApplicationsService,
  ) {}

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Post('apply')
  @ApiOperation({ summary: 'Apply for a pre-thesis topic (Student only)' })
  @ApiResponse({
    status: 201,
    description: 'Application submitted successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Registration period is closed or topic is full',
  })
  @ApiResponse({
    status: 409,
    description: 'Already applied to this topic',
  })
  applyForTopic(
    @CurrentUser('id') studentId: string,
    @Body() applyDto: ApplyTopicDto,
  ) {
    return this.applicationsService.applyForTopic(studentId, applyDto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Get('student')
  @ApiOperation({ summary: "Get student's pre-thesis applications" })
  @ApiResponse({
    status: 200,
    description: 'Applications retrieved successfully',
  })
  getMyApplications(
    @CurrentUser('id') studentId: string,
    @Query() filterDto: ApplicationFilterDto,
  ) {
    return this.applicationsService.getMyApplications(studentId, filterDto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('export')
  @ApiOperation({
    summary: 'Export pre-thesis applications as CSV (Admin only)',
  })
  @ApiResponse({
    status: 200,
    description: 'CSV file with application data',
  })
  async exportApplications(
    @Query('periodId') periodId: string,
    @Query('status') status: string,
    @Res() res: Response,
  ) {
    const data = await this.applicationsService.exportApplications(
      periodId,
      status as any,
    );

    const header =
      'Student ID,Student Name,Email,Program,Major,Topic,Instructor,Status,Applied At';
    const rows = data.map((app) =>
      [
        app.student.userId,
        app.student.fullName,
        app.student.email,
        app.student.program,
        app.student.major,
        app.topic.title,
        app.topic.instructor.fullName,
        app.status,
        app.createdAt?.toISOString(),
      ]
        .map(toCsvCell)
        .join(','),
    );
    const csv = [header, ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="pre-thesis-applications-${Date.now()}.csv"`,
    );
    res.send('\uFEFF' + csv);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.ADMIN)
  @Delete(':id')
  @ApiOperation({
    summary: 'Withdraw application (Student) or hard-delete (Admin)',
  })
  @ApiResponse({
    status: 200,
    description: 'Application withdrawn/deleted successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized',
  })
  deleteOrWithdrawApplication(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Param('id') id: string,
  ) {
    if (role === UserRole.ADMIN) {
      return this.applicationsService.adminDeleteApplication(id);
    }
    return this.applicationsService.withdrawApplication(userId, id);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Patch(':id')
  @ApiOperation({ summary: 'Update application (Student only)' })
  @ApiResponse({
    status: 200,
    description: 'Application updated successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to update this application',
  })
  updateApplication(
    @CurrentUser('id') studentId: string,
    @Param('id') id: string,
    @Body() updateDto: UpdateApplicationDto,
  ) {
    return this.applicationsService.updateApplication(studentId, id, updateDto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Get('instructor')
  @ApiOperation({
    summary: 'Get applications for instructor (filter by status, period)',
  })
  @ApiResponse({
    status: 200,
    description: 'Applications retrieved successfully',
  })
  getInstructorApplications(
    @CurrentUser('id') instructorId: string,
    @Query() filterDto: ApplicationFilterDto,
  ) {
    return this.applicationsService.getInstructorApplications(
      instructorId,
      filterDto,
    );
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Post('review')
  @ApiOperation({ summary: 'Review application (Instructor only)' })
  @ApiResponse({
    status: 200,
    description: 'Application reviewed successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to review this application',
  })
  reviewApplication(
    @CurrentUser('id') instructorId: string,
    @Body() reviewDto: ReviewApplicationDto,
  ) {
    return this.applicationsService.reviewApplication(instructorId, reviewDto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Post('bulk-review')
  @ApiOperation({ summary: 'Bulk review applications (Instructor only)' })
  @ApiResponse({
    status: 200,
    description: 'Bulk review results with succeeded/failed lists',
  })
  bulkReviewApplications(
    @CurrentUser('id') instructorId: string,
    @Body() bulkReviewDto: BulkReviewDto,
  ) {
    return this.applicationsService.bulkReviewApplications(
      instructorId,
      bulkReviewDto.applicationIds,
      bulkReviewDto.decision as any,
      bulkReviewDto.comment,
    );
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('stats')
  @ApiOperation({
    summary: 'Get application statistics for a period (Admin only)',
  })
  getStats(@Query('periodId') periodId: string) {
    return this.applicationsService.getStats(periodId);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get()
  @ApiOperation({ summary: 'Get all pre-thesis applications (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Applications retrieved successfully',
  })
  getAllApplications(@Query() filterDto: ApplicationFilterDto) {
    return this.applicationsService.getAllApplications(filterDto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/:id')
  @ApiOperation({
    summary: 'Admin update a pre-thesis application (Admin only)',
  })
  @ApiResponse({ status: 200, description: 'Application updated' })
  @ApiResponse({ status: 404, description: 'Application not found' })
  adminUpdateApplication(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminUpdateApplicationDto,
  ) {
    return this.applicationsService.adminUpdateApplication(id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post(':id/revoke')
  @ApiOperation({ summary: 'Revoke a pre-thesis application (Admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Application revoked successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Application cannot be revoked in its current status',
  })
  revokeApplication(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { comment?: string },
  ) {
    return this.applicationsService.revokeApplication(id, body.comment);
  }

  // ============ APPLICATION DETAIL ============

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Get(':id/detail')
  @ApiOperation({
    summary: 'Get application detail with submissions (Student only)',
  })
  @ApiResponse({
    status: 200,
    description: 'Application detail retrieved successfully',
  })
  getApplicationDetail(
    @CurrentUser('id') studentId: string,
    @Param('id', ParseUUIDPipe) applicationId: string,
  ) {
    return this.applicationsService.getApplicationDetail(
      studentId,
      applicationId,
    );
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Get(':id/instructor-detail')
  @ApiOperation({
    summary: 'Get application detail with submissions (Instructor only)',
  })
  @ApiResponse({
    status: 200,
    description: 'Application detail retrieved successfully',
  })
  getApplicationDetailForInstructor(
    @CurrentUser('id') instructorId: string,
    @Param('id', ParseUUIDPipe) applicationId: string,
  ) {
    return this.applicationsService.getApplicationDetailForInstructor(
      instructorId,
      applicationId,
    );
  }
}
