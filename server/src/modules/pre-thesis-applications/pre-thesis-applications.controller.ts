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
  UseInterceptors,
  UploadedFile,
  Res,
  ParseUUIDPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { createReadStream, existsSync } from 'fs';
import { PreThesisApplicationsService } from './pre-thesis-applications.service';
import { ApplyTopicDto } from './dto/apply-topic.dto';
import { ReviewApplicationDto } from './dto/review-application.dto';
import { ApplicationFilterDto } from './dto/application-filter.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { CreatePreThesisSubmissionDto } from './dto/create-pre-thesis-submission.dto';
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
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';

// Multer configuration for pre-thesis file uploads
const multerConfig = {
  storage: diskStorage({
    destination: './uploads/pre-thesis',
    filename: (req, file, callback) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      callback(null, `${uniqueSuffix}${extname(file.originalname)}`);
    },
  }),
  fileFilter: (req: Express.Request, file: Express.Multer.File, callback: (error: Error | null, acceptFile: boolean) => void) => {
    // Only allow PDF and DOCX
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
    ];
    if (allowedMimes.includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new Error('Only PDF and DOCX files are allowed'), false);
    }
  },
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max
  },
};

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
  @ApiOperation({ summary: 'Export pre-thesis applications as CSV (Admin only)' })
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
    const rows = data.map(
      (app) =>
        `"${app.student.userId}","${app.student.fullName}","${app.student.email}","${app.student.program ?? ''}","${app.student.major ?? ''}","${app.topic.title}","${app.topic.instructor.fullName}","${app.status}","${app.createdAt?.toISOString() ?? ''}"`,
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
  @Get('instructor/students')
  @ApiOperation({
    summary: 'Get instructor pre-thesis students (accepted/verified with submissions)',
  })
  @ApiResponse({
    status: 200,
    description: 'Pre-thesis students retrieved successfully',
  })
  getInstructorPreThesisStudents(
    @CurrentUser('id') instructorId: string,
    @Query() filterDto: ApplicationFilterDto,
  ) {
    return this.applicationsService.getInstructorPreThesisStudents(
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
  @Roles(UserRole.ADMIN)
  @Get('stats')
  @ApiOperation({ summary: 'Get application statistics for a period (Admin only)' })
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
  @ApiOperation({ summary: 'Get application detail with submissions (Student only)' })
  @ApiResponse({
    status: 200,
    description: 'Application detail retrieved successfully',
  })
  getApplicationDetail(
    @CurrentUser('id') studentId: string,
    @Param('id', ParseUUIDPipe) applicationId: string,
  ) {
    return this.applicationsService.getApplicationDetail(studentId, applicationId);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Get(':id/instructor-detail')
  @ApiOperation({ summary: 'Get application detail with submissions (Instructor only)' })
  @ApiResponse({
    status: 200,
    description: 'Application detail retrieved successfully',
  })
  getApplicationDetailForInstructor(
    @CurrentUser('id') instructorId: string,
    @Param('id', ParseUUIDPipe) applicationId: string,
  ) {
    return this.applicationsService.getApplicationDetailForInstructor(instructorId, applicationId);
  }

  // ============ SUBMISSION ENDPOINTS ============

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Post(':id/submissions')
  @UseInterceptors(FileInterceptor('file', multerConfig))
  @ApiOperation({ summary: 'Submit a pre-thesis deliverable (report or repository)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        type: { type: 'string', enum: ['REPORT', 'REPOSITORY'] },
        phase: { type: 'integer', enum: [1, 2] },
        repositoryUrl: { type: 'string' },
        repositoryName: { type: 'string' },
        description: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Submission created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid submission or deadline passed',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized or application not in correct status',
  })
  createSubmission(
    @CurrentUser('id') studentId: string,
    @Param('id', ParseUUIDPipe) applicationId: string,
    @Body() dto: CreatePreThesisSubmissionDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.applicationsService.createSubmission(studentId, applicationId, dto, file);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':id/submissions')
  @ApiOperation({ summary: 'Get all submissions for an application' })
  @ApiResponse({
    status: 200,
    description: 'Submissions retrieved successfully',
  })
  getSubmissions(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Param('id', ParseUUIDPipe) applicationId: string,
    @Query('phase') phase?: number,
  ) {
    return this.applicationsService.getSubmissions(userId, userRole, applicationId, phase);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Delete(':id/submissions/:submissionId')
  @ApiOperation({ summary: 'Delete a submission (before deadline)' })
  @ApiResponse({
    status: 200,
    description: 'Submission deleted successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized or deadline passed',
  })
  deleteSubmission(
    @CurrentUser('id') studentId: string,
    @Param('id', ParseUUIDPipe) applicationId: string,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
  ) {
    return this.applicationsService.deleteSubmission(studentId, applicationId, submissionId);
  }

  @Get('files/:submissionId')
  @ApiOperation({ summary: 'Download a pre-thesis submission file' })
  @ApiResponse({ status: 200, description: 'File stream' })
  async downloadFile(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Res() res: Response,
  ) {
    const submission = await this.applicationsService.getSubmissionById(submissionId);

    if (!submission || !submission.filePath) {
      return res.status(404).json({ message: 'File not found' });
    }

    const filePath = join(process.cwd(), submission.filePath);

    if (!existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found on server' });
    }

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${submission.fileName}"`,
    );
    res.setHeader('Content-Type', submission.mimeType || 'application/octet-stream');

    const fileStream = createReadStream(filePath);
    fileStream.pipe(res);
  }
}
