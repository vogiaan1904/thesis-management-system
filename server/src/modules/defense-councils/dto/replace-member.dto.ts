import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ReplaceMemberDto {
  @ApiProperty({
    description: 'New instructor user ID to replace the current member',
  })
  @IsUUID()
  newUserId: string;
}
