import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsArray,
  IsUUID,
  IsEmail,
} from 'class-validator';

export class AdminUpdateInstructorDto {
  @ApiPropertyOptional({ description: 'Full name of the instructor' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({
    description: 'Organization email (must be unique)',
    example: 'name@hcmiu.edu.vn',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Academic title (e.g., PGS.TS., TS., THS., ThS.)',
    example: 'TS.',
  })
  @IsOptional()
  @IsString()
  academicTitle?: string;

  @ApiPropertyOptional({
    description: 'Array of domain IDs to assign to this instructor',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  domainIds?: string[];
}
