import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { TopicStatus } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { CreatePreThesisTopicDto } from './create-topic.dto';

export class UpdatePreThesisTopicDto extends PartialType(
  CreatePreThesisTopicDto,
) {
  @ApiPropertyOptional({
    description: 'Topic status',
    enum: TopicStatus,
  })
  @IsOptional()
  @IsEnum(TopicStatus)
  status?: TopicStatus;
}
