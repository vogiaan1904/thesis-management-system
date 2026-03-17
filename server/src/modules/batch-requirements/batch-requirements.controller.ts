import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { BatchRequirementsService } from './batch-requirements.service';
import { CreateBatchRequirementDto } from './dto/create-batch-requirement.dto';
import { CreateBatchYearDto } from './dto/create-batch-year.dto';
import { UpdateBatchRequirementDto } from './dto/update-batch-requirement.dto';
import { FilterBatchRequirementsDto } from './dto/filter-batch-requirements.dto';

@ApiTags('batch-requirements')
@Controller('batch-requirements')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class BatchRequirementsController {
  constructor(
    private readonly batchRequirementsService: BatchRequirementsService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Create a new batch credit requirement',
    description:
      'Admin only. Creates a new credit requirement for a specific batch/major/program combination.',
  })
  @ApiResponse({ status: 201, description: 'Requirement created successfully' })
  @ApiResponse({ status: 409, description: 'Requirement already exists' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  create(@Body() dto: CreateBatchRequirementDto, @Request() req) {
    return this.batchRequirementsService.create(dto, req.user.userId);
  }

  @Post('batch')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Create batch requirements for all majors',
    description:
      'Admin only. Creates credit requirements for all majors (CE, CS, DS, IT, NE) for a given batch year with default values.',
  })
  @ApiResponse({
    status: 201,
    description: 'Requirements created for all majors',
  })
  @ApiResponse({
    status: 409,
    description: 'Requirements already exist for this batch year',
  })
  createBatch(@Body() dto: CreateBatchYearDto, @Request() req) {
    return this.batchRequirementsService.createBatch(
      dto.batchYear,
      req.user.userId,
    );
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'List all batch credit requirements',
    description:
      'Admin only. Retrieves all credit requirements with optional filters.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of batch credit requirements',
  })
  findAll(@Query() filters: FilterBatchRequirementsDto) {
    return this.batchRequirementsService.findAll(filters);
  }

  @Get('lookup')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Lookup credit requirement by batch/major/program',
    description:
      'Admin only. Find a specific requirement using batch year, major, and program codes.',
  })
  @ApiQuery({ name: 'batchYear', type: Number, example: 2020 })
  @ApiQuery({ name: 'major', type: String, example: 'ITITIT' })
  @ApiQuery({ name: 'program', type: String, example: 'CQ' })
  @ApiResponse({ status: 200, description: 'Requirement found' })
  @ApiResponse({ status: 404, description: 'Requirement not found' })
  lookup(
    @Query('batchYear') batchYear: string,
    @Query('major') major: string,
    @Query('program') program: string,
  ) {
    return this.batchRequirementsService.lookup(
      parseInt(batchYear, 10),
      major,
      program,
    );
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get a single batch credit requirement by ID',
    description: 'Admin only. Retrieves a specific requirement by its ID.',
  })
  @ApiResponse({ status: 200, description: 'Requirement found' })
  @ApiResponse({ status: 404, description: 'Requirement not found' })
  findOne(@Param('id') id: string) {
    return this.batchRequirementsService.findOne(id);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update a batch credit requirement',
    description: 'Admin only. Updates an existing credit requirement.',
  })
  @ApiResponse({ status: 200, description: 'Requirement updated successfully' })
  @ApiResponse({ status: 404, description: 'Requirement not found' })
  @ApiResponse({ status: 409, description: 'Conflict with existing requirement' })
  update(@Param('id') id: string, @Body() dto: UpdateBatchRequirementDto) {
    return this.batchRequirementsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Delete a batch credit requirement',
    description: 'Admin only. Removes a credit requirement from the system.',
  })
  @ApiResponse({ status: 200, description: 'Requirement deleted successfully' })
  @ApiResponse({ status: 404, description: 'Requirement not found' })
  remove(@Param('id') id: string) {
    return this.batchRequirementsService.remove(id);
  }
}
