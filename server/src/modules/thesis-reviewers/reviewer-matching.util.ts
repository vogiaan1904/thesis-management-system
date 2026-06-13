/**
 * Min-cost max-flow (MCMF) reviewer-to-thesis assignment.
 *
 * Solves: assign each thesis exactly one reviewer, where every reviewer has a
 * capacity (`remainingCapacity`), each eligible (thesis, reviewer) pair carries
 * a domain-match reward, and reviewer load should be balanced. This is the
 * unit-capacity special case of the assignment problem — a min-cost bipartite
 * b-matching / transportation problem — solvable optimally in polynomial time.
 *
 * Greedy best-match assignment is suboptimal and can strand a thesis whose only
 * eligible reviewer was spent on an easier thesis. This flow formulation is
 * exact: it maximizes the number of assigned theses first (completeness), then
 * minimizes total cost among all maximum assignments.
 *
 * Cost-weighted sibling of `defense-councils/chair-matching.util.ts` (which runs
 * an unweighted max-flow b-matching for chair assignment).
 *
 * ## The flow network
 *
 *   SOURCE ──cap 1, cost 0──▶ thesis_t
 *          ──cap 1, cost −(domainWeight · tieredScore · SCALE)──▶ reviewer_r   (eligible pairs only)
 *          ──[remainingCapacity parallel unit edges, j-th cost +(balanceWeight·(existingWorkload+j−1)·SCALE)]──▶ SINK
 *
 * The reviewer→sink edges use an increasing (convex) marginal cost so the solver
 * naturally spreads load; their total capacity hard-caps each reviewer at its
 * remaining capacity. Forbidden pairs (reviewer === supervisor, or reviewer not
 * in the pool) are simply absent from `edges`, so they cannot be assigned.
 *
 * The minimized objective is exactly
 *   −Σ(domainWeight · tieredScore) + Σ balanceWeight·(load penalties)
 * i.e. the same score the previous greedy maximized locally, now solved globally.
 */

/** A single eligible (thesis, reviewer) pairing with its raw tiered domain score. */
export interface ReviewerMatchEdge {
  thesisId: string;
  reviewerId: string;
  /** Tiered domain match score (exact = 1.0, same-group = 0.5). */
  tieredScore: number;
}

/** A reviewer candidate with remaining capacity for new assignments. */
export interface ReviewerCapacity {
  reviewerId: string;
  /** maxReviewLoad − existingWorkload, clamped to ≥ 0. */
  remainingCapacity: number;
  /** Existing assignments before this plan — anchors the convex load penalty. */
  existingWorkload: number;
}

export interface ReviewerMatchInput {
  thesisIds: string[];
  reviewers: ReviewerCapacity[];
  /** Eligible pairs only (non-supervisor, in-pool). */
  edges: ReviewerMatchEdge[];
  /** Weight applied to the tiered domain score (DOMAIN_MATCH_SCORE, e.g. 3). */
  domainWeight: number;
  /** Penalty per unit of reviewer load. Higher → stronger balancing. */
  balanceWeight: number;
}

export interface ReviewerMatchResult {
  /** thesisId → reviewerId for every assigned thesis. */
  assignments: Map<string, string>;
  /** Theses that received no reviewer (no eligible pair, or all at capacity). */
  unassignedThesisIds: string[];
}

/** Scale factor to turn fractional rewards/penalties into integer edge costs. */
const SCALE = 1000;

interface FlowEdge {
  to: number;
  cap: number;
  cost: number;
  /** Index of the paired residual edge in the adjacency of `to`. */
  rev: number;
}

/**
 * Compute the optimal reviewer assignment via min-cost max-flow.
 *
 * Determinism: theses and reviewers are processed in `thesisIds` / `reviewers`
 * order and adjacency is iterated in insertion order, so identical input yields
 * identical output across runs (stable plan regeneration).
 */
