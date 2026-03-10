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

  @ApiPropertyOptional({
    description: 'Motivation letter',
    example: 'I am interested in this topic because...',
  })
  @IsOptional()
  @IsString()
  motivationLetter?: string;
}
