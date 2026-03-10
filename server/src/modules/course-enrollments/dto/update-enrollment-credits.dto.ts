import { IsInt, Min } from 'class-validator';

export class UpdateEnrollmentCreditsDto {
  @IsInt()
  @Min(0)
  credits: number;
}
