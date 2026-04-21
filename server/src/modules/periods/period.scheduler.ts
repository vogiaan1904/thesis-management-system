import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { PeriodsService } from './periods.service';
import { PeriodStatus as PrismaPeriodStatus } from '@prisma/client';
import {
  NOTIFICATION_EVENTS,
  AutoTransitionBlockedEvent,
} from '../notifications/notification-events';

const TRANSITION_MAP: Record<
  string,
  { dateField: string; target: PrismaPeriodStatus }
> = {
  PLANNING: { dateField: 'planningEndDate', target: 'REGISTRATION' },
  REGISTRATION: { dateField: 'registrationEndDate', target: 'REVIEW' },
  REVIEW: { dateField: 'reviewDeadline', target: 'VERIFICATION' },
  VERIFICATION: { dateField: 'verificationDate', target: 'EXECUTION' },
};

@Injectable()
export class PeriodScheduler {
  private readonly logger = new Logger(PeriodScheduler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly periodsService: PeriodsService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // @Cron('5 0 * * *', { timeZone: 'Asia/Ho_Chi_Minh' })
  @Cron('46 20 * * *', { timeZone: 'Asia/Ho_Chi_Minh' })
  async handleAutoTransitions() {
    this.logger.log('Running daily auto-transition check...');

    const periods = await this.prisma.period.findMany({
      where: {
        autoTransition: true,
        status: { in: ['PLANNING', 'REGISTRATION', 'REVIEW', 'VERIFICATION'] },
      },
    });

    if (periods.length === 0) {
      this.logger.log('No eligible periods for auto-transition.');
      return;
    }

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    for (const period of periods) {
      const mapping = TRANSITION_MAP[period.status];
      if (!mapping) continue;

      const triggerDate = period[mapping.dateField] as Date | null;
      if (!triggerDate || triggerDate >= startOfToday) continue;

      try {
        await this.periodsService.transition(period.id, mapping.target);
        this.logger.log(
          `Auto-transitioned "${period.code}" from ${period.status} to ${mapping.target}`,
        );
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'Unknown error';
        this.logger.warn(
          `Auto-transition blocked for "${period.code}" (${period.status} → ${mapping.target}): ${reason}`,
        );

        this.eventEmitter.emit(NOTIFICATION_EVENTS.AUTO_TRANSITION_BLOCKED, {
          periodId: period.id,
          periodCode: period.code,
          periodName: period.name,
          currentStatus: period.status,
          targetStatus: mapping.target,
          reason,
        } as AutoTransitionBlockedEvent);
      }
    }

    this.logger.log('Auto-transition check complete.');
  }
}
