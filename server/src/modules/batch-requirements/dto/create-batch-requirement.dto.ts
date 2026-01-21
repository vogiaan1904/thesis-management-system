import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsString,
  IsNumber,
  Min,
  Max,
  IsOptional,
  Length,
} from 'class-validator';

export class CreateBatchRequirementDto {
  @ApiProperty({
    description: 'Batch year (e.g., 2020, 2021)',
    example: 2020,
    minimum: 2017,
  })
  @IsInt()
  @Min(2017)
  @Max(new Date().getFullYear() + 1)
  batchYear: number;

  @ApiProperty({
    description: 'Major code (e.g., IT, CS, DS, CE, NE)',
    example: 'CS',
    minLength: 2,
    maxLength: 2,
  })
  @IsString()
  @Length(2, 2)
  major: string;

  @ApiProperty({
    description: 'Total required credits for graduation',
    example: 133,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  totalRequiredCredits: number;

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
