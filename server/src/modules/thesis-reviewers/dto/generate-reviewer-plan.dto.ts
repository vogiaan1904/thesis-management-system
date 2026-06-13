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
      'Load penalty per assignment in the min-cost max-flow objective, applied as an increasing (convex) marginal cost so higher values spread assignments toward less-loaded instructors. Default: 1',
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
