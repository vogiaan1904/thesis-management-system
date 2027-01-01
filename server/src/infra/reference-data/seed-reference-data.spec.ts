// server/src/infra/reference-data/seed-reference-data.spec.ts
import { createMockPrismaService } from '../../test/helpers/prisma.mock';
import { seedReferenceData } from './seed-reference-data';
import { DOMAIN_TAXONOMY, BATCH_CREDIT_REQUIREMENTS } from './reference-data';

describe('seedReferenceData', () => {
  let prisma: ReturnType<typeof createMockPrismaService>;

  beforeEach(() => {
    prisma = createMockPrismaService();
    prisma.domain.createMany.mockResolvedValue({ count: 0 });
    // findMany returns an id for every unique catalog domain name.
    const names = [...new Set(DOMAIN_TAXONOMY.flatMap((g) => g.domains))];
    prisma.domain.findMany.mockResolvedValue(
      names.map((name) => ({ id: `d-${name}`, name })),
    );
    prisma.domainGroup.upsert.mockImplementation(({ create }: any) =>
      Promise.resolve({ id: `g-${create.name}`, name: create.name }),
    );
    prisma.domainGroupMember.createMany.mockResolvedValue({ count: 0 });
    prisma.batchCreditRequirement.upsert.mockResolvedValue({});
  });

  const run = () => seedReferenceData(prisma as any, { log: () => {} });

  it('bulk-inserts deduped domains, all pre-classified, skipping duplicates', async () => {
    await run();
    expect(prisma.domain.createMany).toHaveBeenCalledTimes(1);
    const arg = prisma.domain.createMany.mock.calls[0][0];
    expect(arg.skipDuplicates).toBe(true);
    const seededNames = arg.data.map((d: any) => d.name);
    expect(new Set(seededNames).size).toBe(seededNames.length); // deduped
    expect(
      arg.data.every((d: any) => d.needsGroupClassification === false),
    ).toBe(true);
  });

  it('upserts every group and bulk-inserts memberships with skipDuplicates', async () => {
    await run();
    expect(prisma.domainGroup.upsert).toHaveBeenCalledTimes(
      DOMAIN_TAXONOMY.length,
    );
    expect(prisma.domainGroupMember.createMany).toHaveBeenCalledTimes(1);
    expect(
      prisma.domainGroupMember.createMany.mock.calls[0][0].skipDuplicates,
    ).toBe(true);
  });

  it('upserts all batch requirements keyed by (batchYear, major)', async () => {
    await run();
    expect(prisma.batchCreditRequirement.upsert).toHaveBeenCalledTimes(
      BATCH_CREDIT_REQUIREMENTS.length,
    );
    const firstWhere =
      prisma.batchCreditRequirement.upsert.mock.calls[0][0].where;
    expect(firstWhere).toHaveProperty('batchYear_major');
  });

  it('is non-destructive (never deletes) and returns the name->id maps', async () => {
    const result = await run();
    expect(prisma.domain.deleteMany).not.toHaveBeenCalled();
    expect(prisma.domainGroupMember.deleteMany).not.toHaveBeenCalled();
    expect(Object.keys(result.domainIdByName).length).toBeGreaterThan(0);
    expect(result.counts.batchRequirements).toBe(
      BATCH_CREDIT_REQUIREMENTS.length,
    );
  });
});
