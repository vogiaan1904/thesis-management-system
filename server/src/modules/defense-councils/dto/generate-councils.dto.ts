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
      'Maximum number of members per council (default 3). Councils may be smaller (down to a floor of 3) when fewer natural members exist; they will never exceed this value.',
    minimum: 3,
    maximum: 5,
    default: 3,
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
