import {
  IsString,
  IsOptional,
  IsArray,
  IsNotEmpty,
  IsUUID,
  ValidateNested,
  ArrayUnique,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsStudentId } from '../../../common/validators/is-student-id.validator';
import { ExtraInstructorDto } from '../../pre-thesis-topics/dto/extra-instructor.dto';

export class CreateThesisDto {
  @IsString()
  @IsNotEmpty()
  periodId: string;

  @IsString()
  @IsNotEmpty()
  @IsStudentId({
    message:
      'Invalid studentId format. Expected: ITMMPPBBXXX (e.g., ITCSIU22241)',
  })
  studentId: string;

  @IsString()
  @IsNotEmpty()
  studentName: string;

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

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  @ArrayUnique()
  domainIds?: string[];
}
