import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ThesisTopicRegistrationFormsService } from './thesis-registration-forms.service';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { UserRole } from '@prisma/client';
import { Roles } from '@/common/decorators/roles.decorator';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import type { Response, Express } from 'express';
import { Throttle } from '@nestjs/throttler';

@ApiTags('thesis-registration-forms')
@Controller('thesis-registration-forms')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ThesisRegistrationFormsController {
  constructor(
    private readonly formsService: ThesisTopicRegistrationFormsService,
  ) {}

  /**
   * Upload student signature
   * POST /thesis-registration-forms/:thesisId/student-signature
   */
  @Throttle({ short: { limit: 10, ttl: 60000 } })
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Post(':thesisId/student-signature')
  @ApiOperation({ summary: 'Upload student signature (PNG)' })
  @ApiResponse({ status: 201, description: 'Signature uploaded successfully' })
  @UseInterceptors(
    FileInterceptor('signature', {
      limits: { fileSize: 2 * 1024 * 1024 }, // 2MB max
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.startsWith('image/png')) {
          return cb(
            new BadRequestException('Only PNG images are allowed'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async uploadStudentSignature(
    @Param('thesisId') thesisId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') userId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Signature file is required');
    }

    return this.formsService.uploadStudentSignature(thesisId, file, userId);
  }

  /**
   * Upload instructor signature
   * POST /thesis-registration-forms/:thesisId/instructor-signature
   */
  @Throttle({ short: { limit: 10, ttl: 60000 } })
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Post(':thesisId/instructor-signature')
  @ApiOperation({ summary: 'Upload instructor signature (PNG)' })
  @ApiResponse({ status: 201, description: 'Signature uploaded successfully' })
  @UseInterceptors(
    FileInterceptor('signature', {
      limits: { fileSize: 2 * 1024 * 1024 }, // 2MB max
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.startsWith('image/png')) {
          return cb(
            new BadRequestException('Only PNG images are allowed'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  async uploadInstructorSignature(
    @Param('thesisId') thesisId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') instructorId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Signature file is required');
    }

    return this.formsService.uploadInstructorSignature(
      thesisId,
      file,
      instructorId,
    );
  }

  /**
   * Get signature status
   * GET /thesis-registration-forms/:thesisId/status
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':thesisId/status')
  @ApiOperation({ summary: 'Get signature status for thesis' })
  @ApiResponse({
    status: 200,
    description: 'Signature status retrieved successfully',
  })
  async getStatus(@Param('thesisId') thesisId: string) {
    return this.formsService.getSignatureStatus(thesisId);
  }

  /**
   * Download form WITHOUT signatures (base form)
   * GET /thesis-registration-forms/:thesisId/download/base
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':thesisId/download/base')
  @ApiOperation({
    summary: 'Download thesis registration form without signatures',
  })
  async downloadBaseForm(
    @Param('thesisId') thesisId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { buffer, fileName, mimeType } =
      await this.formsService.downloadFormWithoutSignatures(thesisId);

    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${fileName}"`,
    });

    return new StreamableFile(buffer);
  }

  /**
   * Download form WITH signatures (if available)
   * GET /thesis-registration-forms/:thesisId/download/signed
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':thesisId/download/signed')
  @ApiOperation({
    summary: 'Download thesis registration form with signatures',
  })
  async downloadSignedForm(
    @Param('thesisId') thesisId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { buffer, fileName, mimeType } =
      await this.formsService.downloadFormWithSignatures(thesisId);

    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${fileName}"`,
    });

    return new StreamableFile(buffer);
  }

  /**
   * Delete student signature (for re-signing)
   * DELETE /thesis-registration-forms/:thesisId/student-signature
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Delete(':thesisId/student-signature')
  @ApiOperation({ summary: 'Delete student signature' })
  async deleteStudentSignature(
    @Param('thesisId') thesisId: string,
    @CurrentUser('id') userId: string,
  ) {
    await this.formsService.deleteStudentSignature(thesisId, userId);
    return { message: 'Student signature deleted successfully' };
  }

  /**
   * Delete instructor signature (for re-signing)
   * DELETE /thesis-registration-forms/:thesisId/instructor-signature
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Delete(':thesisId/instructor-signature')
  @ApiOperation({ summary: 'Delete instructor signature' })
  async deleteInstructorSignature(
    @Param('thesisId') thesisId: string,
    @CurrentUser('id') instructorId: string,
  ) {
    await this.formsService.deleteInstructorSignature(thesisId, instructorId);
    return { message: 'Instructor signature deleted successfully' };
  }
}
