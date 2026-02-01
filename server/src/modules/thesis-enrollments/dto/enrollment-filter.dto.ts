import { IsOptional, IsEnum, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ThesisEnrollmentStatus } from '@prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class EnrollmentFilterDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filter by period ID',
  })
  @IsOptional()
  @IsString()
  periodId?: string;

  @ApiPropertyOptional({
    description: 'Filter by enrollment status',
    enum: ThesisEnrollmentStatus,
  })
  @IsOptional()
  @IsEnum(ThesisEnrollmentStatus)
  status?: ThesisEnrollmentStatus;

  @ApiPropertyOptional({
    description: 'Filter by student ID (User.id)',
  })
  @IsOptional()
  @IsString()
  studentId?: string;
}
