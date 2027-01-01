import {
  ChairCandidate,
  ClusterChairContext,
  checkChairCardinality,
  findChairAssignment,
} from './chair-matching.util';

function ctx(opts: Partial<ClusterChairContext> = {}): ClusterChairContext {
  return {
    supervisorIds: opts.supervisorIds ?? new Set(),
    mandatoryReviewerIds: opts.mandatoryReviewerIds ?? new Set(),
    hasRoomForExternalChair: opts.hasRoomForExternalChair ?? true,
  };
}

describe('checkChairCardinality', () => {
  it('returns null when no theses are eligible', () => {
    expect(
      checkChairCardinality(0, 8, [{ userId: 'a', maxCouncils: 1 }]),
    ).toBeNull();
  });

  it('flags zero chair candidates', () => {
    const result = checkChairCardinality(10, 8, []);
    expect(result).not.toBeNull();
    expect(result!.minCouncilsNeeded).toBe(2);
  });

  it('passes when at least one candidate is uncapped', () => {
    expect(
      checkChairCardinality(40, 8, [
        { userId: 'a', maxCouncils: 1 },
        { userId: 'b' }, // uncapped — unbounded capacity
      ]),
    ).toBeNull();
  });

  it('flags when sum of caps is below min councils', () => {
    // 20 theses / 8 per council = 3 councils minimum; caps sum to 2
    const result = checkChairCardinality(20, 8, [
      { userId: 'a', maxCouncils: 1 },
      { userId: 'b', maxCouncils: 1 },
    ]);
    expect(result).not.toBeNull();
    expect(result!.minCouncilsNeeded).toBe(3);
    expect(result!.totalChairCapacity).toBe(2);
  });

  it('passes when capacity equals min councils', () => {
    expect(
      checkChairCardinality(16, 8, [
        { userId: 'a', maxCouncils: 1 },
        { userId: 'b', maxCouncils: 1 },
      ]),
    ).toBeNull();
  });
});

