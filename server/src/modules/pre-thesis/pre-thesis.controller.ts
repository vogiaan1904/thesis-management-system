import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response, Express } from 'express';
import { memoryStorage } from 'multer';
import { PreThesisService } from './pre-thesis.service';
import { StorageService } from '../../infra/storage/storage.service';
import { CreatePreThesisSubmissionDto } from './dto/create-pre-thesis-submission.dto';
import { AdminPreThesisFilterDto } from './dto/admin-pre-thesis-filter.dto';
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
import { Throttle } from '@nestjs/throttler';

// Multer configuration for pre-thesis file uploads (memory storage — files go to S3, not disk)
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

@ApiTags('pre-thesis')
@Controller('pre-thesis')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class PreThesisController {
  constructor(
    private readonly preThesisService: PreThesisService,
    private readonly storageService: StorageService,
  ) {}

  // ============ STUDENT ENDPOINTS ============

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Get('my')
  @ApiOperation({ summary: "Get student's pre-thesis for current period" })
  @ApiResponse({
    status: 200,
    description: 'Pre-thesis retrieved successfully',
  })
  getMyPreThesis(
    @CurrentUser('id') studentId: string,
    @Query('periodId') periodId?: string,
  ) {
    return this.preThesisService.getMyPreThesis(studentId, periodId);
  }

  // ============ ADMIN ENDPOINTS (before :id routes) ============

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/all')
  @ApiOperation({
    summary: 'Admin: Get all pre-theses with filters and pagination',
  })
  @ApiResponse({
    status: 200,
    description: 'Pre-theses retrieved successfully',
  })
  adminFindAll(@Query() filterDto: AdminPreThesisFilterDto) {
    return this.preThesisService.adminFindAll(filterDto);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/stats')
  @ApiOperation({ summary: 'Admin: Get pre-thesis statistics for a period' })
  @ApiResponse({ status: 200, description: 'Stats retrieved successfully' })
  adminGetStats(@Query('periodId', ParseUUIDPipe) periodId: string) {
    return this.preThesisService.adminGetStats(periodId);
  }

  // ============ GENERAL ENDPOINTS ============

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':id')
  @ApiOperation({ summary: 'Get pre-thesis by ID (ownership-checked)' })
  @ApiResponse({
    status: 200,
    description: 'Pre-thesis retrieved successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to view this pre-thesis',
  })
  getById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string; role: string },
  ) {
    return this.preThesisService.getById(id, user);
  }

  // ============ SUBMISSION ENDPOINTS ============

  @Throttle({ short: { limit: 10, ttl: 60000 } })
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Post(':id/submissions')
  @UseInterceptors(FileInterceptor('file', multerConfig))
  @ApiOperation({
    summary: 'Submit a pre-thesis deliverable (report or repository)',
  })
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
  @ApiResponse({
    status: 400,
    description: 'Invalid submission or deadline passed',
  })
  createSubmission(
    @CurrentUser('id') studentId: string,
    @Param('id', ParseUUIDPipe) preThesisId: string,
    @Body() dto: CreatePreThesisSubmissionDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.preThesisService.createSubmission(
      studentId,
      preThesisId,
      dto,
      file,
    );
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':id/submissions')
  @ApiOperation({
    summary: 'Get all submissions for a pre-thesis (ownership-checked)',
  })
  @ApiResponse({
    status: 200,
    description: 'Submissions retrieved successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to view these submissions',
  })
  getSubmissions(
    @Param('id', ParseUUIDPipe) preThesisId: string,
    @CurrentUser() user: { id: string; role: string },
  ) {
    return this.preThesisService.getSubmissions(preThesisId, user);
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Delete(':id/submissions/:submissionId')
  @ApiOperation({ summary: 'Delete a submission (before deadline)' })
  @ApiResponse({ status: 200, description: 'Submission deleted successfully' })
  deleteSubmission(
    @CurrentUser('id') studentId: string,
    @Param('id', ParseUUIDPipe) preThesisId: string,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
  ) {
    return this.preThesisService.deleteSubmission(
      studentId,
      preThesisId,
      submissionId,
    );
  }

  @Get('files/:submissionId')
  @ApiOperation({ summary: 'Download a pre-thesis submission file' })
  @ApiResponse({ status: 200, description: 'File stream' })
  @ApiResponse({ status: 404, description: 'Submission or file not found' })
  async downloadFile(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Res() res: Response,
  ) {
    const submission =
      await this.preThesisService.getSubmissionById(submissionId);

    if (!submission || !submission.filePath) {
      return res.status(404).json({ message: 'File not found' });
    }

    const stream = await this.storageService.downloadStream(
      this.storageService.BUCKETS.REPORTS,
      submission.filePath,
    );

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${submission.fileName}"`,
    );
    res.setHeader(
      'Content-Type',
      submission.mimeType || 'application/octet-stream',
    );

    stream.pipe(res);
  }

  // ============ INSTRUCTOR ENDPOINTS ============

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Get('instructor/students')
  @ApiOperation({ summary: "Get instructor's pre-thesis students" })
  @ApiResponse({
    status: 200,
    description: 'Pre-theses retrieved successfully',
  })
  getInstructorPreTheses(
    @CurrentUser('id') instructorId: string,
    @Query('periodId') periodId?: string,
  ) {
    return this.preThesisService.getInstructorPreTheses(instructorId, periodId);
  }
}
