import { Module } from '@nestjs/common';
import { PreThesisTopicsService } from './pre-thesis-topics.service';
import { PreThesisTopicsController } from './pre-thesis-topics.controller';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [PreThesisTopicsController],
  providers: [PreThesisTopicsService],
  exports: [PreThesisTopicsService],
})
export class PreThesisTopicsModule {}
