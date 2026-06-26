import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { seedReferenceData } from './seed-reference-data';

@Injectable()
export class ReferenceDataSeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ReferenceDataSeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    // Tests manage their own DB state; never auto-seed under jest.
    if (process.env.NODE_ENV === 'test') return;
    try {
      await seedReferenceData(this.prisma, {
        log: (msg) => this.logger.log(msg),
      });
    } catch (err) {
      // Reference data is non-critical to boot — log and let the app start.
      this.logger.error(
        `Failed to seed reference data on startup: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }
}
