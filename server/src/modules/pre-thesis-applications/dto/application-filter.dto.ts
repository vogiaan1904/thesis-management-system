import { IsOptional, IsEnum, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PreThesisApplicationStatus } from '@prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class ApplicationFilterDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: PreThesisApplicationStatus,
  })
  @IsOptional()
  @IsEnum(PreThesisApplicationStatus)
  status?: PreThesisApplicationStatus;

  @ApiPropertyOptional({
    description: 'Filter by period ID',
  })
  @IsOptional()
  @IsString()
  periodId?: string;

  @ApiPropertyOptional({
    description: 'Search by student name, student ID, or topic title',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
