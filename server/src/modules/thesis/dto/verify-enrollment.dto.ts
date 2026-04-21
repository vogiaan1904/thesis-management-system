import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsInt,
} from 'class-validator';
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

  @ApiPropertyOptional({ description: 'Admin comment for verification' })
  @IsOptional()
  @IsString()
  adminComment?: string;

  @ApiPropertyOptional({ description: 'Verified credits count' })
  @IsOptional()
  @IsInt()
  creditsVerified?: number;
}
