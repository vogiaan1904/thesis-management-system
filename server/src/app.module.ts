import { MailerModule } from '@nestjs-modules/mailer';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import { BullModule } from '@nestjs/bull';
import { MiddlewareConsumer, Module, RequestMethod } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { join } from 'path';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { LoggerMiddleware } from './common/middlewares/logger.middleware';
import { StorageModule } from './infra/storage/storage.module';
import { ReferenceDataModule } from './infra/reference-data/reference-data.module';
import { AuthModule } from './modules/auth/auth.module';
import { BatchRequirementsModule } from './modules/batch-requirements/batch-requirements.module';
import { CourseEnrollmentsModule } from './modules/course-enrollments/course-enrollments.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PeriodsModule } from './modules/periods/periods.module';
import { PreThesisApplicationsModule } from './modules/pre-thesis-applications/pre-thesis-applications.module';
import { PreThesisModule } from './modules/pre-thesis/pre-thesis.module';
import { ThesisRegistrationFormsModule } from './modules/thesis-registration-forms/thesis-registration-forms.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ThesisModule } from './modules/thesis/thesis.module';
import { PreThesisTopicTemplatesModule } from './modules/pre-thesis-topic-templates/topic-templates.module';
import { PreThesisTopicsModule } from './modules/pre-thesis-topics/pre-thesis-topics.module';
import { VerificationDiscrepanciesModule } from './modules/verification-discrepancies/verification-discrepancies.module';
import { DomainsModule } from './modules/domains/domains.module';
import { DomainGroupsModule } from './modules/domain-groups/domain-groups.module';
import { InstructorsModule } from './modules/instructors/instructors.module';
import { ThesisReviewersModule } from './modules/thesis-reviewers/thesis-reviewers.module';
import { ThesisGradesModule } from './modules/thesis-grades/thesis-grades.module';
import { DefenseCouncilsModule } from './modules/defense-councils/defense-councils.module';
import { AiModule } from './modules/ai/ai.module';
import { PrismaModule } from './infra/prisma/prisma.module';
import { SharedModule } from './shared.module';
import { AppConfigService } from './shared/services/config.service';

@Module({
  imports: [
    SharedModule,
    ThrottlerModule.forRootAsync({
      useFactory: () => ({
        throttlers: [
          { name: 'short', ttl: 60000, limit: 60 }, // 60 req / min default
          { name: 'long', ttl: 900000, limit: 300 }, // 300 req / 15 min
        ],
      }),
    }),
    PrismaModule,
    StorageModule,
    ReferenceDataModule,
    BullModule.forRootAsync({
      useFactory: (configService: AppConfigService) => ({
        redis: {
          host: configService.redisConfig.host,
          port: configService.redisConfig.port,
          password: configService.redisConfig.password || undefined,
          db: configService.redisConfig.db,
        },
      }),
      inject: [AppConfigService],
    }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    MailerModule.forRootAsync({
      useFactory: (configService: AppConfigService) => ({
        transport: {
          host: configService.emailConfig.host,
          port: configService.emailConfig.port,
          secure: false,
          auth: {
            user: configService.emailConfig.user,
            pass: configService.emailConfig.password,
          },
        },
        defaults: {
          from: configService.emailConfig.from,
        },
        template: {
          dir: join(__dirname, 'templates'),
          adapter: new HandlebarsAdapter(),
          options: {
            strict: true,
          },
        },
      }),
      inject: [AppConfigService],
    }),

    // Feature modules
    AuthModule,
    PeriodsModule,
    PreThesisTopicTemplatesModule,
    PreThesisTopicsModule,
    PreThesisApplicationsModule,
    PreThesisModule,
    BatchRequirementsModule,
    NotificationsModule,
    ReportsModule,
    ThesisModule,
    ThesisRegistrationFormsModule,
    CourseEnrollmentsModule,
    VerificationDiscrepanciesModule,
    DomainsModule,
    DomainGroupsModule,
    InstructorsModule,
    ThesisReviewersModule,
    ThesisGradesModule,
    DefenseCouncilsModule,
    AiModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(LoggerMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
