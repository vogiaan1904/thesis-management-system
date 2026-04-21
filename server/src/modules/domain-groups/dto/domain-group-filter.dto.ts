import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class DomainGroupFilterDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Search groups by name (case-insensitive)',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