describe('findChairAssignment', () => {
  it('assigns each cluster to a distinct chair when each chair is capped at 1', () => {
    // Three caps of 1 force three distinct chairs.
    const clusters = [ctx(), ctx(), ctx()];
    const chairs: ChairCandidate[] = [
      { userId: 'a', maxCouncils: 1 },
      { userId: 'b', maxCouncils: 1 },
      { userId: 'c', maxCouncils: 1 },
    ];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(true);
    expect(result.assignments.size).toBe(3);
    const assigned = new Set(result.assignments.values());
    expect(assigned.size).toBe(3);
  });

  it('respects per-chair maxCouncils caps', () => {
    const clusters = [ctx(), ctx(), ctx()];
    const chairs: ChairCandidate[] = [
      { userId: 'a', maxCouncils: 2 },
      { userId: 'b', maxCouncils: 1 },
    ];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(true);
    const usage = new Map<string, number>();
    for (const id of result.assignments.values()) {
      usage.set(id, (usage.get(id) ?? 0) + 1);
    }
    expect(usage.get('a')).toBe(2);
    expect(usage.get('b')).toBe(1);
  });

  it('detects infeasibility when total capacity is too low (case A/B)', () => {
    const clusters = [ctx(), ctx(), ctx()];
    const chairs: ChairCandidate[] = [
      { userId: 'a', maxCouncils: 1 },
      { userId: 'b', maxCouncils: 1 },
    ];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(false);
    expect(result.infeasibleClusters.length).toBe(1);
  });

  it('rejects a chair who supervises a thesis in the cluster (case C)', () => {
    // Chair 'a' supervises in every cluster — paper capacity 3 but real
    // eligibility 0.
    const clusters = [
      ctx({ supervisorIds: new Set(['a']) }),
      ctx({ supervisorIds: new Set(['a']) }),
      ctx({ supervisorIds: new Set(['a']) }),
    ];
    const chairs: ChairCandidate[] = [{ userId: 'a', maxCouncils: 3 }];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(false);
    expect(result.infeasibleClusters.length).toBe(3);
    expect(result.infeasibleClusters[0].rejectedChairs[0].reason).toMatch(
      /supervises/,
    );
  });

  it('solves the matching pitfall greedy would miss (case D)', () => {
    // Chair 'a' is eligible for both clusters; chair 'b' is eligible only
    // for cluster 0 (supervises in cluster 1). Greedy that picks 'a' for
    // cluster 0 first leaves cluster 1 unchaired. Max-flow finds a->1, b->0.
    const clusters = [
      ctx({ mandatoryReviewerIds: new Set(['a', 'b']) }),
      ctx({
        mandatoryReviewerIds: new Set(['a']),
        supervisorIds: new Set(['b']),
      }),
    ];
    const chairs: ChairCandidate[] = [
      { userId: 'a', maxCouncils: 1 },
      { userId: 'b', maxCouncils: 1 },
    ];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(true);
    expect(result.assignments.get(0)).toBe('b');
    expect(result.assignments.get(1)).toBe('a');
  });

  it('rejects external chair when no seat is available', () => {
    // mandatory reviewers fill the seats and 'a' is not among them.
    const clusters = [
      ctx({
        mandatoryReviewerIds: new Set(['r1', 'r2', 'r3']),
        hasRoomForExternalChair: false,
      }),
    ];
    const chairs: ChairCandidate[] = [{ userId: 'a', maxCouncils: 1 }];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(false);
    expect(result.infeasibleClusters[0].rejectedChairs[0].reason).toMatch(
      /no free seat/,
    );
  });

  it('handles a single uncapped chair across many clusters', () => {
    const clusters = [ctx(), ctx(), ctx(), ctx()];
    const chairs: ChairCandidate[] = [{ userId: 'a' }];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(true);
    expect(result.assignments.size).toBe(4);
    for (const id of result.assignments.values()) expect(id).toBe('a');
  });

  it('balances load across uncapped chairs (no single chair takes all)', () => {
    // 4 clusters, 4 uncapped chairs. Original greedy preferred fewest-assigned;
    // the matcher reproduces that via min-balanced supply = ceil(4/4) = 1, so
    // every chair gets exactly one cluster.
    const clusters = [ctx(), ctx(), ctx(), ctx()];
    const chairs: ChairCandidate[] = [
      { userId: 'a' },
      { userId: 'b' },
      { userId: 'c' },
      { userId: 'd' },
    ];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(true);
    const usage = new Map<string, number>();
    for (const id of result.assignments.values()) {
      usage.set(id, (usage.get(id) ?? 0) + 1);
    }
    // Max load should be ceil(K / numUncapped) = 1
    for (const count of usage.values()) expect(count).toBe(1);
    expect(usage.size).toBe(4);
  });

  it('grows uncapped supply on infeasibility (balance loses to feasibility)', () => {
    // 3 clusters; only chair 'a' is eligible for cluster 2. min-balanced
    // supply = ceil(3/2) = 2 isn't enough for 'a' to take cluster 2 AND
    // half of the others. Matcher grows supply until feasible.
    const clusters = [
      ctx(),
      ctx(),
      ctx({ supervisorIds: new Set(['b']) }), // b can't chair cluster 2
    ];
    const chairs: ChairCandidate[] = [{ userId: 'a' }, { userId: 'b' }];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(true);
    expect(result.assignments.get(2)).toBe('a');
  });

  it('returns trivially feasible for zero clusters', () => {
    const result = findChairAssignment([], [{ userId: 'a' }]);
    expect(result.feasible).toBe(true);
    expect(result.assignments.size).toBe(0);
  });

  it('prefers seating a reviewer as chair over an external one (no new seat)', () => {
    // 'r1' is a mandatory reviewer AND a chair candidate; 'e1' is external.
    // The cost-aware matcher prefers the reviewer-chair (cost 0) even though
    // the external candidate is listed first.
    const clusters = [
      ctx({
        mandatoryReviewerIds: new Set(['r1']),
        hasRoomForExternalChair: true,
      }),
    ];
    const chairs: ChairCandidate[] = [{ userId: 'e1' }, { userId: 'r1' }];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(true);
    expect(result.assignments.get(0)).toBe('r1');
  });

  it('prefers a reviewer-chair even at higher load (reviewer cost dominates balance)', () => {
    // Both clusters share reviewer 'r1'. Balancing alone would push the second
    // council onto the idle external 'e1', but seating a reviewer (cost 0)
    // always beats an external seat, so 'r1' chairs both.
    const clusters = [
      ctx({ mandatoryReviewerIds: new Set(['r1']) }),
      ctx({ mandatoryReviewerIds: new Set(['r1']) }),
    ];
    const chairs: ChairCandidate[] = [{ userId: 'r1' }, { userId: 'e1' }];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(true);
    expect(result.assignments.get(0)).toBe('r1');
    expect(result.assignments.get(1)).toBe('r1');
  });

  it('uses an external chair when no reviewer is chair-eligible', () => {
    // 'r1' reviews but is not a chair candidate; only external 'e1' can chair.
    const clusters = [ctx({ mandatoryReviewerIds: new Set(['r1']) })];
    const chairs: ChairCandidate[] = [{ userId: 'e1' }];
    const result = findChairAssignment(clusters, chairs);
    expect(result.feasible).toBe(true);
    expect(result.assignments.get(0)).toBe('e1');
  });
});
