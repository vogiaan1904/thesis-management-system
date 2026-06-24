import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response, Express } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import { InstructorsService } from './instructors.service';
import { PreRegisterInstructorDto } from './dto/pre-register-instructor.dto';
import { UpdateInstructorProfileDto } from './dto/update-instructor-profile.dto';
import { AdminUpdateInstructorDto } from './dto/admin-update-instructor.dto';
import { Throttle } from '@nestjs/throttler';

@ApiTags('instructors')
@Controller('instructors')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class InstructorsController {
  constructor(private readonly instructorsService: InstructorsService) {}

  @Post('pre-register')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Pre-register an instructor by email (Admin only)',
    description:
      'Creates an instructor account. When they sign in via OAuth, the email match auto-links their Microsoft account.',
  })
  @ApiResponse({ status: 201, description: 'Instructor pre-registered' })
  @ApiResponse({ status: 409, description: 'Email or userId already exists' })
  preRegister(@Body() dto: PreRegisterInstructorDto) {
    return this.instructorsService.preRegister(dto);
  }

  @Patch('admin/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update an instructor profile (Admin only)',
    description:
      'Admin can update fullName, email, academicTitle, and domains for any instructor.',
  })
  @ApiResponse({ status: 200, description: 'Instructor updated' })
  @ApiResponse({ status: 404, description: 'Instructor not found' })
  @ApiResponse({ status: 409, description: 'Email already in use' })
  adminUpdateInstructor(
    @Param('id', ParseUUIDPipe) instructorId: string,
    @Body() dto: AdminUpdateInstructorDto,
  ) {
    return this.instructorsService.adminUpdateInstructor(instructorId, dto);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'List all instructors with domains and workload (Admin only)',
    description:
      'When periodId is provided, the _count fields (thesesAsInstructor, reviewerAssignments, councilMemberships) are scoped to that period. Without periodId, counts are lifetime totals across all periods. Use search to filter by name or email.',
  })
  findAll(
    @Query('periodId') periodId?: string,
    @Query('search') search?: string,
  ) {
    return this.instructorsService.findAll(periodId, search);
  }

  @Get('profile')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Get own instructor profile with domains',
  })
  getProfile(@CurrentUser('id') userId: string) {
    return this.instructorsService.getProfile(userId);
  }

  @Patch('profile')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({
    summary: 'Update own instructor profile (academic title, domains)',
  })
  updateProfile(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateInstructorProfileDto,
  ) {
    return this.instructorsService.updateProfile(userId, dto);
  }

  @Throttle({ short: { limit: 10, ttl: 60000 } })
  @Post('saved-signature')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Save a default signature for reuse (PNG)' })
  @ApiResponse({ status: 201, description: 'Signature saved' })
  @UseInterceptors(
    FileInterceptor('signature', {
      limits: { fileSize: 2 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.startsWith('image/png')) {
          cb(new BadRequestException('Only PNG images are allowed'), false);
        } else {
          cb(null, true);
        }
      },
    }),
  )
  async saveSignature(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser('id') userId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Signature file is required');
    }
    await this.instructorsService.saveSignature(userId, file);
    return { message: 'Signature saved' };
  }

  @Get('saved-signature')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Get saved default signature (PNG image)' })
  @ApiResponse({ status: 200, description: 'Returns PNG image' })
  @ApiResponse({ status: 204, description: 'No saved signature exists' })
  async getSavedSignature(
    @CurrentUser('id') userId: string,
    @Res() res: Response,
  ) {
    const buffer = await this.instructorsService.getSavedSignature(userId);
    if (!buffer) {
      res.status(204).send();
      return;
    }
    res.set({
      'Content-Type': 'image/png',
      'Content-Length': buffer.length.toString(),
      'Cache-Control': 'no-cache',
    });
    res.send(buffer);
  }

  @Delete('saved-signature')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Delete saved default signature' })
  async deleteSavedSignature(@CurrentUser('id') userId: string) {
    await this.instructorsService.deleteSavedSignature(userId);
    return { message: 'Saved signature deleted' };
  }
}
