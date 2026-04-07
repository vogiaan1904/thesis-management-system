import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsInt, Min, Max, IsOptional } from 'class-validator';

export class GenerateCouncilsDto {
  @ApiProperty({ description: 'Period ID' })
  @IsUUID()
  periodId: string;

  @ApiPropertyOptional({
    description: 'Max theses per council (default 10)',
    minimum: 5,
    maximum: 20,
    default: 10,
  })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(20)
  maxThesesPerCouncil?: number;

  @ApiPropertyOptional({
    description: 'Number of members per council (default 3)',
    minimum: 3,
    maximum: 4,
    default: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(4)
  councilSize?: number;
}
