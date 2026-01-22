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
import { RegistrationFormsService } from './registration-forms.service';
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
import { Response } from 'express';

@ApiTags('registration-forms')
@Controller('registration-forms')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class RegistrationFormsController {
  constructor(
    private readonly registrationFormsService: RegistrationFormsService,
  ) {}

  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Post(':registrationId/student-signature')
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
    @Param('registrationId') registrationId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') studentId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Signature file is required');
    }

    return this.registrationFormsService.uploadStudentSignature(
      registrationId,
      file,
      studentId,
    );
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Post(':registrationId/instructor-signature')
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
    @Param('registrationId') registrationId: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') instructorId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Signature file is required');
    }

    return this.registrationFormsService.uploadInstructorSignature(
      registrationId,
      file,
      instructorId,
    );
  }

  /**
   * Get signature status
   * GET /registration-forms/:registrationId/status
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':registrationId/status')
  @ApiOperation({ summary: 'Get signature status' })
  @ApiResponse({
    status: 200,
    description: 'Registrations signature status retrieved successfully',
  })
  async getStatus(@Param('registrationId') registrationId: string) {
    return this.registrationFormsService.getSignatureStatus(registrationId);
  }

  /**
   * Download form WITHOUT signatures (base form)
   * GET /registration-forms/:registrationId/download/base
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':registrationId/download/base')
  async downloadBaseForm(
    @Param('registrationId') registrationId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { buffer, fileName, mimeType } =
      await this.registrationFormsService.downloadFormWithoutSignatures(
        registrationId,
      );

    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${fileName}"`,
    });

    return new StreamableFile(buffer);
  }

  /**
   * Download form WITH signatures (if available)
   * GET /registration-forms/:registrationId/download/signed
   *
   * Generated on-demand with whatever signatures exist:
   * - No signatures: Same as base
   * - Student only: With student signature
   * - Instructor only: With instructor signature
   * - Both: With both signatures
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.INSTRUCTOR, UserRole.ADMIN)
  @Get(':registrationId/download/signed')
  async downloadSignedForm(
    @Param('registrationId') registrationId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { buffer, fileName, mimeType } =
      await this.registrationFormsService.downloadFormWithSignatures(
        registrationId,
      );

    res.set({
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${fileName}"`,
    });

    return new StreamableFile(buffer);
  }

  /**
   * Delete student signature (for re-signing)
   * DELETE /registration-forms/:registrationId/student-signature
   */
  @UseGuards(RolesGuard)
  @Roles(UserRole.STUDENT)
  @Delete(':registrationId/student-signature')
  async deleteStudentSignature(
    @Param('registrationId') registrationId: string,
    @CurrentUser('id') studentId: string,
  ) {
    await this.registrationFormsService.deleteStudentSignature(
      registrationId,
      studentId,
    );
    return { message: 'Student signature deleted successfully' };
  }

  /**
   * Delete instructor signature (for re-signing)
   * DELETE /registration-forms/:registrationId/instructor-signature
   */
  @Delete(':registrationId/instructor-signature')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  async deleteInstructorSignature(
    @Param('registrationId') registrationId: string,
    @CurrentUser('id') instructorId: string,
  ) {
    await this.registrationFormsService.deleteInstructorSignature(
      registrationId,
      instructorId,
    );
    return { message: 'Instructor signature deleted successfully' };
  }
}
