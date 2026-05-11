import { IsOptional, IsEnum, IsString, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { TopicType, TopicStatus } from '@prisma/client';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class AdminTopicFilterDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filter by period ID',
  })
  @IsOptional()
  @IsUUID()
  periodId?: string;

  @ApiPropertyOptional({
    description: 'Filter by topic type',
    enum: TopicType,
  })
  @IsOptional()
  @IsEnum(TopicType)
  topicType?: TopicType;

  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: TopicStatus,
  })
  @IsOptional()
  @IsEnum(TopicStatus)
  status?: TopicStatus;

  @ApiPropertyOptional({
    description: 'Filter by instructor ID',
  })
  @IsOptional()
  @IsUUID()
  instructorId?: string;

  @ApiPropertyOptional({
    description: 'Search by title, description, topic code, or instructor name',
  })
  @IsOptional()
  @IsString()
  search?: string;
}
