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
import { PreThesisTopicTemplatesService } from './topic-templates.service';
import {
  CreateTemplateDto,
  UpdateTemplateDto,
  CloneTemplateDto,
  CloneBulkDto,
} from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '@prisma/client';
import { UserRole } from '@/common/constants/status.constants';

@ApiTags('Pre-Thesis Topic Templates')
@Controller('pre-thesis-topic-templates')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class PreThesisTopicTemplatesController {
  constructor(
    private readonly templatesService: PreThesisTopicTemplatesService,
  ) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Create a new topic template (Instructor only)' })
  @ApiResponse({ status: 201, description: 'Template created successfully' })
  create(@CurrentUser() user: User, @Body() dto: CreateTemplateDto) {
    return this.templatesService.create(user.id, dto);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Get all templates for current instructor' })
  @ApiQuery({ name: 'includeInactive', type: Boolean, required: false })
  @ApiResponse({ status: 200, description: 'List of templates' })
  findAll(
    @CurrentUser() user: User,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.templatesService.findAllByInstructor(
      user.id,
      includeInactive === 'true',
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get template by ID' })
  @ApiResponse({ status: 200, description: 'Template details' })
  @ApiResponse({ status: 404, description: 'Template not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.templatesService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Update template (Instructor only, own templates)' })
  @ApiResponse({ status: 200, description: 'Template updated' })
  @ApiResponse({
    status: 403,
    description: 'Cannot update other instructor templates',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.templatesService.update(id, user.id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Delete template (Instructor only, own templates)' })
  @ApiResponse({ status: 200, description: 'Template deleted or deactivated' })
  @ApiResponse({
    status: 403,
    description: 'Cannot delete other instructor templates',
  })
  delete(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.templatesService.delete(id, user.id);
  }

  @Post(':id/clone')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Clone template to a period' })
  @ApiResponse({ status: 201, description: 'Topic created from template' })
  @ApiResponse({
    status: 400,
    description: 'Cannot add to non-PLANNING period',
  })
  cloneToPeriod(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
    @Body() dto: CloneTemplateDto,
  ) {
    return this.templatesService.cloneToPeriod(id, user.id, dto);
  }

  @Post('clone-bulk')
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Clone multiple topics to a new period' })
  @ApiResponse({ status: 201, description: 'Topics cloned successfully' })
  cloneBulk(@CurrentUser() user: User, @Body() dto: CloneBulkDto) {
    return this.templatesService.cloneBulkTopics(user.id, dto);
  }
}
