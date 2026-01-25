import {
  Controller,
  Get,
  Post,
  Put,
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
import { Response } from 'express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { createReadStream, existsSync } from 'fs';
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
import { UpdateThesisDto } from './dto/update-thesis.dto';
import { ThesisFilterDto } from './dto/thesis-filter.dto';
import { CreateManualThesisDto } from './dto/create-manual-thesis.dto';
import { UpdateStudentContactDto } from './dto/update-student-contact.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';

// Multer configuration for file uploads
const multerConfig = {
  storage: diskStorage({
    destination: './uploads/thesis',
    filename: (req, file, callback) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      callback(null, `${uniqueSuffix}${extname(file.originalname)}`);
    },
  }),
  fileFilter: (req: any, file: any, callback: any) => {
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

@ApiTags('Thesis')
@ApiBearerAuth()
@Controller('thesis')
export class ThesisController {
  constructor(private readonly thesisService: ThesisService) {}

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
    @Query('semesterId') semesterId?: string,
  ) {
    return this.thesisService.getMyThesis(studentId, semesterId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get thesis by ID' })
  @ApiResponse({ status: 200, description: 'Returns the thesis details' })
  async getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.thesisService.getById(id);
  }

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
        phase: { type: 'integer', enum: [1, 2] },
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
  async getSubmissions(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @Query('phase') phase?: number,
  ) {
    return this.thesisService.getSubmissions(thesisId, phase);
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

  @Patch(':id')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Update thesis notes/title' })
  @ApiResponse({ status: 200, description: 'Thesis updated successfully' })
  async updateThesis(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @CurrentUser('id') studentId: string,
    @Body() dto: UpdateThesisDto,
  ) {
    return this.thesisService.updateThesis(thesisId, studentId, dto);
  }

  @Put(':id/student-contact')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Update student contact information (personal email and phone)' })
  @ApiResponse({ status: 200, description: 'Contact information updated successfully' })
  async updateStudentContact(
    @Param('id', ParseUUIDPipe) thesisId: string,
    @CurrentUser('id') studentId: string,
    @Body() dto: UpdateStudentContactDto,
  ) {
    return this.thesisService.updateStudentContact(thesisId, studentId, dto);
  }

  // ============ FILE DOWNLOAD ============

  @Get('files/:submissionId')
  @ApiOperation({ summary: 'Download a thesis file' })
  @ApiResponse({ status: 200, description: 'File stream' })
  async downloadFile(
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Res() res: Response,
  ) {
    const submission = await this.thesisService.getSubmissions(submissionId);

    // Find the specific submission
    const sub = Array.isArray(submission)
      ? submission.find((s) => s.id === submissionId)
      : null;

    if (!sub || !sub.filePath) {
      return res.status(404).json({ message: 'File not found' });
    }

    const filePath = join(process.cwd(), sub.filePath);

    if (!existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found on server' });
    }

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${sub.fileName}"`,
    );
    res.setHeader('Content-Type', sub.mimeType || 'application/octet-stream');

    const fileStream = createReadStream(filePath);
    fileStream.pipe(res);
  }

  // ============ INSTRUCTOR ENDPOINTS ============

  @Post('create-manual')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Create thesis manually (for THESIS course)' })
  @ApiResponse({ status: 201, description: 'Thesis created successfully with auto-generated registrations' })
  async createManual(
    @Body() dto: CreateManualThesisDto,
    @CurrentUser('id') instructorId: string,
  ) {
    return this.thesisService.createManual(dto, instructorId);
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

  @Post('admin/:id/complete')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Mark thesis as completed' })
  @ApiResponse({ status: 200, description: 'Thesis marked as completed' })
  async markCompleted(@Param('id', ParseUUIDPipe) thesisId: string) {
    return this.thesisService.markCompleted(thesisId);
  }

  @Get('admin/stats')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get thesis statistics for a semester' })
  @ApiResponse({ status: 200, description: 'Returns thesis statistics' })
  async getStats(@Query('semesterId') semesterId: string) {
    return this.thesisService.getStats(semesterId);
  }
}
