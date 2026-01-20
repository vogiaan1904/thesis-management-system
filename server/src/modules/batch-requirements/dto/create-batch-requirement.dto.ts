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
    description: 'Major code (e.g., ITITIT, ITITCS, ITITDS, ITICE, ITINE)',
    example: 'ITITIT',
    minLength: 4,
    maxLength: 10,
  })
  @IsString()
  @Length(4, 10)
  major: string;

  @ApiProperty({
    description:
      'Program code (e.g., CQ, CN, B2, SN, VLVH, TX) or "*" for wildcard (applies to all programs)',
    example: '*',
    minLength: 1,
    maxLength: 10,
  })
  @IsString()
  @Length(1, 10)
  program: string;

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
