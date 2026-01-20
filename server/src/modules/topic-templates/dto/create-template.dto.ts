import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsInt,
  IsArray,
  Min,
  Max,
  ValidateNested,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TopicType } from '@prisma/client';
import { ExtraInstructorDto } from '../../topics/dto/extra-instructor.dto';

class ReferenceDto {
  @ApiProperty({ description: 'Reference text', example: 'Machine Learning textbook' })
  @IsString()
  @IsNotEmpty()
  text: string;

  @ApiPropertyOptional({ description: 'Reference URL', example: 'https://example.com' })
  @IsOptional()
  @IsString()
  url?: string;
}

export class CreateTemplateDto {
  @ApiProperty({
    description: 'Topic title in Vietnamese',
    example: 'Nghiên cứu ứng dụng Machine Learning trong y tế',
  })
  @IsString()
  @IsNotEmpty()
  titleVn: string;

  @ApiPropertyOptional({
    description: 'Topic title in English',
    example: 'Machine Learning Applications in Healthcare',
  })
  @IsOptional()
  @IsString()
  titleEn?: string;

  @ApiProperty({
    description: 'Detailed description of the topic',
    example: 'This research focuses on applying ML algorithms to medical diagnosis...',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({
    description: 'Topic type',
    enum: TopicType,
    example: 'DCLV',
  })
  @IsEnum(TopicType)
  topicType: TopicType;

  @ApiPropertyOptional({
    description: 'Phase 1 requirements',
    example: 'Literature review and proposal document',
  })
  @IsOptional()
  @IsString()
  phase1Requirements?: string;

  @ApiPropertyOptional({
    description: 'Phase 2 requirements',
    example: 'Implementation and testing',
  })
  @IsOptional()
  @IsString()
  phase2Requirements?: string;

  @ApiPropertyOptional({
    description: 'Prerequisites for the topic',
    example: 'Completed Machine Learning course',
  })
  @IsOptional()
  @IsString()
  prerequisites?: string;

  @ApiPropertyOptional({
    description: 'List of references',
    type: [ReferenceDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReferenceDto)
  references?: ReferenceDto[];

  @ApiProperty({
    description: 'Eligible program types',
    example: ['CQ', 'CN'],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  programTypes: string[];

  @ApiPropertyOptional({
    description: 'Default maximum students',
    example: 2,
    default: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  defaultMaxStudents?: number;

  @ApiPropertyOptional({
    description: 'Extra instructors (co-advisors, external advisors)',
    type: [ExtraInstructorDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExtraInstructorDto)
  extraInstructors?: ExtraInstructorDto[];
}

