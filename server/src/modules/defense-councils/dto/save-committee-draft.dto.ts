import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty } from 'class-validator';

export class SaveCommitteeDraftDto {
  @ApiProperty({ description: 'Period ID' })
  @IsUUID()
  periodId: string;

  @ApiProperty({ description: 'Draft committees array payload (DraftCommittee[])' })
  @IsNotEmpty()
  data: Record<string, unknown>[];

  @ApiProperty({ description: 'Generation config used (GenerateCouncilsDto fields)' })
  @IsNotEmpty()
  config: Record<string, unknown>;
}
