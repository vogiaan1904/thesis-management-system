import { Module } from '@nestjs/common';
import { TopicTemplatesController } from './topic-templates.controller';
import { TopicTemplatesService } from './topic-templates.service';

@Module({
  controllers: [TopicTemplatesController],
  providers: [TopicTemplatesService],
  exports: [TopicTemplatesService],
})
export class TopicTemplatesModule {}

