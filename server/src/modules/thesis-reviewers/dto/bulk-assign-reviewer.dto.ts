import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID, ArrayMinSize } from 'class-validator';

export class BulkAssignReviewerDto {
  @ApiProperty({ description: 'Array of thesis IDs to assign reviewer to' })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  thesisIds: string[];

  @ApiProperty({ description: 'Reviewer (instructor) user ID' })
  @IsUUID()
  reviewerId: string;
}
