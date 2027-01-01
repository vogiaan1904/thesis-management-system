jest.mock('./seed-reference-data');

import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { ReferenceDataSeederService } from './reference-data-seeder.service';
import { seedReferenceData } from './seed-reference-data';

const mockedSeed = seedReferenceData as jest.MockedFunction<
  typeof seedReferenceData
>;

describe('ReferenceDataSeederService', () => {
  let service: ReferenceDataSeederService;
  let prisma: ReturnType<typeof createMockPrismaService>;
  const originalEnv = process.env.NODE_ENV;

  beforeEach(async () => {
    prisma = createMockPrismaService();
    mockedSeed.mockReset();
    mockedSeed.mockResolvedValue({
      domainIdByName: {},
      groupIdByName: {},
      counts: { domains: 0, groups: 0, memberships: 0, batchRequirements: 0 },
    });
    const moduleRef = await Test.createTestingModule({
      providers: [
        ReferenceDataSeederService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(ReferenceDataSeederService);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('seeds reference data on bootstrap outside test env', async () => {
    process.env.NODE_ENV = 'production';
    await service.onApplicationBootstrap();
    expect(mockedSeed).toHaveBeenCalledTimes(1);
    expect(mockedSeed).toHaveBeenCalledWith(prisma, expect.anything());
  });

  it('skips seeding when NODE_ENV is test', async () => {
    process.env.NODE_ENV = 'test';
    await service.onApplicationBootstrap();
    expect(mockedSeed).not.toHaveBeenCalled();
  });

  it('does not throw if seeding fails (logs and continues)', async () => {
    process.env.NODE_ENV = 'production';
    mockedSeed.mockRejectedValueOnce(new Error('db down'));
    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
  });
});
