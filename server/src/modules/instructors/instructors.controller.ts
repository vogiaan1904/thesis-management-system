import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  UseGuards,
} from '@nestjs/common';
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

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'List all instructors with domains and workload (Admin only)',
  })
  findAll() {
    return this.instructorsService.findAll();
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
}
