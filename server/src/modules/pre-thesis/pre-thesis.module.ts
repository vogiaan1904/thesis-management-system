import { Module } from '@nestjs/common';
import { PreThesisService } from './pre-thesis.service';
import { PreThesisController } from './pre-thesis.controller';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [PreThesisController],
  providers: [PreThesisService],
  exports: [PreThesisService],
})
export class PreThesisModule {}
