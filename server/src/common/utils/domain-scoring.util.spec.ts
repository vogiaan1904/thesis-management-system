import {
  computeDomainMatchScore,
  buildDomainGroupMap,
} from './domain-scoring.util';
import { createMockPrismaService } from '../../test/helpers/prisma.mock';

describe('domain-scoring.util', () => {
  describe('computeDomainMatchScore', () => {
    // Group map: d1,d2 in group g1; d3,d4 in group g2; d2,d3 share group g3
    const domainToGroups = new Map<string, Set<string>>([
      ['d1', new Set(['g1'])],
      ['d2', new Set(['g1', 'g3'])],
      ['d3', new Set(['g2', 'g3'])],
      ['d4', new Set(['g2'])],
      ['d5', new Set<string>()], // in no groups effectively (empty set)
    ]);

    it('should return zeros when both sets are empty', () => {
      const result = computeDomainMatchScore(
        new Set(),
        new Set(),
        domainToGroups,
      );
      expect(result).toEqual({ exactCount: 0, groupCount: 0, tieredScore: 0 });
    });

    it('should return zeros when source is empty', () => {
      const result = computeDomainMatchScore(
        new Set(),
        new Set(['d1', 'd2']),
        domainToGroups,
      );
      expect(result).toEqual({ exactCount: 0, groupCount: 0, tieredScore: 0 });
    });

    it('should return zeros when target is empty', () => {
      const result = computeDomainMatchScore(
        new Set(['d1', 'd2']),
        new Set(),
        domainToGroups,
      );
      expect(result).toEqual({ exactCount: 0, groupCount: 0, tieredScore: 0 });
    });

    it('should return zeros when there is no overlap', () => {
      // d1 is in g1, d4 is in g2 — no shared groups
      const result = computeDomainMatchScore(
        new Set(['d1']),
        new Set(['d4']),
        domainToGroups,
      );
      expect(result).toEqual({ exactCount: 0, groupCount: 0, tieredScore: 0 });
    });

    it('should count exact matches only', () => {
      const result = computeDomainMatchScore(
        new Set(['d1', 'd2']),
        new Set(['d1', 'd2']),
        domainToGroups,
      );
      expect(result).toEqual({ exactCount: 2, groupCount: 0, tieredScore: 2 });
    });

    it('should count group matches only', () => {
      // d1 and d2 share group g1
      const result = computeDomainMatchScore(
        new Set(['d1']),
        new Set(['d2']),
        domainToGroups,
      );
      expect(result).toEqual({
        exactCount: 0,
        groupCount: 1,
        tieredScore: 0.5,
      });
    });

    it('should handle mixed exact and group matches', () => {
      // source: d1, d3; target: d1, d2
      // d1 → exact match
      // d3 shares g3 with d2 → group match
      const result = computeDomainMatchScore(
        new Set(['d1', 'd3']),
        new Set(['d1', 'd2']),
        domainToGroups,
      );
      expect(result).toEqual({
        exactCount: 1,
        groupCount: 1,
        tieredScore: 1.5,
      });
    });

    it('should deduplicate group matches per target domain', () => {
      // source: d1, d2 (both in g1); target: d4 (in g2 only)
      // Neither d1 nor d2 share a group with d4
      const result = computeDomainMatchScore(
        new Set(['d1', 'd2']),
        new Set(['d4']),
        domainToGroups,
      );
      expect(result).toEqual({ exactCount: 0, groupCount: 0, tieredScore: 0 });
    });

    it('should not double-count a target that is both exact and could be group-matched', () => {
      // source: d2, d3; target: d2, d3
      // d2 exact, d3 exact — no group matches (all are exact)
      const result = computeDomainMatchScore(
        new Set(['d2', 'd3']),
        new Set(['d2', 'd3']),
        domainToGroups,
      );
      expect(result).toEqual({ exactCount: 2, groupCount: 0, tieredScore: 2 });
    });

    it('should skip domains not in the group map', () => {
      const result = computeDomainMatchScore(
        new Set(['unknown1']),
        new Set(['unknown2']),
        domainToGroups,
      );
      expect(result).toEqual({ exactCount: 0, groupCount: 0, tieredScore: 0 });
    });

    it('should handle domain with empty group set', () => {
      // d5 has an empty group set
      const result = computeDomainMatchScore(
        new Set(['d5']),
        new Set(['d1']),
        domainToGroups,
      );
      expect(result).toEqual({ exactCount: 0, groupCount: 0, tieredScore: 0 });
    });

    it('should handle empty group map', () => {
      const result = computeDomainMatchScore(
        new Set(['d1', 'd2']),
        new Set(['d1', 'd3']),
        new Map(),
      );
      // d1 is exact; d2 has no group info so no group match for d3
      expect(result).toEqual({ exactCount: 1, groupCount: 0, tieredScore: 1 });
    });
  });

  describe('buildDomainGroupMap', () => {
    it('should build a map from database memberships', async () => {
      const prisma = createMockPrismaService();
      prisma.domainGroupMember.findMany.mockResolvedValue([
        { domainId: 'd1', groupId: 'g1' },
        { domainId: 'd1', groupId: 'g2' },
        { domainId: 'd2', groupId: 'g1' },
      ]);

      const result = await buildDomainGroupMap(prisma as any);

      expect(result.size).toBe(2);
      expect(result.get('d1')).toEqual(new Set(['g1', 'g2']));
      expect(result.get('d2')).toEqual(new Set(['g1']));
    });

    it('should return empty map when no memberships exist', async () => {
      const prisma = createMockPrismaService();
      prisma.domainGroupMember.findMany.mockResolvedValue([]);

      const result = await buildDomainGroupMap(prisma as any);
      expect(result.size).toBe(0);
    });
  });
});
