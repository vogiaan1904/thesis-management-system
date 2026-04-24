import { AppConfigService } from '@/shared/services/config.service';
import { Global, Module } from '@nestjs/common';
import * as Minio from 'minio';
import { STORAGE_TOKEN } from './storage.decorator';
import { StorageService } from './storage.service';

@Global()
@Module({
  exports: [STORAGE_TOKEN, StorageService],
  providers: [
    {
      inject: [AppConfigService],
      provide: STORAGE_TOKEN,
      useFactory: async (
        configService: AppConfigService,
      ): Promise<Minio.Client> => {
        const client = new Minio.Client({
          endPoint: configService.storageConfig.endPoint,
          port: configService.storageConfig.port,
          accessKey: configService.storageConfig.accessKey,
          secretKey: configService.storageConfig.secretKey,
          useSSL: configService.storageConfig.useSSL,
          region: configService.storageConfig.region,
          pathStyle: true, // required for Garage S3-compatible storage
        });
        return client;
      },
    },
    StorageService,
  ],
})
export class StorageModule {}
