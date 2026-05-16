import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CloneTemplateDto {
  @ApiProperty({
    description: 'Target period ID',
    example: 'uuid-of-period',
  })
  @IsUUID()
  @IsNotEmpty()
  periodId: string;

  @ApiPropertyOptional({
    description: 'Override default max students',
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  maxStudents?: number;

  @ApiPropertyOptional({
    description: 'Custom topic code (auto-generated if not provided)',
    example: 'SEM2-2526-THESIS-001',
  })
  @IsOptional()
  @IsString()
  topicCode?: string;
}

export class CloneBulkDto {
  @ApiProperty({
    description: 'Source topic IDs to clone',
    example: ['uuid1', 'uuid2'],
    type: [String],
  })
  @IsUUID('4', { each: true })
  sourceTopicIds: string[];

  @ApiProperty({
    description: 'Target period ID',
    example: 'uuid-of-period',
  })
  @IsUUID()
  @IsNotEmpty()
  targetPeriodId: string;
}
