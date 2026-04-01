import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsArray,
  ValidateNested,
  IsEnum,
  IsInt,
  Min,
  Max,
  ArrayMinSize,
  ArrayMaxSize,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CouncilRole } from '@prisma/client';

export class CouncilMemberDto {
  @ApiProperty({ description: 'Instructor user ID' })
  @IsUUID()
  userId: string;

  @ApiProperty({ enum: CouncilRole, description: 'Role in the council' })
  @IsEnum(CouncilRole)
  role: CouncilRole;

  @ApiProperty({
    description: 'Position number (1-4), maps to UV column',
    minimum: 1,
    maximum: 4,
  })
  @IsInt()
  @Min(1)
  @Max(4)
  position: number;
}

export class CreateCouncilDto {
  @ApiProperty({ description: 'Period ID' })
  @IsUUID()
  periodId: string;

  @ApiProperty({ description: 'Council name', example: 'Hội đồng 1' })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiProperty({
    type: [CouncilMemberDto],
    description: 'Council members (3-4)',
  })
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => CouncilMemberDto)
  members: CouncilMemberDto[];
}
