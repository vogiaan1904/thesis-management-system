/**
 * Min-cost max-flow b-matching for chair-to-council assignment.
 *
 * Solves: given K clusters that each need exactly one chair and C chair
 * candidates each with capacity `maxCouncils`, find an assignment that
 * respects supervisor-conflict and seat-availability eligibility.
 *
 * Greedy assignment can fail even when a valid one exists (cases C/D/E in
 * the design doc) — this flow formulation is exact and produces clear
 * infeasibility diagnostics that point the admin at which clusters cannot
 * be chaired and why.
 *
 * Among all maximum (fully-chaired) assignments, the solver minimizes cost so
 * that it prefers the *cleanest* assignment:
 *   - A chair who is already a mandatory reviewer in the cluster costs 0 — they
 *     take no new seat (the council stays as small as possible).
 *   - An external chair costs `EXTERNAL_CHAIR_COST` — they consume a fresh seat.
 *   - A small convex per-assignment penalty (`BALANCE_COST · priorAssignments`)
 *     breaks ties toward balancing load across chairs, replacing the old
 *     iterated min-supply heuristic. `EXTERNAL_CHAIR_COST` dominates the balance
 *     term for any realistic council count, so reviewer-chairs are always
 *     preferred over external ones regardless of load.
 *
 * Feasibility is unchanged from the previous unweighted max-flow: the solver
 * pushes maximum flow first, so it assigns every cluster a chair whenever any
 * valid assignment exists; it merely picks a cheaper one among the options.
 */

export interface ChairCandidate {
  userId: string;
  maxCouncils?: number;
}

export interface ClusterChairContext {
  /** Supervisor user IDs across theses in this cluster (chair cannot supervise). */
  supervisorIds: Set<string>;
  /** Mandatory reviewer user IDs already seated as council members. */
  mandatoryReviewerIds: Set<string>;
  /** True when mandatoryReviewerIds.size < councilSize (room to seat a new external chair). */
  hasRoomForExternalChair: boolean;
}

export interface InfeasibleClusterDiagnostic {
  clusterIndex: number;
  supervisorCount: number;
  mandatoryReviewerCount: number;
  hasRoomForExternalChair: boolean;
  eligibleChairs: string[];
  rejectedChairs: { userId: string; reason: string }[];
}

export interface ChairMatchingResult {
  feasible: boolean;
  /** clusterIndex -> chair user ID. Only populated when feasible. */
  assignments: Map<number, string>;
  /** Per-cluster diagnostic when infeasible (assignments may be partial). */
  infeasibleClusters: InfeasibleClusterDiagnostic[];
}

type EligibilityVerdict =
  | { ok: true }
  | { ok: false; reason: string };

function isEligible(
  candidate: ChairCandidate,
  cluster: ClusterChairContext,
): EligibilityVerdict {
  if (cluster.supervisorIds.has(candidate.userId)) {
    return { ok: false, reason: 'supervises a thesis in this cluster' };
  }
  const alreadySeated = cluster.mandatoryReviewerIds.has(candidate.userId);
  if (!alreadySeated && !cluster.hasRoomForExternalChair) {
    return {
      ok: false,
      reason:
        'cluster has no free seat (mandatory reviewers fill the council)',
    };
  }
  return { ok: true };
}

/** Cost of seating an external chair (a fresh seat) vs a reviewer-chair (0). */
const EXTERNAL_CHAIR_COST = 1_000_000;
/** Convex per-assignment penalty that gently balances load across chairs. */
const BALANCE_COST = 1;

interface FlowEdge {
  to: number;
  cap: number;
  cost: number;
  /** Index of the paired residual edge in the adjacency of `to`. */
  rev: number;
}

