import {
  ReviewerCapacity,
  ReviewerMatchEdge,
  matchReviewers,
} from './reviewer-matching.util';

function rev(
  reviewerId: string,
  remainingCapacity: number,
  existingWorkload = 0,
): ReviewerCapacity {
  return { reviewerId, remainingCapacity, existingWorkload };
}

function edge(
  thesisId: string,
  reviewerId: string,
  tieredScore = 1,
): ReviewerMatchEdge {
  return { thesisId, reviewerId, tieredScore };
}

describe('matchReviewers (MCMF reviewer assignment)', () => {
  it('returns empty result when there are no theses', () => {
    const result = matchReviewers({
      thesisIds: [],
      reviewers: [rev('r1', 5)],
      edges: [],
      domainWeight: 3,
      balanceWeight: 1,
    });
    expect(result.assignments.size).toBe(0);
    expect(result.unassignedThesisIds).toHaveLength(0);
  });

  it('beats greedy on the niche-domain starvation case', () => {
    // Thesis A matches only reviewer X (niche). Thesis B matches both X and Y.
    // A greedy that processes B first may take X for B (highest score) and
    // strand A. The optimal complete assignment is X→A, Y→B.
    const result = matchReviewers({
      thesisIds: ['B', 'A'], // B first to bait a naive greedy
      reviewers: [rev('X', 5), rev('Y', 5)],
      edges: [
        edge('B', 'X', 1),
        edge('B', 'Y', 1),
        edge('A', 'X', 1), // A's only option
      ],
      domainWeight: 3,
      balanceWeight: 1,
    });

    expect(result.unassignedThesisIds).toHaveLength(0);
    expect(result.assignments.get('A')).toBe('X');
    expect(result.assignments.get('B')).toBe('Y');
  });

  it('balances load evenly with convex penalty (6 theses → 2/2/2)', () => {
    const thesisIds = ['t0', 't1', 't2', 't3', 't4', 't5'];
    const reviewers = [rev('a', 6), rev('b', 6), rev('c', 6)];
    const edges = thesisIds.flatMap((t) =>
      reviewers.map((r) => edge(t, r.reviewerId, 1)),
    );

    const result = matchReviewers({
      thesisIds,
      reviewers,
      edges,
      domainWeight: 3,
      balanceWeight: 1,
    });

    const counts = new Map<string, number>();
    for (const r of result.assignments.values()) {
      counts.set(r, (counts.get(r) ?? 0) + 1);
    }
    expect(result.unassignedThesisIds).toHaveLength(0);
    expect([...counts.values()].sort()).toEqual([2, 2, 2]);
  });

  it('respects capacity and reports overflow as unassigned', () => {
    // 5 theses, only one eligible reviewer with remaining capacity 3.
    const thesisIds = ['t0', 't1', 't2', 't3', 't4'];
    const result = matchReviewers({
      thesisIds,
      reviewers: [rev('b', 3)],
      edges: thesisIds.map((t) => edge(t, 'b', 1)),
      domainWeight: 3,
      balanceWeight: 1,
    });

    expect(result.assignments.size).toBe(3);
    expect(result.unassignedThesisIds).toHaveLength(2);
  });

  it('assigns a thesis even with zero domain match when it is the only option', () => {
    const result = matchReviewers({
      thesisIds: ['t1'],
      reviewers: [rev('b', 5)],
      edges: [edge('t1', 'b', 0)],
      domainWeight: 3,
      balanceWeight: 1,
    });
    expect(result.assignments.get('t1')).toBe('b');
    expect(result.unassignedThesisIds).toHaveLength(0);
  });

  it('leaves a thesis unassigned when it has no eligible reviewer', () => {
    const result = matchReviewers({
      thesisIds: ['t1'],
      reviewers: [rev('b', 5)],
      edges: [], // no eligible pair (e.g. only the supervisor matched)
      domainWeight: 3,
      balanceWeight: 1,
    });
    expect(result.assignments.size).toBe(0);
    expect(result.unassignedThesisIds).toEqual(['t1']);
  });

  it('leaves a thesis unassigned when the only reviewer is at capacity', () => {
    const result = matchReviewers({
      thesisIds: ['t1'],
      reviewers: [rev('b', 0, 5)], // remainingCapacity 0
      edges: [edge('t1', 'b', 1)],
      domainWeight: 3,
      balanceWeight: 1,
    });
    expect(result.assignments.size).toBe(0);
    expect(result.unassignedThesisIds).toEqual(['t1']);
  });

  it('prefers the higher domain match when capacity is not the bottleneck', () => {
    // Both reviewers can take t1, but X has the better domain score.
    const result = matchReviewers({
      thesisIds: ['t1'],
      reviewers: [rev('x', 5), rev('y', 5)],
      edges: [edge('t1', 'x', 2), edge('t1', 'y', 0.5)],
      domainWeight: 3,
      balanceWeight: 1,
    });
    expect(result.assignments.get('t1')).toBe('x');
  });

  it('favors the less-loaded reviewer under high balanceWeight', () => {
    // 2 theses, equal domain match. Fresh reviewer (load 0) vs loaded (load 3).
    // High balanceWeight should send both to the fresh reviewer because the
    // loaded reviewer's marginal penalty stays higher.
    const result = matchReviewers({
      thesisIds: ['t1', 't2'],
      reviewers: [rev('fresh', 5, 0), rev('loaded', 5, 3)],
      edges: [
        edge('t1', 'fresh', 1),
        edge('t1', 'loaded', 1),
        edge('t2', 'fresh', 1),
        edge('t2', 'loaded', 1),
      ],
      domainWeight: 3,
      balanceWeight: 5,
    });
    expect(result.assignments.get('t1')).toBe('fresh');
    expect(result.assignments.get('t2')).toBe('fresh');
  });

  it('is deterministic across runs for identical input', () => {
    const thesisIds = ['t0', 't1', 't2'];
    const reviewers = [rev('a', 2), rev('b', 2), rev('c', 2)];
    const edges = thesisIds.flatMap((t) =>
      reviewers.map((r) => edge(t, r.reviewerId, 1)),
    );
    const input = {
      thesisIds,
      reviewers,
      edges,
      domainWeight: 3,
      balanceWeight: 1,
    };

    const a = matchReviewers(input);
    const b = matchReviewers(input);
    expect([...a.assignments.entries()]).toEqual([...b.assignments.entries()]);
  });
});
