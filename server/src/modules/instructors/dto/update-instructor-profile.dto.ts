import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsArray, IsUUID } from 'class-validator';

export class UpdateInstructorProfileDto {
  @ApiPropertyOptional({
    description: 'Academic title (e.g., Prof., Assoc. Prof., Ph.D., M.Sc.)',
    example: 'Ph.D.',
  })
  @IsOptional()
  @IsString()
  academicTitle?: string;

  @ApiPropertyOptional({
    description: 'Array of domain IDs to assign to this instructor',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  domainIds?: string[];
}
