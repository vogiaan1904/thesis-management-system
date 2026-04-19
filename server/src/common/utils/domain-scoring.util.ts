import { PrismaService } from '../../infra/prisma/prisma.service';

export interface DomainMatchResult {
  /** Number of direct domain ID overlaps */
  exactCount: number;
  /** Number of same-group-but-not-exact matches (deduplicated) */
  groupCount: number;
  /** Combined score: exactCount * 1.0 + groupCount * 0.5 */
  tieredScore: number;
}

/**
 * Pre-fetch the domain-to-groups mapping from the database.
 * Returns Map<domainId, Set<groupId>>.
 * Call once per request/batch, then pass to computeDomainMatchScore.
 */
export async function buildDomainGroupMap(
  prisma: PrismaService,
): Promise<Map<string, Set<string>>> {
  const memberships = await prisma.domainGroupMember.findMany({
    select: { domainId: true, groupId: true },
  });
  const map = new Map<string, Set<string>>();
  for (const m of memberships) {
    if (!map.has(m.domainId)) map.set(m.domainId, new Set());
    map.get(m.domainId)!.add(m.groupId);
  }
  return map;
}

/**
 * Compute a tiered domain match score between two sets of domain IDs.
 *
 * - Exact match (same domain ID): weight 1.0
 * - Same-group match (different domain, shared group): weight 0.5
 * - No relationship: 0
 *
 * Group matches are deduplicated: each target domain counts at most once.
 */
export function computeDomainMatchScore(
  sourceDomainIds: Set<string>,
  targetDomainIds: Set<string>,
  domainToGroups: Map<string, Set<string>>,
): DomainMatchResult {
  let exactCount = 0;
  const groupMatchedTargets = new Set<string>();

  for (const sourceId of sourceDomainIds) {
    if (targetDomainIds.has(sourceId)) {
      exactCount++;
      continue;
    }

    const sourceGroups = domainToGroups.get(sourceId);
    if (!sourceGroups) continue;

    for (const targetId of targetDomainIds) {
      // Skip if this target was already counted as exact or group match
      if (sourceDomainIds.has(targetId)) continue;
      if (groupMatchedTargets.has(targetId)) continue;

      const targetGroups = domainToGroups.get(targetId);
      if (!targetGroups) continue;

      for (const gId of sourceGroups) {
        if (targetGroups.has(gId)) {
          groupMatchedTargets.add(targetId);
          break;
        }
      }
    }
  }

  const groupCount = groupMatchedTargets.size;
  const tieredScore = exactCount * 1.0 + groupCount * 0.5;

  return { exactCount, groupCount, tieredScore };
}
