import { IsString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateRegistrationDto {
  @ApiPropertyOptional({
    description: 'URL of uploaded transcript',
    example: '/uploads/transcript.pdf',
  })
  @IsOptional()
  @IsString()
  transcriptUrl?: string;

  @ApiPropertyOptional({
    description: 'Motivation letter',
    example: 'I am interested in this topic because...',
  })
  @IsOptional()
  @IsString()
  motivationLetter?: string;
}
