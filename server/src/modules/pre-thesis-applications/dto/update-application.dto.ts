import { IsString, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateApplicationDto {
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

  @ApiPropertyOptional({
    description: 'Thesis title',
    example: 'Smart Agriculture IoT Monitoring System',
  })
  @IsOptional()
  @IsString()
  thesisTitle?: string;

  @ApiPropertyOptional({
    description: 'Thesis goals',
    example: 'Develop an IoT-based monitoring system...',
  })
  @IsOptional()
  @IsString()
  thesisGoals?: string;

  @ApiPropertyOptional({
    description: 'Thesis requirements',
    example: 'Phase 1: System design...',
  })
  @IsOptional()
  @IsString()
  thesisRequirements?: string;
}
