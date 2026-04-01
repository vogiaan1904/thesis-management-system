import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AssignReviewerDto {
  @ApiProperty({ description: 'Thesis ID' })
  @IsUUID()
  thesisId: string;

  @ApiProperty({ description: 'Reviewer (instructor) user ID' })
  @IsUUID()
  reviewerId: string;
}
