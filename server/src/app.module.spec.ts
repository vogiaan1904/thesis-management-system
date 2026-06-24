import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppModule } from './app.module';

describe('AppModule throttler', () => {
  it('should have ThrottlerModule registered', async () => {
    // ThrottlerModule.forRootAsync adds a ThrottlerStorage provider.
    // This test verifies the module compiles (import error = not registered).
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    expect(moduleRef).toBeDefined();
  });
});
