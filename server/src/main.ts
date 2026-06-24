import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppConfigService } from '@services/config.service';
import { AppModule } from './app.module';
import { LoggerService } from '@services/logger.service';
import * as session from 'express-session';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(AppConfigService);
  const loggerService = app.get(LoggerService);

  app.useLogger(loggerService);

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

  // Swagger documentation — disabled in production (exposes full API schema)
  if (!configService.isProd) {
    const config = new DocumentBuilder()
      .setTitle('Thesis Registration System API')
      .setDescription('API for managing thesis topic registration')
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('auth', 'Authentication endpoints')
      .addTag('topics', 'Topic management')
      .addTag('registrations', 'Registration management')
      .addTag('verification', 'Verification management')
      .addTag('reports', 'Reports and statistics')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api-docs', app, document);
  }

  // Start server
  const port = configService.appConfig.port;
  await app.listen(port);

  console.log(`Application is running on: http://localhost:${port}`);
  if (!configService.isProd) {
    console.log(`API Documentation: http://localhost:${port}/api-docs`);
  }
  console.log(`API Base URL: http://localhost:${port}/api`);
}

bootstrap();
