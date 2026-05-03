import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class SaveReviewerPlanDraftDto {
  @ApiProperty({ description: 'Period ID' })
  @IsUUID()
  periodId: string;

  @ApiProperty({ description: 'Full reviewer plan payload (ReviewerPlan object)' })
  @IsNotEmpty()
  data: Record<string, unknown>;

  @ApiProperty({ description: 'Generation config used (GenerateReviewerPlanDto fields)' })
  @IsNotEmpty()
  config: Record<string, unknown>;
}
