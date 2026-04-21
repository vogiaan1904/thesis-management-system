import { Module } from '@nestjs/common';
import { DomainGroupsController } from './domain-groups.controller';
import { DomainGroupsService } from './domain-groups.service';

@Module({
  controllers: [DomainGroupsController],
  providers: [DomainGroupsService],
  exports: [DomainGroupsService],
})
export class DomainGroupsModule {}
