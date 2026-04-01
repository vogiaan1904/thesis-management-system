import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsEmail, IsOptional, MinLength } from 'class-validator';

export class PreRegisterInstructorDto {
  @ApiProperty({
    description: 'Employee/user ID',
    example: 'GV001',
  })
  @IsString()
  @MinLength(1)
  userId: string;

  @ApiProperty({
    description: 'Full name of the instructor',
    example: 'Nguyen Van A',
  })
  @IsString()
  @MinLength(1)
  fullName: string;

  @ApiProperty({
    description: 'Organization email (name@hcmiu.edu.vn)',
    example: 'nva@hcmiu.edu.vn',
  })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({
    description: 'Academic title (e.g., Prof., Assoc. Prof., Ph.D., M.Sc.)',
    example: 'Ph.D.',
  })
  @IsOptional()
  @IsString()
  academicTitle?: string;
}
