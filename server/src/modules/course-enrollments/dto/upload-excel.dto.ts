import { IsString, IsEnum } from 'class-validator';
import { CourseType } from '@prisma/client';

export class UploadExcelDto {
  @IsString()
  periodId: string;

  @IsEnum(CourseType)
  courseType: CourseType;
}
