import { IsString, IsOptional, IsArray, IsNotEmpty, ValidateIf, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { IsStudentId } from '../../../common/validators/is-student-id.validator';
import { ExtraInstructorDto } from '../../pre-thesis-topics/dto/extra-instructor.dto';

export class CreateThesisDto {
  @IsString()
  @IsNotEmpty()
  periodId: string;

  @IsString()
  @IsNotEmpty()
  @IsStudentId({ message: 'Invalid student1Id format. Expected: ITMMPPBBXXX (e.g., ITCSIU22999)' })
  student1Id: string;

  @IsString()
  @IsNotEmpty()
  student1Name: string;

  @IsString()
  @IsOptional()
  @ValidateIf((o) => o.student2Id !== undefined && o.student2Id !== null && o.student2Id !== '')
  @IsStudentId({ message: 'Invalid student2Id format. Expected: ITMMPPBBXXX (e.g., ITCSIU22999)' })
  student2Id?: string;

  @IsString()
  @IsOptional()
  student2Name?: string;

  @IsString()
  @IsNotEmpty()
  thesisTitle: string;

  @IsString()
  @IsOptional()
  goals: string;

  @IsString()
  @IsOptional()
  agreedRequirements?: string;

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => ExtraInstructorDto)
  extraInstructors?: ExtraInstructorDto[];
}
