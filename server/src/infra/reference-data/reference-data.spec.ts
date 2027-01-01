// server/src/infra/reference-data/reference-data.spec.ts
import { DOMAIN_TAXONOMY, BATCH_CREDIT_REQUIREMENTS } from './reference-data';

describe('reference-data constants', () => {
  it('has groups, each with a name, description and at least one domain', () => {
    expect(DOMAIN_TAXONOMY.length).toBeGreaterThan(0);
    for (const g of DOMAIN_TAXONOMY) {
      expect(g.group.trim()).not.toEqual('');
      expect(g.description.trim()).not.toEqual('');
      expect(g.domains.length).toBeGreaterThan(0);
      expect(g.domains.every((d) => d.trim() !== '')).toBe(true);
    }
  });

  it('lists no duplicate domain name within a single group', () => {
    for (const g of DOMAIN_TAXONOMY) {
      expect(new Set(g.domains).size).toBe(g.domains.length);
    }
  });

  it('builds 35 batch requirements (7 years x 5 majors), unique per (year, major)', () => {
    expect(BATCH_CREDIT_REQUIREMENTS).toHaveLength(35);
    const keys = BATCH_CREDIT_REQUIREMENTS.map(
      (r) => `${r.batchYear}-${r.major}`,
    );
    expect(new Set(keys).size).toBe(35);
    for (const r of BATCH_CREDIT_REQUIREMENTS) {
      expect(r.thesisCourseCredits).toBe(10);
      expect(r.minimumPercentage).toBeCloseTo(0.9);
      expect(r.totalRequiredCredits).toBeGreaterThan(0);
    }
  });
});
