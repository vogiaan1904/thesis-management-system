import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsInt, Min, Max, IsOptional } from 'class-validator';

export class GenerateCouncilsDto {
  @ApiProperty({ description: 'Period ID' })
  @IsUUID()
  periodId: string;

  @ApiPropertyOptional({
    description: 'Max theses per council (default 8)',
    minimum: 3,
    maximum: 20,
    default: 8,
  })
  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(20)
  maxThesesPerCouncil?: number;

  @ApiPropertyOptional({
    description: 'Number of members per council (default 3)',
    minimum: 3,
    maximum: 5,
    default: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(5)
  councilSize?: number;
}