export function findChairAssignment(
  clusters: ClusterChairContext[],
  chairCandidates: ChairCandidate[],
): ChairMatchingResult {
  const K = clusters.length;

  if (K === 0) {
    return { feasible: true, assignments: new Map(), infeasibleClusters: [] };
  }

  const C = chairCandidates.length;

  // Node IDs:
  //   0            = source
  //   1            = sink
  //   2..2+C-1     = chair candidate nodes
  //   2+C..2+C+K-1 = cluster nodes
  const SOURCE = 0;
  const SINK = 1;
  const chairNode = (i: number) => 2 + i;
  const clusterNode = (j: number) => 2 + C + j;
  const N = 2 + C + K;

  const graph: FlowEdge[][] = Array.from({ length: N }, () => []);
  const addEdge = (u: number, v: number, cap: number, cost: number) => {
    graph[u].push({ to: v, cap, cost, rev: graph[v].length });
    graph[v].push({ to: u, cap: 0, cost: -cost, rev: graph[u].length - 1 });
  };

  // SOURCE -> chair_i: split the chair's capacity into unit edges with an
  // increasing (convex) cost, so each extra council a chair takes on costs a
  // little more — the solver spreads load across chairs. Uncapped chairs get
  // capacity K (the most any chair could ever need).
  for (let i = 0; i < C; i++) {
    const supply = chairCandidates[i].maxCouncils ?? K;
    for (let k = 0; k < supply; k++) {
      addEdge(SOURCE, chairNode(i), 1, BALANCE_COST * k);
    }
  }

  // chair_i -> cluster_j when eligible (capacity 1: a chair sits on each
  // council at most once). Reviewer-chairs cost 0 (no new seat); external
  // chairs cost EXTERNAL_CHAIR_COST (a fresh seat).
  for (let i = 0; i < C; i++) {
    for (let j = 0; j < K; j++) {
      if (!isEligible(chairCandidates[i], clusters[j]).ok) continue;
      const isReviewerChair = clusters[j].mandatoryReviewerIds.has(
        chairCandidates[i].userId,
      );
      addEdge(
        chairNode(i),
        clusterNode(j),
        1,
        isReviewerChair ? 0 : EXTERNAL_CHAIR_COST,
      );
    }
  }

  // cluster_j -> sink (capacity 1: each council needs exactly one chair).
  for (let j = 0; j < K; j++) {
    addEdge(clusterNode(j), SINK, 1, 0);
  }

  // Successive shortest paths via SPFA (Bellman-Ford queue). We push maximum
  // flow (chair as many councils as possible) regardless of path cost sign,
  // then read back the assignment — so feasibility matches plain max-flow.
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
    // Bottleneck is always 1 here (cluster->sink caps at 1) but compute it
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

  // Recover assignments: a chair_i -> cluster_j edge carried flow iff its
  // residual capacity dropped to 0 (added with cap 1).
  const assignments = new Map<number, string>();
  for (let j = 0; j < K; j++) {
    for (let i = 0; i < C; i++) {
      const edge = graph[chairNode(i)].find((e) => e.to === clusterNode(j));
      if (edge && edge.cap === 0) {
        assignments.set(j, chairCandidates[i].userId);
        break;
      }
    }
  }

  const feasible = assignments.size === K;
  const infeasibleClusters: InfeasibleClusterDiagnostic[] = [];
  if (!feasible) {
    for (let j = 0; j < K; j++) {
      if (assignments.has(j)) continue;
      const cluster = clusters[j];
      const eligible: string[] = [];
      const rejected: { userId: string; reason: string }[] = [];
      for (const c of chairCandidates) {
        const verdict = isEligible(c, cluster);
        if (verdict.ok === true) {
          eligible.push(c.userId);
          continue;
        }
        rejected.push({ userId: c.userId, reason: verdict.reason });
      }
      infeasibleClusters.push({
        clusterIndex: j,
        supervisorCount: cluster.supervisorIds.size,
        mandatoryReviewerCount: cluster.mandatoryReviewerIds.size,
        hasRoomForExternalChair: cluster.hasRoomForExternalChair,
        eligibleChairs: eligible,
        rejectedChairs: rejected,
      });
    }
  }

  return { feasible, assignments, infeasibleClusters };
}

/**
 * Cheap cardinality check: even before clustering, if the sum of chair
 * capacities is less than the minimum number of councils the eligible
 * theses will require, no matching can succeed.
 *
 * Returns `null` when the check passes; otherwise a human-readable reason.
 */
export function checkChairCardinality(
  eligibleThesesCount: number,
  maxThesesPerCouncil: number,
  chairCandidates: ChairCandidate[],
): { minCouncilsNeeded: number; totalChairCapacity: number; reason: string } | null {
  if (eligibleThesesCount === 0) return null;
  if (chairCandidates.length === 0) {
    return {
      minCouncilsNeeded: Math.ceil(eligibleThesesCount / maxThesesPerCouncil),
      totalChairCapacity: 0,
      reason: 'No chair candidates configured.',
    };
  }
  const minCouncilsNeeded = Math.ceil(
    eligibleThesesCount / maxThesesPerCouncil,
  );
  const anyUncapped = chairCandidates.some((c) => c.maxCouncils === undefined);
  if (anyUncapped) return null; // unbounded capacity — cardinality cannot block

  const totalChairCapacity = chairCandidates.reduce(
    (sum, c) => sum + (c.maxCouncils ?? 0),
    0,
  );
  if (totalChairCapacity >= minCouncilsNeeded) return null;
  return {
    minCouncilsNeeded,
    totalChairCapacity,
    reason: `Chair capacity (${totalChairCapacity}) is below the minimum number of councils needed (${minCouncilsNeeded}). Raise per-chair limits, add more chair candidates, or leave at least one candidate uncapped.`,
  };
}
