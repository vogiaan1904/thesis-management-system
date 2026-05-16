import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  IsInt,
  Min,
  IsArray,
  IsUUID,
  ValidateNested,
  ArrayUnique,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TopicType } from '@prisma/client';
import { ExtraInstructorDto } from './extra-instructor.dto';

export class CreatePreThesisTopicDto {
  @ApiProperty({
    description: 'Period ID (UUID) - links topic to a Period entity',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsNotEmpty()
  periodId: string;

  @ApiPropertyOptional({
    description:
      'Semester code (legacy field - auto-populated from Period record if not provided)',
    example: 'SEM1-2526',
  })
  @IsOptional()
  @IsString()
  semester?: string;

  @ApiProperty({
    description: 'Topic type',
    enum: TopicType,
    example: TopicType.CAPSTONE,
  })
  @IsEnum(TopicType)
  @IsNotEmpty()
  topicType: TopicType;

  @ApiProperty({
    description: 'Title',
    example: 'System for managing pre-thesis topics',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    description: 'Topic description',
    example: 'Build a web-based system for managing thesis registration',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({
    description: 'Phase 1 requirements',
    example: 'Complete proposal document',
  })
  @IsOptional()
  @IsString()
  phase1Requirements?: string;

  @ApiPropertyOptional({
    description: 'Phase 2 requirements',
    example: 'Implement and test the system',
  })
  @IsOptional()
  @IsString()
  phase2Requirements?: string;

  @ApiProperty({
    description: 'Maximum number of students',
    example: 2,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  maxStudents: number;

  @ApiPropertyOptional({
    description: 'Prerequisites',
    example: 'Completed at least 100 credits',
  })
  @IsOptional()
  @IsString()
  prerequisites?: string;

  @ApiPropertyOptional({
    description: 'References',
    example: [{ text: 'Reference 1', url: 'https://example.com' }],
    type: 'array',
  })
  @IsOptional()
  references?: Array<{ text: string; url?: string }>;

  @ApiPropertyOptional({
    description: 'Extra instructors (co-advisors, external advisors)',
    type: [ExtraInstructorDto],
    example: [
      {
        name: 'Dr. John Doe',
        title: 'PhD',
        email: 'john@company.com',
        company: 'TechCorp',
        position: 'Senior Engineer',
      },
    ],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExtraInstructorDto)
  extraInstructors?: ExtraInstructorDto[];

  @ApiPropertyOptional({
    description: 'Research domain IDs to associate with this topic',
    type: [String],
    example: ['uuid-1', 'uuid-2'],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  @ArrayUnique()
  domainIds?: string[];
}
