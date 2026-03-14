import { Module } from '@nestjs/common';
import { PeriodsController } from './periods.controller';
import { PeriodsService } from './periods.service';
import { PeriodScheduler } from './period.scheduler';

@Module({
  controllers: [PeriodsController],
  providers: [PeriodsService, PeriodScheduler],
  exports: [PeriodsService],
})
export class PeriodsModule {}
