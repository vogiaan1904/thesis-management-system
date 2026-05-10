import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min } from 'class-validator';

export class AdminUpdateApplicationDto {
  @ApiPropertyOptional({
    description: 'Motivation letter',
    example: 'I am interested in this topic because...',
  })
  @IsOptional()
  @IsString()
  motivationLetter?: string;

  @ApiPropertyOptional({
    description: 'Admin comment on this application',
    example: 'Verified with department records.',
  })
  @IsOptional()
  @IsString()
  adminComment?: string;

  @ApiPropertyOptional({
    description: 'Credits claimed by the student',
    example: 105,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  creditsClaimed?: number;
}
