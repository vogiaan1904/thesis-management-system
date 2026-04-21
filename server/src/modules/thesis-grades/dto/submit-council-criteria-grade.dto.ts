import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsArray,
  ValidateNested,
  IsInt,
  IsNumber,
  Min,
  Max,
  ArrayMinSize,
  ArrayMaxSize,
  IsOptional,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CriterionScoreDto {
  @ApiProperty({ description: 'Criterion index (1-7)', minimum: 1, maximum: 7 })
  @IsInt()
  @Min(1)
  @Max(7)
  criterionIndex: number;

  @ApiProperty({
    description: 'Score for this criterion (0 to maxScore)',
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  score: number;
}

export class SubmitCouncilCriteriaGradeDto {
  @ApiProperty({ description: 'Thesis ID' })
  @IsUUID()
  thesisId: string;

  @ApiProperty({
    description: 'Array of 7 criterion scores',
    type: [CriterionScoreDto],
  })
  @IsArray()
  @ArrayMinSize(7)
  @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => CriterionScoreDto)
  criteria: CriterionScoreDto[];

  @ApiPropertyOptional({ description: 'Optional comment on the grade' })
  @IsOptional()
  @IsString()
  comment?: string;
}
