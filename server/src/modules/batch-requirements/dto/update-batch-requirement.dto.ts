import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsString,
  IsNumber,
  Min,
  Max,
  IsOptional,
} from 'class-validator';

export class UpdateBatchRequirementDto {
  @ApiProperty({
    description: 'Total required credits for graduation',
    example: 133,
    minimum: 1,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  totalRequiredCredits?: number;

  @ApiProperty({
    description: 'Thesis course credits (default: 10)',
    example: 10,
    minimum: 0,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  thesisCourseCredits?: number;

  @ApiProperty({
    description: 'Minimum percentage required (default: 0.9 for 90%)',
    example: 0.9,
    minimum: 0,
    maximum: 1,
    required: false,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  minimumPercentage?: number;

  @ApiProperty({
    description: 'Curriculum version identifier',
    example: 'Curriculum 2020',
    required: false,
  })
  @IsOptional()
  @IsString()
  curriculumVersion?: string;

  @ApiProperty({
    description: 'Additional notes or remarks',
    required: false,
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
