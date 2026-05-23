import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  IsArray,
  IsUUID,
  IsEnum,
  ValidateNested,
  ArrayUnique,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TopicStatus } from '@prisma/client';
import { ExtraInstructorDto } from './extra-instructor.dto';

export class AdminUpdateTopicDto {
  @ApiPropertyOptional({ description: 'Title' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Topic description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Phase 1 requirements' })
  @IsOptional()
  @IsString()
  phase1Requirements?: string;

  @ApiPropertyOptional({ description: 'Phase 2 requirements' })
  @IsOptional()
  @IsString()
  phase2Requirements?: string;

  @ApiPropertyOptional({
    description: 'Maximum number of students',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxStudents?: number;

  @ApiPropertyOptional({ description: 'Prerequisites' })
  @IsOptional()
  @IsString()
  prerequisites?: string;

  @ApiPropertyOptional({ description: 'Topic status', enum: TopicStatus })
  @IsOptional()
  @IsEnum(TopicStatus)
  status?: TopicStatus;

  @ApiPropertyOptional({
    description: 'Extra instructors (co-advisors, external advisors)',
    type: [ExtraInstructorDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExtraInstructorDto)
  extraInstructors?: ExtraInstructorDto[];

  @ApiPropertyOptional({
    description: 'Research domain IDs',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  @ArrayUnique()
  domainIds?: string[];
}
