// src/prisma/prisma.service.ts
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

// Queries slower than this (ms) are logged at WARN. Override via env.
const SLOW_QUERY_THRESHOLD_MS =
  Number(process.env.SLOW_QUERY_THRESHOLD_MS) || 200;

@Injectable()
export class PrismaService
  extends PrismaClient<{
    log: [
      { emit: 'event'; level: 'query' },
      { emit: 'event'; level: 'warn' },
      { emit: 'event'; level: 'error' },
    ];
  }>
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'warn' },
        { emit: 'event', level: 'error' },
      ],
    });
  }

  async onModuleInit() {
    // Surface slow queries so performance regressions are visible in logs.
    // Routed through the NestJS logger, which is backed by winston (see main.ts).
    this.$on('query', (event: Prisma.QueryEvent) => {
      if (event.duration >= SLOW_QUERY_THRESHOLD_MS) {
        this.logger.warn(`Slow query (${event.duration}ms): ${event.query}`);
      }
    });

    this.$on('warn', (event: Prisma.LogEvent) => {
      this.logger.warn(event.message);
    });

    this.$on('error', (event: Prisma.LogEvent) => {
      this.logger.error(event.message);
    });

    await this.$connect();
    this.logger.log('Database connected successfully');
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Database disconnected');
  }

  async cleanDatabase() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot clean database in production');
    }

    // Delete in reverse order of dependencies
    await this.$transaction([
      this.preThesisApplication.deleteMany(),
      this.verificationBatch.deleteMany(),
      this.preThesisTopic.deleteMany(),
      this.user.deleteMany(),
    ]);
  }
}
