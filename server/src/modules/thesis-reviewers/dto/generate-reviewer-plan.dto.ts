import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsOptional,
  IsInt,
  IsNumber,
  IsArray,
  IsString,
  Min,
  Max,
} from 'class-validator';

export class GenerateReviewerPlanDto {
  @ApiProperty({ description: 'Period ID to generate reviewer plan for' })
  @IsUUID()
  periodId: string;

  @ApiPropertyOptional({
    description:
      'Maximum number of reviews per instructor. Default: adaptive (ceil(theses/instructors) + 2)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxReviewLoad?: number;

  @ApiPropertyOptional({
    description:
      'Workload penalty per existing review assignment. Higher values favor less-loaded instructors. Default: 1',
    default: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  balanceWeight?: number;

  @ApiPropertyOptional({
    description:
      'List of instructor IDs allowed as reviewers. If omitted, all active instructors are considered.',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableReviewerIds?: string[];
}
