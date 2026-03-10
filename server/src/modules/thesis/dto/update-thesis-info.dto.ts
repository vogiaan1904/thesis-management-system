import { IsString, IsOptional, IsArray, IsEmail } from 'class-validator';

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
  extraInstructors?: any[];
}
