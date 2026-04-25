import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AiService } from './ai.service';
import { AiDomainClassifierService } from './ai-domain-classifier.service';

@Injectable()
export class AiDomainClassifierScheduler {
  private readonly logger = new Logger(AiDomainClassifierScheduler.name);

  constructor(
    private readonly aiService: AiService,
    private readonly classifierService: AiDomainClassifierService,
  ) {}

  /**
   * Runs every 30 minutes to classify newly added domains into groups.
   * Skips silently if Gemini API key is not configured.
   */
  @Cron('0 */30 * * * *', { timeZone: 'Asia/Ho_Chi_Minh' })
  async handlePendingClassifications() {
    if (!this.aiService.isConfigured) {
      return;
    }

    this.logger.log('Checking for domains pending AI classification...');

    try {
      const results =
        await this.classifierService.classifyPendingDomains();

      if (results.length > 0) {
        const classified = results.filter((r) => !r.skipped);
        const failed = results.filter((r) => r.skipped);

        this.logger.log(
          `Classification complete: ${classified.length} classified, ${failed.length} failed/skipped`,
        );
      }
    } catch (error) {
      this.logger.error('Domain classification cron failed:', error);
    }
  }
}
