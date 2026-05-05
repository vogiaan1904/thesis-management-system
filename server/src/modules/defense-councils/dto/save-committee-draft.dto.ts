import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsArray,
  IsString,
  IsOptional,
  IsNumber,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class DraftCommitteeMemberDto {
  @ApiProperty()
  @IsUUID()
  userId: string;

  @ApiProperty()
  @IsString()
  role: string;
}

class DraftCommitteeItemDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ type: [DraftCommitteeMemberDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DraftCommitteeMemberDto)
  members: DraftCommitteeMemberDto[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsUUID(undefined, { each: true })
  thesisIds: string[];
}

class DraftCommitteeConfigDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  maxThesesPerCouncil?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  councilSize?: number;
}

export class SaveCommitteeDraftDto {
  @ApiProperty({ description: 'Period ID' })
  @IsUUID()
  periodId: string;

  @ApiProperty({
    description: 'Committee structures (name, members with roles, thesis IDs)',
    type: [DraftCommitteeItemDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DraftCommitteeItemDto)
  committees: DraftCommitteeItemDto[];

  @ApiProperty({ description: 'Generation config used', required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => DraftCommitteeConfigDto)
  config?: DraftCommitteeConfigDto;
}
