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
import { PreThesisApplicationFormsService } from './pre-thesis-application-forms.service';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Response } from 'express';

@ApiTags('pre-thesis-application-forms')
@Controller('pre-thesis-application-forms')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class PreThesisApplicationFormsController {
  constructor(
    private readonly preThesisApplicationFormsService: PreThesisApplicationFormsService,
  ) {}

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Post(':applicationId/student-signature')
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
    @Param('applicationId') applicationId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') studentId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Signature file is required');
    }

    return this.preThesisApplicationFormsService.uploadStudentSignature(
      applicationId,
      file,
      studentId,
    );
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Post(':applicationId/instructor-signature')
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
    @Param('applicationId') applicationId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') instructorId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Signature file is required');
    }

    return this.preThesisApplicationFormsService.uploadInstructorSignature(
      applicationId,
      file,
      instructorId,
    );
  }

  /**
   * Get signature status
   * GET /pre-thesis-application-forms/:applicationId/status
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':applicationId/status')
  @ApiOperation({ summary: 'Get signature status' })
  @ApiResponse({
    status: 200,
    description: 'Application signature status retrieved successfully',
  })
  async getStatus(@Param('applicationId') applicationId: string) {
    return this.preThesisApplicationFormsService.getSignatureStatus(
      applicationId,
    );
  }

  /**
   * Download form WITHOUT signatures (base form)
   * GET /pre-thesis-application-forms/:applicationId/download/base
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':applicationId/download/base')
  async downloadBaseForm(
    @Param('applicationId') applicationId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { buffer, fileName, mimeType } =
      await this.preThesisApplicationFormsService.downloadFormWithoutSignatures(
        applicationId,
      );

    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${fileName}"`,
    });

    return new StreamableFile(buffer);
  }

  /**
   * Download form WITH signatures (if available)
   * GET /pre-thesis-application-forms/:applicationId/download/signed
   *
   * Generated on-demand with whatever signatures exist:
   * - No signatures: Same as base
   * - Student only: With student signature
   * - Instructor only: With instructor signature
   * - Both: With both signatures
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':applicationId/download/signed')
  async downloadSignedForm(
    @Param('applicationId') applicationId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { buffer, fileName, mimeType } =
      await this.preThesisApplicationFormsService.downloadFormWithSignatures(
        applicationId,
      );

    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${fileName}"`,
    });

    return new StreamableFile(buffer);
  }

  /**
   * Delete student signature (for re-signing)
   * DELETE /pre-thesis-application-forms/:applicationId/student-signature
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Delete(':applicationId/student-signature')
  async deleteStudentSignature(
    @Param('applicationId') applicationId: string,
    @CurrentUser('id') studentId: string,
  ) {
    await this.preThesisApplicationFormsService.deleteStudentSignature(
      applicationId,
      studentId,
    );
    return { message: 'Student signature deleted successfully' };
  }

  /**
   * Delete instructor signature (for re-signing)
   * DELETE /pre-thesis-application-forms/:applicationId/instructor-signature
   */
  @Delete(':applicationId/instructor-signature')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  async deleteInstructorSignature(
    @Param('applicationId') applicationId: string,
    @CurrentUser('id') instructorId: string,
  ) {
    await this.preThesisApplicationFormsService.deleteInstructorSignature(
      applicationId,
      instructorId,
    );
    return { message: 'Instructor signature deleted successfully' };
  }
}
