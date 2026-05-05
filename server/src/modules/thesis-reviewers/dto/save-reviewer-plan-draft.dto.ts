import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsArray,
  ValidateNested,
  IsOptional,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

class DraftAssignmentDto {
  @ApiProperty()
  @IsUUID()
  thesisId: string;

  @ApiProperty()
  @IsUUID()
  reviewerId: string;
}

class DraftConfigDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  maxReviewLoad?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  @IsUUID(undefined, { each: true })
  availableReviewerIds?: string[];
}

export class SaveReviewerPlanDraftDto {
  @ApiProperty({ description: 'Period ID' })
  @IsUUID()
  periodId: string;

  @ApiProperty({
    description: 'Reviewer assignments (thesis → reviewer mappings)',
    type: [DraftAssignmentDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DraftAssignmentDto)
  assignments: DraftAssignmentDto[];

  @ApiProperty({ description: 'Generation config used', required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => DraftConfigDto)
  config?: DraftConfigDto;
}
