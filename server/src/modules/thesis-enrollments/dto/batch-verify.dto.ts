import { IsString, IsNotEmpty, IsArray, ValidateNested } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { VerifyEnrollmentDto } from './verify-enrollment.dto';

export class EnrollmentDataDto extends VerifyEnrollmentDto {
  @ApiProperty({
    description: 'Thesis enrollment ID',
    example: 'uuid-of-enrollment',
  })
  @IsString()
  @IsNotEmpty()
  enrollmentId: string;
}

export class BatchVerifyDto {
  @ApiProperty({
    description: 'Period ID for batch verification',
    example: 'uuid-of-period',
  })
  @IsString()
  @IsNotEmpty()
  periodId: string;

  @ApiProperty({
    description: 'Array of enrollment verification data',
    type: [EnrollmentDataDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EnrollmentDataDto)
  enrollmentData: EnrollmentDataDto[];
}
