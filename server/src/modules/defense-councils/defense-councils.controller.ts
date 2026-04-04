import {
  Controller,
  Get,
  Post,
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
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { DefenseCouncilsService } from './defense-councils.service';
import { CreateCouncilDto } from './dto/create-council.dto';
import { AssignThesesDto } from './dto/assign-theses.dto';

@ApiTags('defense-councils')
@Controller('defense-councils')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class DefenseCouncilsController {
  constructor(
    private readonly defenseCouncilsService: DefenseCouncilsService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a defense council with members (Admin)' })
  @ApiResponse({ status: 201, description: 'Council created' })
  create(@Body() dto: CreateCouncilDto) {
    return this.defenseCouncilsService.create(dto);
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List all councils for a period' })
  findByPeriod(@Query('periodId') periodId: string) {
    return this.defenseCouncilsService.findByPeriod(periodId);
  }

  @Get('suggestions')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Suggest council members ranked by domain coverage and workload' })
  suggestCouncilMembers(@Query('periodId') periodId: string) {
    return this.defenseCouncilsService.suggestCouncilMembers(periodId);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Get council with members and assigned theses' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.defenseCouncilsService.findOne(id);
  }

  @Post(':id/assign-theses')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign theses to a defense council' })
  assignTheses(
    @Param('id', ParseUUIDPipe) councilId: string,
    @Body() dto: AssignThesesDto,
  ) {
    return this.defenseCouncilsService.assignTheses(councilId, dto);
  }

  @Delete(':id/theses/:thesisId')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Remove a thesis from a council' })
  removeThesis(
    @Param('id', ParseUUIDPipe) councilId: string,
    @Param('thesisId', ParseUUIDPipe) thesisId: string,
  ) {
    return this.defenseCouncilsService.removeThesis(councilId, thesisId);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a council (only if no grades submitted)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.defenseCouncilsService.remove(id);
  }
}
