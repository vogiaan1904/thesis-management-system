import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { SemestersService } from './semesters.service';
import {
  CreateSemesterDto,
  UpdateSemesterDto,
  TransitionSemesterDto,
} from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { SemesterStatus as PrismaSemesterStatus } from '@prisma/client';
import { UserRole } from '@/common/constants/status.constants';

@ApiTags('Semesters')
@Controller('semesters')
export class SemestersController {
  constructor(private readonly semestersService: SemestersService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.DEPARTMENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new semester (Admin/Department only)' })
  @ApiResponse({ status: 201, description: 'Semester created successfully' })
  @ApiResponse({ status: 409, description: 'Semester code already exists' })
  create(@Body() dto: CreateSemesterDto) {
    return this.semestersService.create(dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all semesters with pagination' })
  @ApiQuery({
    name: 'status',
    enum: ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION', 'EXECUTION'],
    required: false,
  })
  @ApiQuery({
    name: 'includeStats',
    type: 'boolean',
    required: false,
    description: 'Include registration statistics for each semester',
  })
  @ApiQuery({
    name: 'page',
    type: 'number',
    required: false,
    description: 'Page number (1-based), default: 1',
  })
  @ApiQuery({
    name: 'limit',
    type: 'number',
    required: false,
    description:
      'Items per page, default: 10. Use 0 for all items (no pagination)',
  })
  @ApiResponse({ status: 200, description: 'Paginated list of semesters' })
  findAll(
    @Query('status') status?: PrismaSemesterStatus,
    @Query('includeStats') includeStats?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const withStats = includeStats === 'true';
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit !== undefined ? parseInt(limit, 10) : 10;
    return this.semestersService.findAll(status, withStats, pageNum, limitNum);
  }

  @Get('active')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the currently active semester' })
  @ApiResponse({ status: 200, description: 'Active semester or null' })
  findActive() {
    return this.semestersService.findActive();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get semester by ID' })
  @ApiResponse({ status: 200, description: 'Semester details' })
  @ApiResponse({ status: 404, description: 'Semester not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.semestersService.findOne(id);
  }

  @Get('code/:code')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get semester by code (e.g., HK252)' })
  @ApiResponse({ status: 200, description: 'Semester details' })
  @ApiResponse({ status: 404, description: 'Semester not found' })
  findByCode(@Param('code') code: string) {
    return this.semestersService.findByCode(code);
  }

  @Get(':id/stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.DEPARTMENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get semester statistics (Admin/Department only)' })
  @ApiResponse({ status: 200, description: 'Semester statistics' })
  getStats(@Param('id', ParseUUIDPipe) id: string) {
    return this.semestersService.getStats(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.DEPARTMENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update semester (Admin/Department only)' })
  @ApiResponse({ status: 200, description: 'Semester updated' })
  @ApiResponse({ status: 400, description: 'Cannot update completed semester' })
  @ApiResponse({ status: 404, description: 'Semester not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSemesterDto,
  ) {
    return this.semestersService.update(id, dto);
  }

  @Patch(':id/transition')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.DEPARTMENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Transition semester to next status (Admin/Department only)',
  })
  @ApiResponse({ status: 200, description: 'Semester transitioned' })
  @ApiResponse({ status: 400, description: 'Invalid transition' })
  transition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransitionSemesterDto,
  ) {
    return this.semestersService.transition(
      id,
      dto.targetStatus as PrismaSemesterStatus,
    );
  }

  @Post(':id/activate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.DEPARTMENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set semester as active (Admin/Department only)' })
  @ApiResponse({ status: 200, description: 'Semester activated' })
  @ApiResponse({
    status: 400,
    description: 'Cannot activate completed semester',
  })
  activate(@Param('id', ParseUUIDPipe) id: string) {
    return this.semestersService.activate(id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Delete semester (Admin only, only PLANNING status)',
  })
  @ApiResponse({ status: 200, description: 'Semester deleted' })
  @ApiResponse({ status: 400, description: 'Cannot delete semester' })
  delete(@Param('id', ParseUUIDPipe) id: string) {
    return this.semestersService.delete(id);
  }
}
