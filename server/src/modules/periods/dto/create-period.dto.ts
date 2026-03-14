import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsBoolean,
  IsInt,
  Min,
  Max,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePeriodDto {
  @ApiProperty({
    description: 'Period code (e.g., HK12526, HK12526)',
    example: 'HK12526',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^HK\d{5}$/, {
    message: 'Code must be in format HKxxxxx (e.g., HK12526)',
  })
  code: string;

  @ApiProperty({
    description: 'Period name',
    example: 'Semester 1',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Academic year',
    example: '2024-2025',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{4}$/, {
    message: 'Academic year must be in format YYYY-YYYY',
  })
  academicYear: string;

  @ApiPropertyOptional({
    description: 'Planning phase start date',
    example: '2025-01-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  planningStartDate?: string;

  @ApiPropertyOptional({
    description: 'Planning phase end date',
    example: '2025-01-15T23:59:59.000Z',
  })
  @IsOptional()
  @IsDateString()
  planningEndDate?: string;

  @ApiPropertyOptional({
    description: 'Registration period start date',
    example: '2025-02-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  registrationStartDate?: string;

  @ApiPropertyOptional({
    description: 'Registration period end date',
    example: '2025-02-14T23:59:59.000Z',
  })
  @IsOptional()
  @IsDateString()
  registrationEndDate?: string;

  @ApiPropertyOptional({
    description: 'Review deadline for instructors',
    example: '2025-02-21T23:59:59.000Z',
  })
  @IsOptional()
  @IsDateString()
  reviewDeadline?: string;

  @ApiPropertyOptional({
    description: 'Verification date',
    example: '2025-02-28T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  verificationDate?: string;

  @ApiPropertyOptional({
    description: 'Phase 1 (Preliminary Report) deadline',
    example: '2025-04-15T23:59:59.000Z',
  })
  @IsOptional()
  @IsDateString()
  phase1Deadline?: string;

  @ApiPropertyOptional({
    description: 'Phase 2 (Final Report) deadline',
    example: '2025-06-15T23:59:59.000Z',
  })
  @IsOptional()
  @IsDateString()
  phase2Deadline?: string;

  @ApiPropertyOptional({
    description: 'Maximum applications per student for this period',
    example: 3,
    default: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  maxApplicationsPerStudent?: number;

  @ApiPropertyOptional({
    description: 'Enable automatic phase transitions when deadlines pass',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  autoTransition?: boolean;
}
