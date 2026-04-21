import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ReplaceReviewerDto {
  @ApiProperty({
    description: 'New reviewer user ID to replace the current reviewer',
  })
  @IsUUID()
  newReviewerId: string;
}
