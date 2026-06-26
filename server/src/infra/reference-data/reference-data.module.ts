import { Module } from '@nestjs/common';
import { ReferenceDataSeederService } from './reference-data-seeder.service';

// PrismaService is provided by the global PrismaModule, so no imports needed.
@Module({
  providers: [ReferenceDataSeederService],
})
export class ReferenceDataModule {}
