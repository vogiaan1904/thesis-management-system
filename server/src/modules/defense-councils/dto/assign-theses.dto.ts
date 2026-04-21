import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsArray, ArrayMinSize } from 'class-validator';

export class AssignThesesDto {
  @ApiProperty({ description: 'Array of thesis IDs to assign to this council' })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  thesisIds: string[];
}
