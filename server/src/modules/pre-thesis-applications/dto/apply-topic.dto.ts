import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApplyTopicDto {
  @ApiProperty({
    description: 'Pre-thesis topic ID to apply for',
    example: 'uuid-of-topic',
  })
  @IsString()
  @IsNotEmpty()
  topicId: string;

  @ApiProperty({
    description: 'Specific thesis project title (discussed with instructor)',
    example: 'Smart Agriculture IoT Monitoring System',
  })
  @IsString()
  @IsNotEmpty()
  thesisTitle: string;

  @ApiProperty({
    description: 'Thesis goals and objectives',
    example:
      'Develop an IoT-based monitoring system for agricultural applications with real-time data collection and analysis.',
  })
  @IsString()
  @IsNotEmpty()
  thesisGoals: string;

  @ApiPropertyOptional({
    description: 'Agreed requirements and deliverables',
    example:
      'Phase 1: System design and prototype\nPhase 2: Full implementation and testing',
  })
  @IsOptional()
  @IsString()
  thesisRequirements?: string;

  @ApiPropertyOptional({
    description: 'Second team member student ID (for group projects)',
    example: 'ITCSIU22242',
  })
  @IsOptional()
  @IsString()
  teamMember2Id?: string;

  @ApiPropertyOptional({
    description: 'Second team member full name (for group projects)',
    example: 'Nguyen Van B',
  })
  @IsOptional()
  @IsString()
  teamMember2Name?: string;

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
