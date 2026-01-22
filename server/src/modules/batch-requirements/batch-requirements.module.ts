import { Module } from '@nestjs/common';
import { BatchRequirementsController } from './batch-requirements.controller';
import { BatchRequirementsService } from './batch-requirements.service';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [BatchRequirementsController],
  providers: [BatchRequirementsService],
  exports: [BatchRequirementsService],
})
export class BatchRequirementsModule {}
