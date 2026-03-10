import { IsString, IsNotEmpty, IsEnum, IsOptional, IsInt } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ThesisEnrollmentStatus } from '@prisma/client';

export class VerifyEnrollmentDto {
  @ApiProperty({
    description: 'Verification status',
    enum: ThesisEnrollmentStatus,
    example: ThesisEnrollmentStatus.VERIFIED,
  })
  @IsEnum(ThesisEnrollmentStatus)
  @IsNotEmpty()
  status: ThesisEnrollmentStatus;

  @ApiPropertyOptional({
    description: 'Admin comment for verification',
    example: 'Student enrolled in EDUSoft with sufficient credits',
  })
  @IsOptional()
  @IsString()
  adminComment?: string;

  @ApiPropertyOptional({
    description: 'Verified credits count',
    example: 105,
  })
  @IsOptional()
  @IsInt()
  creditsVerified?: number;
}
