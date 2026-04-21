import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsString,
  IsNumber,
  Min,
  Max,
  IsIn,
  IsOptional,
} from 'class-validator';

export class CreateBatchRequirementDto {
  @ApiProperty({
    description: 'Batch year for the requirement',
    example: 2021,
    minimum: 2017,
  })
  @IsInt()
  @Min(2017)
  @Max(new Date().getFullYear() + 1)
  batchYear: number;

  @ApiProperty({
    description: 'Major code',
    example: 'IT',
    enum: ['CE', 'CS', 'DS', 'IT', 'NE'],
  })
  @IsString()
  @IsIn(['CE', 'CS', 'DS', 'IT', 'NE'])
  major: string;

  @ApiProperty({
    description: 'Total required credits for graduation',
    example: 126,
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
