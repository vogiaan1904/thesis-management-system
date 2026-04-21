import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min, Max } from 'class-validator';

export class CreateBatchYearDto {
  @ApiProperty({
    description:
      'Batch year to create requirements for all majors (CE, CS, DS, IT, NE)',
    example: 2021,
    minimum: 2017,
  })
  @IsInt()
  @Min(2017)
  @Max(new Date().getFullYear() + 1)
  batchYear: number;
}
