import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { VerificationService } from './verification.service';
import { VerificationController } from './verification.controller';
import { VerificationProcessor } from './verification.processor';
import { PrismaModule } from '../../infra/prisma/prisma.module';
import { RegistrationsModule } from '../registrations/registrations.module';
import { ThesisModule } from '../thesis/thesis.module';
import { CreditCheckerService } from '../../shared/services/credit-checker.service';

@Module({
  imports: [
    PrismaModule,
    RegistrationsModule,
    forwardRef(() => ThesisModule),
    BullModule.registerQueue({
      name: 'verification',
    }),
  ],
  controllers: [VerificationController],
  providers: [VerificationService, VerificationProcessor, CreditCheckerService],
  exports: [VerificationService],
})
export class VerificationModule {}
