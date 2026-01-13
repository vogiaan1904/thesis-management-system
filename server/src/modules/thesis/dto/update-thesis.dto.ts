import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateThesisDto {
  @ApiPropertyOptional({
    description: 'Custom title for the thesis (if different from topic)',
    example: 'Machine Learning for Medical Image Analysis',
  })
  @IsOptional()
  @IsString()
  customTitle?: string;

  @ApiPropertyOptional({
    description: 'Personal notes for tracking progress',
    example: 'Completed literature review, starting implementation...',
  })
  @IsOptional()
  @IsString()
  notes?: string;
}

