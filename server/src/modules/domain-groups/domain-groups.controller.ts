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
import { DomainGroupsService } from './domain-groups.service';
import { CreateDomainGroupDto } from './dto/create-domain-group.dto';
import { UpdateDomainGroupDto } from './dto/update-domain-group.dto';
import { DomainGroupFilterDto } from './dto/domain-group-filter.dto';
import { ManageGroupDomainsDto } from './dto/manage-group-domains.dto';

@ApiTags('domain-groups')
@Controller('domain-groups')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class DomainGroupsController {
  constructor(private readonly domainGroupsService: DomainGroupsService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a domain group' })
  @ApiResponse({ status: 201, description: 'Domain group created' })
  @ApiResponse({ status: 409, description: 'Group name already exists' })
  create(@Body() dto: CreateDomainGroupDto) {
    return this.domainGroupsService.create(dto);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.STUDENT)
  @ApiOperation({ summary: 'List domain groups (paginated)' })
  findAll(@Query() filterDto: DomainGroupFilterDto) {
    return this.domainGroupsService.findAll(filterDto);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get domain group with member domains' })
  findOne(@Param('id') id: string) {
    return this.domainGroupsService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a domain group (Admin only)' })
  update(@Param('id') id: string, @Body() dto: UpdateDomainGroupDto) {
    return this.domainGroupsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a domain group (Admin only)' })
  remove(@Param('id') id: string) {
    return this.domainGroupsService.remove(id);
  }

  @Post(':id/domains')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Add domains to a group' })
  addDomains(@Param('id') id: string, @Body() dto: ManageGroupDomainsDto) {
    return this.domainGroupsService.addDomains(id, dto.domainIds);
  }

  @Delete(':id/domains')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Remove domains from a group' })
  removeDomains(@Param('id') id: string, @Body() dto: ManageGroupDomainsDto) {
    return this.domainGroupsService.removeDomains(id, dto.domainIds);
  }
}
