import { AppConfigService } from '@/shared/services/config.service';
import { Global, Module } from '@nestjs/common';
import * as Minio from 'minio';
import { MINIO_TOKEN } from './minio.decorator';
import { MinioService } from './minio.service';

@Global()
@Module({
  exports: [MINIO_TOKEN, MinioService],
  providers: [
    {
      inject: [AppConfigService],
      provide: MINIO_TOKEN,
      useFactory: async (
        configService: AppConfigService,
      ): Promise<Minio.Client> => {
        const client = new Minio.Client({
          endPoint: configService.minioConfig.endPoint,
          port: configService.minioConfig.port,
          accessKey: configService.minioConfig.accessKey,
          secretKey: configService.minioConfig.secretKey,
          useSSL: configService.minioConfig.useSSL,
        });
        return client;
      },
    },
    MinioService,
  ],
})
export class MinioModule {}
