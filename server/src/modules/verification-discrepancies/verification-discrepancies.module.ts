import { Module } from '@nestjs/common';
import { VerificationDiscrepanciesController } from './verification-discrepancies.controller';
import { VerificationDiscrepanciesService } from './verification-discrepancies.service';

@Module({
  controllers: [VerificationDiscrepanciesController],
  providers: [VerificationDiscrepanciesService],
  exports: [VerificationDiscrepanciesService],
})
export class VerificationDiscrepanciesModule {}
