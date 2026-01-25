import { IsEmail, IsString, IsNotEmpty } from 'class-validator';

export class UpdateStudentContactDto {
  @IsEmail()
  @IsNotEmpty()
  personalEmail: string;

  @IsString()
  @IsNotEmpty()
  phone: string;
}
