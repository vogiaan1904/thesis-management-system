import { IsOptional, IsEnum, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { RegistrationStatus, RegistrationType } from '@prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class RegistrationFilterDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: RegistrationStatus,
  })
  @IsOptional()
  @IsEnum(RegistrationStatus)
  status?: RegistrationStatus;

  @ApiPropertyOptional({
    description: 'Filter by registration type',
    enum: RegistrationType,
  })
  @IsOptional()
  @IsEnum(RegistrationType)
  registrationType?: RegistrationType;

  @ApiPropertyOptional({
    description: 'Filter by period ID',
  })
  @IsOptional()
  @IsString()
  periodId?: string;
}
