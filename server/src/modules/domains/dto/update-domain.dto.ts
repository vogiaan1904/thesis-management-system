import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  MinLength,
  MaxLength,
} from 'class-validator';

export class UpdateDomainDto {
  @ApiPropertyOptional({
    description: 'Domain name',
    example: 'Artificial Intelligence',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    description: 'Whether the domain is active',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
