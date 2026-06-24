import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PreThesisApplicationsService } from './pre-thesis-applications.service';
import { PreThesisApplicationsController } from './pre-thesis-applications.controller';
import { PreThesisApplicationsGateway } from './pre-thesis-applications.gateway';
import { PrismaModule } from '../../infra/prisma/prisma.module';
import { AppConfigService } from '../../shared/services/config.service';

@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      useFactory: (config: AppConfigService) => ({
        secret: config.jwtConfig.secret,
      }),
      inject: [AppConfigService],
    }),
  ],
  controllers: [PreThesisApplicationsController],
  providers: [PreThesisApplicationsService, PreThesisApplicationsGateway],
  exports: [PreThesisApplicationsService, PreThesisApplicationsGateway],
})
export class PreThesisApplicationsModule {}
