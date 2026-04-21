import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsArray,
  ArrayMinSize,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ReviewerAssignmentItemDto {
  @ApiProperty({ description: 'Thesis ID' })
  @IsUUID()
  thesisId: string;

  @ApiProperty({ description: 'Reviewer (instructor) user ID' })
  @IsUUID()
  reviewerId: string;
}

export class ApplyReviewerPlanDto {
  @ApiProperty({ description: 'Period ID' })
  @IsUUID()
  periodId: string;

  @ApiProperty({
    description: 'Array of thesis-reviewer assignments to apply',
    type: [ReviewerAssignmentItemDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReviewerAssignmentItemDto)
  assignments: ReviewerAssignmentItemDto[];
}
