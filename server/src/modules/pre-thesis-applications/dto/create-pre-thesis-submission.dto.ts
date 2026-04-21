import {
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SubmissionType } from '@prisma/client';

export class CreatePreThesisSubmissionDto {
  @ApiProperty({
    description: 'Type of submission',
    enum: SubmissionType,
    example: 'REPORT',
  })
  @IsEnum(SubmissionType)
  type: SubmissionType;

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
    example: 'Preliminary report covering research methodology',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
