import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  Res,
  ParseUUIDPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response, Express } from 'express';
import { memoryStorage } from 'multer';
import { StorageService } from '../../infra/storage/storage.service';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { ThesisService } from './thesis.service';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { ThesisFilterDto } from './dto/thesis-filter.dto';
import { CreateThesisDto } from './dto/create-thesis.dto';
import { UpdateThesisInfoDto } from './dto/update-thesis-info.dto';
import { VerifyEnrollmentDto } from './dto/verify-enrollment.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';

// Multer configuration for file uploads (memory storage — files go to S3, not disk)
const multerConfig = {
  storage: memoryStorage(),
  fileFilter: (
    req: Express.Request,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
    ];
    const allowedExtensions = /\.(pdf|docx|doc)$/i;
    const mimeOk = allowedMimes.includes(file.mimetype);
    const extOk = allowedExtensions.test(file.originalname);
    if (mimeOk && extOk) {
      callback(null, true);
    } else {
      callback(new Error('Only PDF and DOCX files are allowed'), false);
    }
  },
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max
  },
};

@ApiTags('Thesis')
@ApiBearerAuth()
@Controller('thesis')
export class ThesisController {
  constructor(
    private readonly thesisService: ThesisService,
    private readonly storageService: StorageService,
  ) {}

  // ============ STUDENT ENDPOINTS ============

