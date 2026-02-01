import { Module } from '@nestjs/common';
import { PreThesisApplicationsService } from './pre-thesis-applications.service';
import { PreThesisApplicationsController } from './pre-thesis-applications.controller';
import { PreThesisApplicationsGateway } from './pre-thesis-applications.gateway';
import { PrismaModule } from '../../infra/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [PreThesisApplicationsController],
  providers: [PreThesisApplicationsService, PreThesisApplicationsGateway],
  exports: [PreThesisApplicationsService, PreThesisApplicationsGateway],
})
export class PreThesisApplicationsModule {}
