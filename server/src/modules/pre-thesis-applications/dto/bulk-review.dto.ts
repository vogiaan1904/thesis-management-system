import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReviewDecision } from './review-application.dto';

export class BulkReviewDto {
  @ApiProperty({
    description: 'Array of application IDs to review',
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  applicationIds: string[];

  @ApiProperty({
    description: 'Review decision to apply to all',
    enum: ReviewDecision,
  })
  @IsEnum(ReviewDecision)
  @IsNotEmpty()
  decision: ReviewDecision;

  @ApiPropertyOptional({
    description: 'Optional comment for all applications',
  })
  @IsOptional()
  @IsString()
  comment?: string;
}
