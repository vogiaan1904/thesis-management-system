import { IsEnum, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ThesisStatus, ThesisEnrollmentStatus } from '@prisma/client';

export class ThesisFilterDto {
  @ApiPropertyOptional({
    description: 'Filter by period ID',
  })
  @IsOptional()
  @IsString()
  periodId?: string;

  @ApiPropertyOptional({
    description: 'Filter by thesis status',
    enum: ThesisStatus,
  })
  @IsOptional()
  @IsEnum(ThesisStatus)
  status?: ThesisStatus;

  @ApiPropertyOptional({
    description: 'Filter by enrollment verification status',
    enum: ThesisEnrollmentStatus,
  })
  @IsOptional()
  @IsEnum(ThesisEnrollmentStatus)
  enrollmentStatus?: ThesisEnrollmentStatus;

  @ApiPropertyOptional({
    description: 'Filter by instructor (supervisor) ID',
  })
  @IsOptional()
  @IsString()
  instructorId?: string;

  @ApiPropertyOptional({
    description: 'Filter by reviewer ID',
  })
  @IsOptional()
  @IsString()
  reviewerId?: string;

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

  @ApiPropertyOptional({
    description: 'Field to sort by',
  })
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiPropertyOptional({
    description: 'Sort order',
    enum: ['asc', 'desc'],
  })
  @IsOptional()
  @IsString()
  sortOrder?: 'asc' | 'desc';

  get skip(): number {
    return ((this.page || 1) - 1) * (this.limit || 10);
  }
}

