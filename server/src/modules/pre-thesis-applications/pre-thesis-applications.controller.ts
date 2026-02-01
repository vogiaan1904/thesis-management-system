import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import { PreThesisApplicationsService } from './pre-thesis-applications.service';
import { ApplyTopicDto } from './dto/apply-topic.dto';
import { ReviewApplicationDto } from './dto/review-application.dto';
import { ApplicationFilterDto } from './dto/application-filter.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';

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
  @Get('my-applications')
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
  @Roles(UserRole.STUDENT)
  @Delete(':id')
  @ApiOperation({ summary: 'Withdraw application (Student only)' })
  @ApiResponse({
    status: 200,
    description: 'Application withdrawn successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to withdraw this application',
  })
  withdrawApplication(
    @CurrentUser('id') studentId: string,
    @Param('id') id: string,
  ) {
    return this.applicationsService.withdrawApplication(studentId, id);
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
    return this.applicationsService.updateApplication(
      studentId,
      id,
      updateDto,
    );
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Get('pending-reviews')
  @ApiOperation({
    summary: 'Get pending applications for review (Instructor only)',
  })
  @ApiResponse({
    status: 200,
    description: 'Pending applications retrieved successfully',
  })
  getPendingReviews(@CurrentUser('id') instructorId: string) {
    return this.applicationsService.getPendingReviews(instructorId);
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
  @Get('my-students')
  @ApiOperation({ summary: 'Get accepted students (Instructor only)' })
  @ApiResponse({
    status: 200,
    description: 'Accepted students retrieved successfully',
  })
  getMyStudents(@CurrentUser('id') instructorId: string) {
    return this.applicationsService.getMyStudents(instructorId);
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
}
