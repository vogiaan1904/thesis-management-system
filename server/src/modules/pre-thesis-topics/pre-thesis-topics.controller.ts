import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreatePreThesisTopicDto } from './dto/create-topic.dto';
import { PreThesisTopicFilterDto } from './dto/topic-filter.dto';
import { UpdatePreThesisTopicDto } from './dto/update-topic.dto';
import { AdminTopicFilterDto } from './dto/admin-topic-filter.dto';
import { AdminUpdateTopicDto } from './dto/admin-update-topic.dto';
import { PreThesisTopicsService } from './pre-thesis-topics.service';

@ApiTags('pre-thesis-topics')
@Controller('pre-thesis-topics')
export class PreThesisTopicsController {
  constructor(
    private readonly preThesisTopicsService: PreThesisTopicsService,
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new topic (Instructor only)' })
  @ApiResponse({
    status: 201,
    description: 'Topic created successfully',
  })
  @ApiResponse({
    status: 409,
    description: 'Topic code already exists',
  })
  create(
    @CurrentUser('id') instructorId: string,
    @Body() createTopicDto: CreatePreThesisTopicDto,
  ) {
    return this.preThesisTopicsService.create(instructorId, createTopicDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all topics with filters' })
  @ApiResponse({
    status: 200,
    description: 'Topics retrieved successfully',
  })
  findAll(@Query() filterDto: PreThesisTopicFilterDto) {
    return this.preThesisTopicsService.findAll(filterDto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Get('my-topics')
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get instructor's topics" })
  @ApiResponse({
    status: 200,
    description: 'Instructor topics retrieved successfully',
  })
  findByInstructor(
    @CurrentUser('id') instructorId: string,
    @Query('periodId') periodId?: string,
  ) {
    return this.preThesisTopicsService.findByInstructor(instructorId, periodId);
  }

  // ============ ADMIN ENDPOINTS (before :id routes) ============

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/all')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Admin: Get all topics with filters and pagination',
  })
  @ApiResponse({ status: 200, description: 'Topics retrieved successfully' })
  adminFindAll(@Query() filterDto: AdminTopicFilterDto) {
    return this.preThesisTopicsService.adminFindAll(filterDto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/stats')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin: Get topic statistics for a period' })
  @ApiResponse({ status: 200, description: 'Stats retrieved successfully' })
  adminGetStats(@Query('periodId', ParseUUIDPipe) periodId: string) {
    return this.preThesisTopicsService.adminGetStats(periodId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/:id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin: Update topic (no ownership check)' })
  @ApiResponse({ status: 200, description: 'Topic updated successfully' })
  @ApiResponse({ status: 404, description: 'Topic not found' })
  adminUpdate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminUpdateTopicDto,
  ) {
    return this.preThesisTopicsService.adminUpdate(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/:id/deactivate')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin: Deactivate topic' })
  @ApiResponse({ status: 200, description: 'Topic deactivated successfully' })
  @ApiResponse({ status: 404, description: 'Topic not found' })
  adminDeactivate(@Param('id', ParseUUIDPipe) id: string) {
    return this.preThesisTopicsService.adminDeactivate(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Delete('admin/:id')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Admin: Delete topic (blocked if verified applications exist)',
  })
  @ApiResponse({ status: 200, description: 'Topic deleted successfully' })
  @ApiResponse({
    status: 400,
    description: 'Cannot delete topic with accepted/verified applications',
  })
  @ApiResponse({ status: 404, description: 'Topic not found' })
  adminRemove(@Param('id', ParseUUIDPipe) id: string) {
    return this.preThesisTopicsService.adminRemove(id);
  }

  // ============ PUBLIC / GENERAL ENDPOINTS ============

  @Get(':id')
  @ApiOperation({ summary: 'Get topic by ID' })
  @ApiResponse({
    status: 200,
    description: 'Topic retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Topic not found',
  })
  findOne(@Param('id') id: string) {
    return this.preThesisTopicsService.findOne(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Patch(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update topic (Own topics only)' })
  @ApiResponse({
    status: 200,
    description: 'Topic updated successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'You can only update your own topics',
  })
  @ApiResponse({
    status: 404,
    description: 'Topic not found',
  })
  update(
    @Param('id') id: string,
    @CurrentUser('id') instructorId: string,
    @Body() updateTopicDto: UpdatePreThesisTopicDto,
  ) {
    return this.preThesisTopicsService.update(id, instructorId, updateTopicDto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @Delete(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete topic (Own topics only)' })
  @ApiResponse({
    status: 200,
    description: 'Topic deleted successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'You can only delete your own topics',
  })
  @ApiResponse({
    status: 404,
    description: 'Topic not found',
  })
  remove(@Param('id') id: string, @CurrentUser('id') instructorId: string) {
    return this.preThesisTopicsService.remove(id, instructorId);
  }
}
