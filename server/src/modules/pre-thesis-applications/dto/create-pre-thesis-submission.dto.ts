import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SubmissionType } from '@prisma/client';
import { Transform } from 'class-transformer';

export class CreatePreThesisSubmissionDto {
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
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  @Min(1)
  @Max(2)
  phase: number;

  @ApiPropertyOptional({
    description: 'Repository URL (for REPOSITORY type)',
    example: 'https://github.com/user/pre-thesis-project',
  })
  @IsOptional()
  @IsUrl()
  repositoryUrl?: string;

  @ApiPropertyOptional({
    description: 'Repository display name (for REPOSITORY type)',
    example: 'Pre-Thesis Project Repository',
  })
  @IsOptional()
  @IsString()
  repositoryName?: string;

  @ApiPropertyOptional({
    description: 'Description of the submission',
    example: 'Phase 1 preliminary report covering research methodology',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
