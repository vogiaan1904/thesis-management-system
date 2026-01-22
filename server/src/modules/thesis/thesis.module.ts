import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { ThesisController } from './thesis.controller';
import { ThesisService } from './thesis.service';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    MulterModule.register({
      dest: './uploads/thesis',
    }),
  ],
  controllers: [ThesisController],
  providers: [ThesisService],
  exports: [ThesisService],
})
export class ThesisModule {}
