import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsUUID,
  IsInt,
  Min,
  Max,
  IsOptional,
  IsArray,
  IsString,
  ValidateNested,
} from 'class-validator';

export class ChairCandidateDto {
  @ApiProperty({ description: 'Instructor user ID' })
  @IsString()
  userId: string;

  @ApiPropertyOptional({
    description:
      'Maximum number of councils this instructor can chair. If omitted, no cap (balanced automatically).',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxCouncils?: number;
}

export class GenerateCouncilsDto {
  @ApiProperty({ description: 'Period ID' })
  @IsUUID()
  periodId: string;

  @ApiPropertyOptional({
    description: 'Max theses per council (default 8)',
    minimum: 3,
    maximum: 20,
    default: 8,
  })
  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(20)
  maxThesesPerCouncil?: number;

  @ApiPropertyOptional({
    description:
      'Maximum number of members per council — a ceiling, not a target (default 5). Councils target the floor of 3: mandatory reviewers, then the chair, then only enough supervisors to reach the floor are seated, so surplus supervisors are dropped rather than packed in to fill the ceiling. A council exceeds 3 only when mandatory reviewers or the chair require it. Never exceeds this value. The department grade sheet supports up to 5 council members (columns UV1–UV5).',
    minimum: 3,
    maximum: 5,
    default: 5,
  })
  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(5)
  councilSize?: number;

  @ApiPropertyOptional({
    description:
      'List of instructors eligible to be chairs, with optional max council cap per instructor. If omitted, chair is auto-selected by seniority.',
    type: [ChairCandidateDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChairCandidateDto)
  chairCandidates?: ChairCandidateDto[];
}
