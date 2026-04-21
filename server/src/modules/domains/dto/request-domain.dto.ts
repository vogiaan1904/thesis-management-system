import { IsString, MinLength, MaxLength, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestDomainDto {
  @ApiProperty({
    description: 'Requested domain name',
    example: 'Quantum Computing',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ description: 'Reason for requesting this domain' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
