import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { AiDomainClassifierService } from './ai-domain-classifier.service';
import { AiDomainClassifierScheduler } from './ai-domain-classifier.scheduler';

@Module({
  providers: [
    AiService,
    AiDomainClassifierService,
    AiDomainClassifierScheduler,
  ],
  exports: [AiService, AiDomainClassifierService],
})
export class AiModule {}
