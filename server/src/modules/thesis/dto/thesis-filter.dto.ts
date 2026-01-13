import { IsEnum, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ThesisStatus } from '@prisma/client';

export class ThesisFilterDto {
  @ApiPropertyOptional({
    description: 'Filter by semester ID',
  })
  @IsOptional()
  @IsString()
  semesterId?: string;

  @ApiPropertyOptional({
    description: 'Filter by thesis status',
    enum: ThesisStatus,
  })
  @IsOptional()
  @IsEnum(ThesisStatus)
  status?: ThesisStatus;

  @ApiPropertyOptional({
    description: 'Search by student name or topic title',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Page number',
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page',
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;

  get skip(): number {
    return ((this.page || 1) - 1) * (this.limit || 10);
  }
}

