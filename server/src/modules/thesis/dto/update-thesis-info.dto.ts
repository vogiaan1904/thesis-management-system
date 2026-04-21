import { IsString, IsOptional, IsArray, IsEmail, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ExtraInstructorDto } from '../../pre-thesis-topics/dto/extra-instructor.dto';

export class UpdateThesisInfoDto {
  // Thesis details (can be updated by both student and instructor)
  @IsString()
  @IsOptional()
  thesisTitle?: string;

  @IsString()
  @IsOptional()
  goals?: string;

  @IsString()
  @IsOptional()
  agreedRequirements?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  // Student 1 contact info (can be updated by student1 or instructor)
  @IsEmail()
  @IsOptional()
  student1PersonalEmail?: string;

  @IsString()
  @IsOptional()
  student1Phone?: string;

  // Student 2 contact info (can be updated by student2 or instructor)
  @IsEmail()
  @IsOptional()
  student2PersonalEmail?: string;

  @IsString()
  @IsOptional()
  student2Phone?: string;

  // Extra instructors (can be updated by instructor only)
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => ExtraInstructorDto)
  extraInstructors?: ExtraInstructorDto[];
}
