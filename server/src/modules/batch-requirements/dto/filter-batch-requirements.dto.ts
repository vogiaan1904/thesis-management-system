import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsString, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class FilterBatchRequirementsDto {
  @ApiPropertyOptional({
    description: 'Filter by batch year',
    example: 2020,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2017)
  batchYear?: number;

  @ApiPropertyOptional({
    description: 'Filter by major code',
    example: 'ITITIT',
  })
  @IsOptional()
  @IsString()
  major?: string;

  @ApiPropertyOptional({
    description: 'Filter by program code',
    example: 'CQ',
  })
  @IsOptional()
  @IsString()
  program?: string;
}
