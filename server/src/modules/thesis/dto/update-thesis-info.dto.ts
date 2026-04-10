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

  // Student contact info (can be updated by student or instructor)
  @IsEmail()
  @IsOptional()
  studentPersonalEmail?: string;

  @IsString()
  @IsOptional()
  studentPhone?: string;

  // Extra instructors (can be updated by instructor only)
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => ExtraInstructorDto)
  extraInstructors?: ExtraInstructorDto[];
}
