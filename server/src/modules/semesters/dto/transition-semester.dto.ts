import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum SemesterStatus {
  PLANNING = 'PLANNING',
  REGISTRATION = 'REGISTRATION',
  REVIEW = 'REVIEW',
  VERIFICATION = 'VERIFICATION',
  EXECUTION = 'EXECUTION',
}

export class TransitionSemesterDto {
  @ApiProperty({
    description: 'Target semester status',
    enum: SemesterStatus,
    example: SemesterStatus.REGISTRATION,
  })
  @IsNotEmpty()
  @IsEnum(SemesterStatus)
  targetStatus: SemesterStatus;
}

