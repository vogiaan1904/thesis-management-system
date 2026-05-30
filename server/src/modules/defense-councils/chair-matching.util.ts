/**
 * Bipartite b-matching for chair-to-council assignment.
 *
 * Solves: given K clusters that each need exactly one chair and C chair
 * candidates each with capacity `maxCouncils`, find an assignment that
 * respects supervisor-conflict and seat-availability eligibility.
 *
 * Greedy assignment can fail even when a valid one exists (cases C/D/E in
 * the design doc) — this max-flow formulation is exact and produces clear
 * infeasibility diagnostics that point the admin at which clusters cannot
 * be chaired and why.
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

export function findChairAssignment(
  clusters: ClusterChairContext[],
  chairCandidates: ChairCandidate[],
): ChairMatchingResult {
  const K = clusters.length;

  if (K === 0) {
    return { feasible: true, assignments: new Map(), infeasibleClusters: [] };
  }

  // Balance preference for uncapped candidates: the original greedy code
  // explicitly preferred uncapped chairs with fewer assignments. To preserve
  // that, we start uncapped candidates with a small per-chair supply
  // (ceil(K / numUncapped)) and grow on infeasibility. The first feasible
  // supply is the most balanced assignment that respects every constraint.
  const uncappedCount = chairCandidates.filter(
    (c) => c.maxCouncils === undefined,
  ).length;
  const minBalancedSupply =
    uncappedCount > 0 ? Math.max(1, Math.ceil(K / uncappedCount)) : K;

  let result: ChairMatchingResult = {
    feasible: false,
    assignments: new Map(),
    infeasibleClusters: [],
  };
  for (let supply = minBalancedSupply; supply <= K; supply++) {
    result = runMaxFlowMatching(clusters, chairCandidates, supply);
    if (result.feasible) return result;
    if (uncappedCount === 0) break; // no uncapped chair — supply is irrelevant
  }
  return result;
}

function runMaxFlowMatching(
  clusters: ClusterChairContext[],
  chairCandidates: ChairCandidate[],
  uncappedSupply: number,
): ChairMatchingResult {
  const K = clusters.length;
  const C = chairCandidates.length;

  // Node IDs:
  //   0           = source
  //   1           = sink
  //   2..2+C-1    = chair candidate nodes
  //   2+C..2+C+K-1 = cluster nodes
  const SOURCE = 0;
  const SINK = 1;
  const chairNode = (i: number) => 2 + i;
  const clusterNode = (j: number) => 2 + C + j;
  const N = 2 + C + K;

  // Adjacency list with residual capacities. cap[u][v] is current capacity.
  // Use Map to allow back-edges with zero initial capacity to be created lazily.
  const cap: Map<number, number>[] = Array.from({ length: N }, () => new Map());
  const addEdge = (u: number, v: number, c: number) => {
    cap[u].set(v, (cap[u].get(v) ?? 0) + c);
    if (!cap[v].has(u)) cap[v].set(u, 0); // residual back-edge starts at 0
  };

  // Source -> each chair candidate (capacity = maxCouncils, or
  // `uncappedSupply` if uncapped). `uncappedSupply` is grown by the outer
  // loop until matching is feasible — preserves balance among uncapped
  // chairs.
  for (let i = 0; i < C; i++) {
    const candidate = chairCandidates[i];
    const supply = candidate.maxCouncils ?? uncappedSupply;
    if (supply > 0) addEdge(SOURCE, chairNode(i), supply);
  }

  // chair_i -> cluster_j when eligible (capacity 1: a chair sits on each
  // council at most once).
  for (let i = 0; i < C; i++) {
    for (let j = 0; j < K; j++) {
      if (isEligible(chairCandidates[i], clusters[j]).ok) {
        addEdge(chairNode(i), clusterNode(j), 1);
      }
    }
  }

  // cluster_j -> sink (capacity 1: each council needs exactly one chair).
  for (let j = 0; j < K; j++) {
    addEdge(clusterNode(j), SINK, 1);
  }

  // Edmonds-Karp: repeated BFS for shortest augmenting paths.
  const bfsParent = (): number[] | null => {
    const parent = new Array<number>(N).fill(-1);
    parent[SOURCE] = SOURCE;
    const queue: number[] = [SOURCE];
    while (queue.length > 0) {
      const u = queue.shift()!;
      for (const [v, c] of cap[u]) {
        if (parent[v] === -1 && c > 0) {
          parent[v] = u;
          if (v === SINK) return parent;
          queue.push(v);
        }
      }
    }
    return null;
  };

  while (true) {
    const parent = bfsParent();
    if (!parent) break;

    // Bottleneck along the path = 1 in this graph (cluster->sink caps it),
    // but compute it generally to remain correct if caps change later.
    let bottleneck = Infinity;
    for (let v = SINK; v !== SOURCE; v = parent[v]) {
      const u = parent[v];
      bottleneck = Math.min(bottleneck, cap[u].get(v)!);
    }
    for (let v = SINK; v !== SOURCE; v = parent[v]) {
      const u = parent[v];
      cap[u].set(v, cap[u].get(v)! - bottleneck);
      cap[v].set(u, (cap[v].get(u) ?? 0) + bottleneck);
    }
  }

  // Recover assignments: for each cluster, find which chair sent flow into it.
  // An edge chair_i -> cluster_j was used iff its residual is 0 (we added it
  // with capacity 1).
  const assignments = new Map<number, string>();
  for (let j = 0; j < K; j++) {
    for (let i = 0; i < C; i++) {
      const residual = cap[chairNode(i)].get(clusterNode(j));
      if (residual === 0) {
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
