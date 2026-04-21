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
  Req,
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
import { DomainsService } from './domains.service';
import { CreateDomainDto } from './dto/create-domain.dto';
import { UpdateDomainDto } from './dto/update-domain.dto';
import { DomainFilterDto } from './dto/domain-filter.dto';
import { RequestDomainDto } from './dto/request-domain.dto';

@ApiTags('domains')
@Controller('domains')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class DomainsController {
  constructor(private readonly domainsService: DomainsService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a research domain (Admin only)' })
  @ApiResponse({ status: 201, description: 'Domain created' })
  @ApiResponse({ status: 409, description: 'Domain name already exists' })
  create(@Body() dto: CreateDomainDto) {
    return this.domainsService.create(dto);
  }

  @Post('request')
  @Roles(UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Request a new domain (Instructor only)' })
  @ApiResponse({ status: 201, description: 'Domain request submitted' })
  @ApiResponse({ status: 409, description: 'Domain already exists' })
  requestDomain(@Body() dto: RequestDomainDto, @Req() req: any) {
    return this.domainsService.requestDomain(dto, req.user.id);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.STUDENT)
  @ApiOperation({ summary: 'List research domains (paginated)' })
  findAll(@Query() filterDto: DomainFilterDto) {
    return this.domainsService.findAll(filterDto);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get domain with assigned instructors' })
  findOne(@Param('id') id: string) {
    return this.domainsService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a domain (Admin only)' })
  update(@Param('id') id: string, @Body() dto: UpdateDomainDto) {
    return this.domainsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Deactivate a domain (soft delete, Admin only)' })
  remove(@Param('id') id: string) {
    return this.domainsService.remove(id);
  }
}
