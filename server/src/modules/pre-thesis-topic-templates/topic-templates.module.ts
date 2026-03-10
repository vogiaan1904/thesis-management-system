import { Module } from '@nestjs/common';
import { PreThesisTopicTemplatesController } from './topic-templates.controller';
import { PreThesisTopicTemplatesService } from './topic-templates.service';

@Module({
  controllers: [PreThesisTopicTemplatesController],
  providers: [PreThesisTopicTemplatesService],
  exports: [PreThesisTopicTemplatesService],
})
export class PreThesisTopicTemplatesModule {}

