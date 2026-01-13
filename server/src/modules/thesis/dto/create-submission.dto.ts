import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SubmissionType } from '@prisma/client';

export class CreateSubmissionDto {
  @ApiProperty({
    description: 'Type of submission',
    enum: SubmissionType,
    example: 'REPORT',
  })
  @IsEnum(SubmissionType)
  type: SubmissionType;

  @ApiProperty({
    description: 'Phase number (1 for preliminary, 2 for final)',
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2)
  phase: number;

  @ApiPropertyOptional({
    description: 'Repository URL (for REPOSITORY type)',
    example: 'https://github.com/user/thesis-project',
  })
  @IsOptional()
  @IsUrl()
  repositoryUrl?: string;

  @ApiPropertyOptional({
    description: 'Repository display name (for REPOSITORY type)',
    example: 'Thesis Project Repository',
  })
  @IsOptional()
  @IsString()
  repositoryName?: string;

  @ApiPropertyOptional({
    description: 'Description of the submission',
    example: 'Phase 1 preliminary report covering chapters 1-3',
  })
  @IsOptional()
  @IsString()
  description?: string;
}

