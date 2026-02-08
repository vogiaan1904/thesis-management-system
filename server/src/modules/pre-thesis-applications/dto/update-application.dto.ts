import { IsString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateApplicationDto {
  @ApiPropertyOptional({
    description: 'Motivation letter',
    example: 'I am interested in this topic because...',
  })
  @IsOptional()
  @IsString()
  motivationLetter?: string;
}
