import { Module } from '@nestjs/common';
import { DefenseCouncilsController } from './defense-councils.controller';
import { DefenseCouncilsService } from './defense-councils.service';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [DefenseCouncilsController],
  providers: [DefenseCouncilsService],
  exports: [DefenseCouncilsService],
})
export class DefenseCouncilsModule {}
