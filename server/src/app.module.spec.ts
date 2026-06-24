import { Test } from '@nestjs/testing';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

describe('ThrottlerModule registration smoke test', () => {
  it('should compile with ThrottlerModule', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ name: 'short', ttl: 60000, limit: 60 }],
        }),
      ],
      providers: [ThrottlerGuard],
    }).compile();
    expect(moduleRef).toBeDefined();
  });
});
