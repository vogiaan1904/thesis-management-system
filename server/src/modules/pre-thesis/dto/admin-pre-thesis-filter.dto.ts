import { IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class AdminPreThesisFilterDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Filter by period ID' })
  @IsOptional()
  @IsUUID()
  periodId?: string;

  @ApiPropertyOptional({ description: 'Filter by instructor ID' })
  @IsOptional()
  @IsUUID()
  instructorId?: string;

  @ApiPropertyOptional({
    description: 'Search by student name, student ID, or topic title',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
