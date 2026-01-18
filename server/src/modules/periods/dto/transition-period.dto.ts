import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum PeriodStatus {
  PLANNING = 'PLANNING',
  REGISTRATION = 'REGISTRATION',
  REVIEW = 'REVIEW',
  VERIFICATION = 'VERIFICATION',
  EXECUTION = 'EXECUTION',
  ARCHIVED = 'ARCHIVED',
}

export class TransitionPeriodDto {
  @ApiProperty({
    description: 'Target period status',
    enum: PeriodStatus,
    example: PeriodStatus.REGISTRATION,
  })
  @IsNotEmpty()
  @IsEnum(PeriodStatus)
  targetStatus: PeriodStatus;
}
