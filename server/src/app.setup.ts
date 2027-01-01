import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as session from 'express-session';
import { AppConfigService } from '@services/config.service';

/** HTTP setup shared by the real server and the e2e tests. */
export function configureApp(app: INestApplication): void {
  const configService = app.get(AppConfigService);

  // Trust the first proxy hop so req.ip resolves to the real client IP
  // behind nginx / load balancer (reads X-Forwarded-For)
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  // Global prefix
  app.setGlobalPrefix(configService.appConfig.apiPrefix);

  // CORS
  app.enableCors({
    origin: configService.appConfig.corsOrigin,
    credentials: true,
  });

  // Session middleware (required for OAuth state management)
  app.use(
    session({
      ...configService.sessionConfig,
      name: 'oauth.sid', // Specific name for OAuth session cookie
    }),
  );

  // Global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );
}
