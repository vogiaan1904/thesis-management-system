import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from './common/decorators/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  // Liveness probe for the Compose healthcheck and deploy smoke tests.
  // Public so it is reachable without a JWT. Intentionally does NOT touch
  // the database or Redis — a liveness probe must not flap on dependency hiccups.
  @Public()
  @Get('health')
  health(): { status: 'ok'; timestamp: string } {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