  @Get('my-thesis')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: "Get current student's thesis" })
  @ApiResponse({
    status: 200,
    description: "Returns the student's active thesis",
  })
  async getMyThesis(
    @CurrentUser('id') studentId: string,
    @Query('periodId') periodId?: string,
  ) {
    return this.thesisService.getMyThesis(studentId, periodId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get thesis by ID' })
  @ApiResponse({ status: 200, description: 'Returns the thesis details' })
  async getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.thesisService.getById(id);
  }

  @Throttle({ short: { limit: 10, ttl: 60000 } })
  @Post(':id/submit')
  @Roles(UserRole.STUDENT)
  @UseInterceptors(FileInterceptor('file', multerConfig))
  @ApiOperation({ summary: 'Submit a deliverable (report or repository)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        type: { type: 'string', enum: ['REPORT', 'REPOSITORY'] },
        repositoryUrl: { type: 'string' },
        repositoryName: { type: 'string' },
        description: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Submission created successfully' })
  async createSubmission(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @CurrentUser('id') studentId: string,
    @Body() dto: CreateSubmissionDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.thesisService.createSubmission(thesisId, studentId, dto, file);
  }

  @Get(':id/submissions')
  @ApiOperation({ summary: 'Get all submissions for a thesis' })
  @ApiResponse({ status: 200, description: 'Returns list of submissions' })
  async getSubmissions(@Param('id', ParseUUIDPipe) thesisId: string) {
    return this.thesisService.getSubmissions(thesisId);
  }

  @Delete(':id/submissions/:submissionId')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Delete a submission (before deadline)' })
  @ApiResponse({ status: 200, description: 'Submission deleted successfully' })
  async deleteSubmission(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @CurrentUser('id') studentId: string,
  ) {
    return this.thesisService.deleteSubmission(
      thesisId,
      submissionId,
      studentId,
    );
  }

  @Patch(':id/info')
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR)
  @ApiOperation({
    summary:
      'Update thesis information (students can update their contact info, instructors can update all fields)',
  })
  @ApiResponse({
    status: 200,
    description: 'Thesis information updated successfully',
  })
  async updateThesisInfo(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Body() dto: UpdateThesisInfoDto,
  ) {
    return this.thesisService.updateThesisInfo(thesisId, userId, userRole, dto);
  }

  // ============ FILE DOWNLOAD ============

  @Get('files/:submissionId')
  @ApiOperation({ summary: 'Download a thesis submission file' })
  @ApiResponse({ status: 200, description: 'File stream' })
  @ApiResponse({ status: 403, description: 'Not authorized' })
  @ApiResponse({ status: 404, description: 'Submission or file not found' })
  async downloadFile(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') userRole: UserRole,
    @Res() res: Response,
  ) {
    const sub = await this.thesisService.getSubmissionById(
      submissionId,
      userId,
      userRole,
    );

    const stream = await this.storageService.downloadStream(
      this.storageService.BUCKETS.REPORTS,
      sub.filePath,
    );

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${sub.fileName}"`,
    );
    res.setHeader('Content-Type', sub.mimeType || 'application/octet-stream');
    stream.pipe(res);
  }

  // ============ INSTRUCTOR ENDPOINTS ============

  @Get('student-lookup/:userId')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Look up a student by their user ID' })
  @ApiResponse({ status: 200, description: 'Student found' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  async lookupStudent(@Param('userId') userId: string) {
    return this.thesisService.lookupStudent(userId);
  }

  @Post()
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Create thesis (instructor creates thesis for students)',
  })
  @ApiResponse({
    status: 201,
    description:
      'Thesis created successfully with auto-generated registrations',
  })
  async createThesis(
    @Body() dto: CreateThesisDto,
    @CurrentUser('id') instructorId: string,
  ) {
    return this.thesisService.createThesis(dto, instructorId);
  }

  @Get('instructor/students')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: "Get all theses for instructor's students" })
  @ApiResponse({ status: 200, description: 'Returns list of theses' })
  async getInstructorStudents(
    @CurrentUser('id') instructorId: string,
    @Query() filterDto: ThesisFilterDto,
  ) {
    return this.thesisService.getInstructorStudents(instructorId, filterDto);
  }

  @Get('instructor/students/:thesisId')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: "Get specific student's thesis details" })
  @ApiResponse({ status: 200, description: 'Returns thesis details' })
  async getStudentThesis(@Param('thesisId', ParseUUIDPipe) thesisId: string) {
    return this.thesisService.getById(thesisId);
  }

  // ============ ADMIN ENDPOINTS ============

  @Get('admin/all')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get all theses (admin)' })
  @ApiResponse({ status: 200, description: 'Returns paginated list of theses' })
  async getAllTheses(@Query() filterDto: ThesisFilterDto) {
    return this.thesisService.getAllTheses(filterDto);
  }

  @Post('admin/bulk-submitted')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk mark theses as submitted to department' })
  @ApiResponse({
    status: 200,
    description: 'Returns succeeded and failed thesis IDs',
  })
  async bulkMarkSubmitted(@Body() dto: { thesisIds: string[] }) {
    return this.thesisService.bulkMarkSubmitted(dto.thesisIds);
  }

  @Post('admin/:id/complete')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Mark thesis as completed' })
  @ApiResponse({ status: 200, description: 'Thesis marked as completed' })
  async markCompleted(@Param('id', ParseUUIDPipe) thesisId: string) {
    return this.thesisService.markCompleted(thesisId);
  }

  @Post('admin/:id/submitted')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Mark thesis as submitted to department' })
  @ApiResponse({ status: 200, description: 'Thesis marked as submitted' })
  async markSubmitted(@Param('id', ParseUUIDPipe) thesisId: string) {
    return this.thesisService.markSubmitted(thesisId);
  }

  @Post('instructor/:id/drop')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Mark thesis as dropped (supervisor only, during progress check)',
  })
  @ApiResponse({ status: 200, description: 'Thesis marked as dropped' })
  async markDropped(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @CurrentUser('id') instructorId: string,
  ) {
    return this.thesisService.markDropped(thesisId, instructorId);
  }

  @Get('admin/stats')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get thesis statistics for a semester' })
  @ApiResponse({ status: 200, description: 'Returns thesis statistics' })
  async getStats(@Query('semesterId') semesterId: string) {
    return this.thesisService.getStats(semesterId);
  }

  // ============ ADMIN ENROLLMENT VERIFICATION ============

  @Patch('admin/:id/info')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Admin update thesis info (Admin only)',
    description:
      'Admin can update thesis info without membership check. Blocked if period is ARCHIVED.',
  })
  @ApiResponse({ status: 200, description: 'Thesis information updated' })
  async adminUpdateThesisInfo(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @Body() dto: UpdateThesisInfoDto,
  ) {
    return this.thesisService.adminUpdateThesisInfo(thesisId, dto);
  }

  @Get('admin/enrollment-stats')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get enrollment verification stats for a period (Admin only)',
  })
  async getEnrollmentStats(@Query('periodId') periodId: string) {
    return this.thesisService.getEnrollmentStats(periodId);
  }

  @Post('admin/bulk-revoke-enrollment')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Bulk revoke thesis enrollments (Admin only). Use force=true if any thesis is in grading/defense.',
  })
  async bulkRevokeEnrollments(
    @Body() dto: { thesisIds: string[]; comment?: string; force?: boolean },
    @CurrentUser('id') adminId: string,
  ) {
    return this.thesisService.bulkRevokeEnrollments(
      dto.thesisIds,
      adminId,
      dto.comment,
      dto.force,
    );
  }

  @Post('admin/:id/verify-enrollment')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Verify a thesis enrollment (Admin only)' })
  async verifyEnrollment(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @Body() dto: VerifyEnrollmentDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.thesisService.verifyEnrollment(thesisId, dto, adminId);
  }

  @Post('admin/:id/revoke-enrollment')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Revoke a thesis enrollment (Admin only). Use force=true if thesis is in grading/defense.',
  })
  async revokeEnrollment(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @Body() dto: { comment?: string; force?: boolean },
    @CurrentUser('id') adminId: string,
  ) {
    return this.thesisService.revokeEnrollment(
      thesisId,
      adminId,
      dto.comment,
      dto.force,
    );
  }
}
