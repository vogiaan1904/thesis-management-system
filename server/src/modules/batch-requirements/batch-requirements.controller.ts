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
  Request,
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
    summary: 'Create a single batch credit requirement',
    description:
      'Admin only. Creates a credit requirement for a specific batch year and major.',
  })
  @ApiResponse({
    status: 201,
    description: 'Requirement created successfully',
  })
  @ApiResponse({
    status: 409,
    description: 'Requirement already exists for this batch year and major',
  })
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

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update a batch credit requirement',
    description: 'Admin only. Updates an existing credit requirement.',
  })
  @ApiResponse({ status: 200, description: 'Requirement updated successfully' })
  @ApiResponse({ status: 404, description: 'Requirement not found' })
  update(@Param('id') id: string, @Body() dto: UpdateBatchRequirementDto) {
    return this.batchRequirementsService.update(id, dto);
  }

  @Delete('batch/:year')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Delete all requirements for a batch year',
    description:
      'Admin only. Removes all credit requirements for a given batch year.',
  })
  @ApiResponse({
    status: 200,
    description: 'All requirements for the batch year deleted',
  })
  @ApiResponse({ status: 404, description: 'No requirements found for year' })
  removeBatch(@Param('year') year: string) {
    return this.batchRequirementsService.removeBatch(parseInt(year, 10));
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
