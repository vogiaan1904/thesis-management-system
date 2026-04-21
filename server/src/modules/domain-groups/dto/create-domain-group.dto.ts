import {
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsArray,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDomainGroupDto {
  @ApiProperty({
    description: 'Group name',
    example: 'Artificial Intelligence',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Group description' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ description: 'Domain IDs to include in this group' })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  domainIds?: string[];
}
