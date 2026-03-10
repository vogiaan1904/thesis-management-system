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
import { PeriodsService } from './periods.service';
import {
  CreatePeriodDto,
  UpdatePeriodDto,
  TransitionPeriodDto,
} from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { PeriodStatus as PrismaPeriodStatus } from '@prisma/client';
import { UserRole } from '@/common/constants/status.constants';

@ApiTags('Periods')
@Controller('periods')
export class PeriodsController {
  constructor(private readonly periodsService: PeriodsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new period (Admin only)' })
  @ApiResponse({ status: 201, description: 'Period created successfully' })
  @ApiResponse({ status: 409, description: 'Period code already exists' })
  create(@Body() dto: CreatePeriodDto) {
    return this.periodsService.create(dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all periods with pagination' })
  @ApiQuery({
    name: 'status',
    enum: [
      'PLANNING',
      'REGISTRATION',
      'REVIEW',
      'VERIFICATION',
      'EXECUTION',
      'ARCHIVED',
    ],
    required: false,
  })
  @ApiQuery({
    name: 'includeStats',
    type: 'boolean',
    required: false,
    description: 'Include registration statistics for each period',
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
  @ApiResponse({ status: 200, description: 'Paginated list of periods' })
  findAll(
    @Query('status') status?: PrismaPeriodStatus,
    @Query('includeStats') includeStats?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const withStats = includeStats === 'true';
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit !== undefined ? parseInt(limit, 10) : 10;
    return this.periodsService.findAll(status, withStats, pageNum, limitNum);
  }

  @Get('current')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the current period' })
  @ApiResponse({ status: 200, description: 'Current period or null' })
  findCurrent() {
    return this.periodsService.findCurrent();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get period by ID' })
  @ApiResponse({ status: 200, description: 'Period details' })
  @ApiResponse({ status: 404, description: 'Period not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.periodsService.findOne(id);
  }

  @Get('code/:code')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get period by code (e.g., HK252)' })
  @ApiResponse({ status: 200, description: 'Period details' })
  @ApiResponse({ status: 404, description: 'Period not found' })
  findByCode(@Param('code') code: string) {
    return this.periodsService.findByCode(code);
  }

  @Get(':id/stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get period statistics (Admin only)' })
  @ApiResponse({ status: 200, description: 'Period statistics' })
  getStats(@Param('id', ParseUUIDPipe) id: string) {
    return this.periodsService.getStats(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update period (Admin only)' })
  @ApiResponse({ status: 200, description: 'Period updated' })
  @ApiResponse({ status: 400, description: 'Cannot update completed period' })
  @ApiResponse({ status: 404, description: 'Period not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePeriodDto,
  ) {
    return this.periodsService.update(id, dto);
  }

  @Patch(':id/transition')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Transition period to next status (Admin only)',
  })
  @ApiResponse({ status: 200, description: 'Period transitioned' })
  @ApiResponse({ status: 400, description: 'Invalid transition' })
  transition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransitionPeriodDto,
  ) {
    return this.periodsService.transition(
      id,
      dto.targetStatus as PrismaPeriodStatus,
    );
  }

  @Post(':id/set-current')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set period as current (Admin only)' })
  @ApiResponse({ status: 200, description: 'Period set as current' })
  @ApiResponse({
    status: 400,
    description: 'Cannot set completed period as current',
  })
  setCurrent(@Param('id', ParseUUIDPipe) id: string) {
    return this.periodsService.setCurrent(id);
  }

  @Post(':id/archive')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Archive period (Admin only, only EXECUTION status)',
  })
  @ApiResponse({ status: 200, description: 'Period archived successfully' })
  @ApiResponse({
    status: 400,
    description:
      'Cannot archive period (not in EXECUTION phase or has incomplete theses)',
  })
  @ApiResponse({ status: 404, description: 'Period not found' })
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.periodsService.archive(id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Delete period (Admin only, only PLANNING status)',
  })
  @ApiResponse({ status: 200, description: 'Period deleted' })
  @ApiResponse({ status: 400, description: 'Cannot delete period' })
  delete(@Param('id', ParseUUIDPipe) id: string) {
    return this.periodsService.delete(id);
  }
}
