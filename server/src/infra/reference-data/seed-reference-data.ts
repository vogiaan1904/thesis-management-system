// server/src/infra/reference-data/seed-reference-data.ts
import { PrismaClient } from '@prisma/client';
import { DOMAIN_TAXONOMY, BATCH_CREDIT_REQUIREMENTS } from './reference-data';

// Only the delegates we touch — lets PrismaService, a raw PrismaClient, and the
// test mock all satisfy the parameter without log-generic assignability noise.
export type SeedPrisma = Pick<
  PrismaClient,
  'domain' | 'domainGroup' | 'domainGroupMember' | 'batchCreditRequirement'
>;

export interface ReferenceDataSeedResult {
  domainIdByName: Record<string, string>;
  groupIdByName: Record<string, string>;
  counts: {
    domains: number;
    groups: number;
    memberships: number;
    batchRequirements: number;
  };
}

type SeedLogger = { log: (msg: string) => void };

export async function seedReferenceData(
  prisma: SeedPrisma,
  logger: SeedLogger = console,
): Promise<ReferenceDataSeedResult> {
  // 1. Domains (deduped across groups), pre-classified, idempotent bulk insert.
  const domainNames = [...new Set(DOMAIN_TAXONOMY.flatMap((g) => g.domains))];
  await prisma.domain.createMany({
    data: domainNames.map((name) => ({
      name,
      needsGroupClassification: false,
    })),
    skipDuplicates: true,
  });
  const domainRows = await prisma.domain.findMany({
    where: { name: { in: domainNames } },
    select: { id: true, name: true },
  });
  const domainIdByName: Record<string, string> = {};
  for (const d of domainRows) domainIdByName[d.name] = d.id;

  // 2. Groups — upsert keeps description in sync; collect ids for memberships.
  const groupIdByName: Record<string, string> = {};
  for (const def of DOMAIN_TAXONOMY) {
    const group = await prisma.domainGroup.upsert({
      where: { name: def.group },
      update: { description: def.description },
      create: { name: def.group, description: def.description },
    });
    groupIdByName[def.group] = group.id;
  }

  // 3. Memberships — idempotent bulk insert of (groupId, domainId) pairs.
  const membershipRows = DOMAIN_TAXONOMY.flatMap((def) =>
    def.domains
      .filter((name) => domainIdByName[name])
      .map((name) => ({
        groupId: groupIdByName[def.group],
        domainId: domainIdByName[name],
      })),
  );
  await prisma.domainGroupMember.createMany({
    data: membershipRows,
    skipDuplicates: true,
  });

  // 4. Batch credit requirements — ensure-exists, never overwrite operator edits.
  for (const req of BATCH_CREDIT_REQUIREMENTS) {
    await prisma.batchCreditRequirement.upsert({
      where: {
        batchYear_major: { batchYear: req.batchYear, major: req.major },
      },
      update: {},
      create: req,
    });
  }

  const counts = {
    domains: domainNames.length,
    groups: DOMAIN_TAXONOMY.length,
    memberships: membershipRows.length,
    batchRequirements: BATCH_CREDIT_REQUIREMENTS.length,
  };
  logger.log(
    `[reference-data] ensured ${counts.domains} domains, ${counts.groups} groups, ` +
      `${counts.memberships} memberships, ${counts.batchRequirements} batch requirements`,
  );
  return { domainIdByName, groupIdByName, counts };
}