export function matchReviewers(input: ReviewerMatchInput): ReviewerMatchResult {
  const { thesisIds, reviewers, edges, domainWeight, balanceWeight } = input;

  const T = thesisIds.length;
  const R = reviewers.length;

  // Node numbering:
  //   0            = source
  //   1            = sink
  //   2..2+T-1     = thesis nodes
  //   2+T..2+T+R-1 = reviewer nodes
  const SOURCE = 0;
  const SINK = 1;
  const thesisNode = (i: number) => 2 + i;
  const reviewerNode = (j: number) => 2 + T + j;
  const N = 2 + T + R;

  const graph: FlowEdge[][] = Array.from({ length: N }, () => []);
  const addEdge = (u: number, v: number, cap: number, cost: number) => {
    graph[u].push({ to: v, cap, cost, rev: graph[v].length });
    graph[v].push({ to: u, cap: 0, cost: -cost, rev: graph[u].length - 1 });
  };

  const thesisIndex = new Map<string, number>();
  thesisIds.forEach((id, i) => thesisIndex.set(id, i));
  const reviewerIndex = new Map<string, number>();
  reviewers.forEach((r, j) => reviewerIndex.set(r.reviewerId, j));

  // SOURCE → thesis (cap 1, cost 0)
  for (let i = 0; i < T; i++) addEdge(SOURCE, thesisNode(i), 1, 0);

  // thesis → reviewer (cap 1, reward as negative cost) for each eligible pair
  for (const e of edges) {
    const i = thesisIndex.get(e.thesisId);
    const j = reviewerIndex.get(e.reviewerId);
    if (i === undefined || j === undefined) continue;
    const reward = Math.round(domainWeight * e.tieredScore * SCALE);
    addEdge(thesisNode(i), reviewerNode(j), 1, -reward);
  }

  // reviewer → SINK: convex split into remainingCapacity unit edges.
  // j-th new assignment (1-indexed) costs balanceWeight·(existingWorkload+j−1),
  // reproducing the greedy's "penalty uses the load before this assignment".
  for (let j = 0; j < R; j++) {
    const r = reviewers[j];
    for (let k = 0; k < r.remainingCapacity; k++) {
      const penalty = Math.round(
        balanceWeight * (r.existingWorkload + k) * SCALE,
      );
      addEdge(reviewerNode(j), SINK, 1, penalty);
    }
  }

  // Successive shortest paths via SPFA (Bellman-Ford queue) — handles the
  // negative-cost reward edges. The graph is a forward DAG with no negative
  // cycle, so each shortest-path augmentation keeps the flow min-cost.
  // We push max flow (assign as many theses as possible) regardless of path
  // cost sign, then read back the assignment.
  const dist = new Array<number>(N);
  const inQueue = new Array<boolean>(N);
  const prevNode = new Array<number>(N);
  const prevEdge = new Array<number>(N);

  const findPath = (): boolean => {
    dist.fill(Infinity);
    inQueue.fill(false);
    prevNode.fill(-1);
    prevEdge.fill(-1);
    dist[SOURCE] = 0;
    const queue: number[] = [SOURCE];
    inQueue[SOURCE] = true;
    while (queue.length > 0) {
      const u = queue.shift()!;
      inQueue[u] = false;
      const du = dist[u];
      const adj = graph[u];
      for (let ei = 0; ei < adj.length; ei++) {
        const edge = adj[ei];
        if (edge.cap <= 0) continue;
        const nd = du + edge.cost;
        if (nd < dist[edge.to]) {
          dist[edge.to] = nd;
          prevNode[edge.to] = u;
          prevEdge[edge.to] = ei;
          if (!inQueue[edge.to]) {
            inQueue[edge.to] = true;
            queue.push(edge.to);
          }
        }
      }
    }
    return dist[SINK] !== Infinity;
  };

  while (findPath()) {
    // Bottleneck is always 1 here (SOURCE→thesis caps at 1) but compute it
    // generally to stay correct if capacities ever change.
    let bottleneck = Infinity;
    for (let v = SINK; v !== SOURCE; v = prevNode[v]) {
      bottleneck = Math.min(bottleneck, graph[prevNode[v]][prevEdge[v]].cap);
    }
    for (let v = SINK; v !== SOURCE; v = prevNode[v]) {
      const edge = graph[prevNode[v]][prevEdge[v]];
      edge.cap -= bottleneck;
      graph[edge.to][edge.rev].cap += bottleneck;
    }
  }

  // Recover assignments: a thesis→reviewer edge carried flow iff its residual
  // capacity dropped to 0 (added with cap 1).
  const assignments = new Map<string, string>();
  const unassignedThesisIds: string[] = [];
  for (let i = 0; i < T; i++) {
    let assigned: string | null = null;
    for (const edge of graph[thesisNode(i)]) {
      const j = edge.to - (2 + T);
      if (j >= 0 && j < R && edge.cap === 0) {
        assigned = reviewers[j].reviewerId;
        break;
      }
    }
    if (assigned) assignments.set(thesisIds[i], assigned);
    else unassignedThesisIds.push(thesisIds[i]);
  }

  return { assignments, unassignedThesisIds };
}
