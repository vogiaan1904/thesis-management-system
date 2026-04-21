import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
