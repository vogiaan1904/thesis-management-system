import { IsString } from 'class-validator';

export class UploadPreThesisExcelDto {
  @IsString()
  periodId: string;
}

export class UploadThesisExcelDto {
  @IsString()
  periodId: string;
}
