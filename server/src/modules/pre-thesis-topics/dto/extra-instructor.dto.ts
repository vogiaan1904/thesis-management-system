import { IsString, IsOptional, IsEmail } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ExtraInstructorDto {
  @ApiProperty({
    description: 'Full name of the extra instructor',
    example: 'Dr. Nguyen Van A',
  })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description: 'Academic title',
    example: 'Ph.D.',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({
    description: 'Email address',
    example: 'instructor@example.com',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Phone number',
    example: '0901234567',
  })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    description: 'Company name (for industry advisors)',
    example: 'TechCorp Vietnam',
  })
  @IsOptional()
  @IsString()
  company?: string;

  @ApiPropertyOptional({
    description: 'Position at company',
    example: 'Senior Software Engineer',
  })
  @IsOptional()
  @IsString()
  position?: string;

  @ApiPropertyOptional({
    description: 'University name (for external advisors)',
    example: 'Ho Chi Minh City University of Technology',
  })
  @IsOptional()
  @IsString()
  university?: string;

  @ApiPropertyOptional({
    description: 'Department or faculty',
    example: 'Faculty of Computer Science',
  })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional({
    description: 'Research specialization',
    example: 'Machine Learning',
  })
  @IsOptional()
  @IsString()
  specialization?: string;
}
