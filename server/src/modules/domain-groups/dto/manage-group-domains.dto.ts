import { IsArray, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ManageGroupDomainsDto {
  @ApiProperty({ description: 'Domain IDs to add or remove' })
  @IsArray()
  @IsUUID('4', { each: true })
  domainIds: string[];
}
