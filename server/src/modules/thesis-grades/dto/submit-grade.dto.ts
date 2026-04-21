import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsNumber,
  Min,
  Max,
  IsOptional,
  IsString,
} from 'class-validator';

export class SubmitGradeDto {
  @ApiProperty({ description: 'Thesis ID' })
  @IsUUID()
  thesisId: string;

  @ApiProperty({ description: 'Score (0-100)', minimum: 0, maximum: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  score: number;

  @ApiPropertyOptional({ description: 'Optional comment on the grade' })
  @IsOptional()
  @IsString()
  comment?: string;
}
