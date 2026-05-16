import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class AdminUpdateApplicationDto {
  @ApiProperty({
    description: 'Admin comment on this application',
    example: 'Verified with department records.',
  })
  @IsString()
  @IsNotEmpty()
  adminComment: string;
}
