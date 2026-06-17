⏺ How the algorithm satisfies each business constraint

  The algorithm encodes business rules as structural invariants of the 4-step 
  pipeline — each step is designed so that violating a rule is either impossible
   or caught immediately. Mapping rules to mechanism, using the diagram's worked
   example:

  ---
  1. Hard rule: Reviewer of every thesis MUST be on its council

  Mechanism — seeded clustering (Step 1).
  The algorithm groups theses by reviewer first, not by topic, supervisor, or
  domain. Each reviewer becomes the seed of a cluster, and that reviewer is
  recorded in cluster.reviewerIds (which is the eventual mandatory-member set).
  The reviewer cannot be detached from "their" theses by any subsequent
  operation.

  In the diagram: Smith owns 12 theses → Smith is the seed for clusters A and
  A'. Lee owns 8 → seed for cluster B. Step 3 treats every cluster.reviewerIds
  as forced members before any optimization runs.

  Final guard (Step 4): an invariant check iterates every (thesis, council) pair
   and throws if any reviewer is missing. If the pipeline ever produced a
  violation it would fail loudly rather than silently emit a broken plan.

  ---
  2. Capacity: ≤ maxThesesPerCouncil theses per council

  Mechanism — splitting + merge constraint.
  - Split (Step 1): if a reviewer has > maxPerCouncil theses, the group is
  broken into chunks of size ≤ maxPerCouncil. The reviewer is replicated as the
  seed of every chunk (they'll be on multiple councils).
    - Diagram: Smith's 12 → split into A (10) + A' (2). Smith appears in both
  Council 1 and Council 2.
  - Merge (Step 2): before merging, the algorithm checks |A.theses| + |B.theses|
   ≤ maxPerCouncil.
    - Diagram: A⊕A' rejected (12 > 10), A⊕B rejected (18 > 10), A'⊕B accepted
  (10 ≤ 10).

  ---
  3. Council size cap: ≤ councilSize unique reviewers per cluster

  Mechanism — second merge constraint.
  Merging requires |combined reviewerIds| ≤ councilSize. This guarantees all
  mandatory reviewers fit as council members without exceeding the seat count.

  Diagram: A'⊕B combines {Smith, Lee} = 2 reviewers ≤ 3. If a third reviewer
  cluster had wanted to join, the merge would be rejected even with capacity to
  spare.

  ---
  4. Soft rule: Supervisor SHOULD be on the council

  Mechanism — three layered preferences, with graceful degradation.

  1. Merge scoring (Step 2): score = 3·|shared supervisors| + 2·|cross-links| + 
  0.5·domain overlap. The biggest term rewards merging clusters that share a
  supervisor, so a supervisor isn't fragmented across councils.
    - Diagram: A'⊕B scored 4.0 specifically because Chen supervises in both.
  Merging keeps Chen on one council instead of two.
  2. Filler selection (Step 3): after mandatory reviewers are seated,
  supervisors-from-cluster are tried first for remaining seats, ranked by
  revCount×3 + supCount×2 + domain − 0.5·workload. Only if no supervisor
  candidate fits does the algorithm fall back to domain-matched outsiders.
    - Diagram Council 1: Wang (score 14) + Kim (score 9) fill both filler seats
  — both supervisors covered.
  3. Graceful degradation: SHOULD is not enforced. When mandatory reviewers
  already consume all seats, supervisors are dropped intentionally rather than
  violating capacity or MUST.
    - Diagram Council 2: Smith + Lee (MUST) take 2 seats, only 1 filler seat
  remains → Chen wins (score 16), Park (score 7) is dropped. Park's theses
  (t18-t20) still defend in Council 2; Park just isn't on the panel.

  ---
  5. Chair independence: chair cannot supervise any thesis in their own council

  Mechanism — eligibility filter in role assignment (Step 4).
  The chair selector explicitly filters out any candidate whose ID is in
  clusterSupervisorIds. A supervisor cannot grade their own student's defense as
   chair.

  Diagram Council 1: chair candidates are {Smith, Lee}. Smith is reviewer-only
  here (not supervisor), so Smith is eligible → chair.
  Diagram Council 2: Lee chairs (reviewer-only here). Smith is also eligible but
   chairCandidateMap shows Smith already chaired once vs. Lee zero →
  workload-balance tiebreak picks Lee.

  ---
  6. Composition: exactly 1 CHAIR, exactly 1 SECRETARY

  Mechanism — deterministic role assignment.
  After members are chosen, the algorithm assigns exactly one chair (filtered +
  sorted by workload/title) and exactly one secretary (preferring a supervisor
  among remaining members). The rest are MEMBER. The DB layer also enforces this
   in create()/bulkCreate() validation as a defense-in-depth check.

  Diagram: Council 1 → Smith=CHAIR, Wang=SECRETARY (supervisor preferred),
  Kim=MEMBER. Council 2 → Lee=CHAIR, Chen=SECRETARY (supervisor preferred),
  Smith=MEMBER.

  ---
  7. Reviewer ≠ Supervisor (separate-roles fairness)

  Mechanism — upstream invariant.
  This is enforced before the algorithm runs: ThesisReviewer assignment paths
  reject any reviewer who is also the supervisor. The committee generator
  inherits this guarantee — clusterReviewerIds and clusterSupervisorIds are
  always disjoint at the per-thesis level. The algorithm therefore never has to
  reason about role conflicts within the same thesis.

  ---
  8. Workload balance across the period's councils

  Mechanism — global workload counter.
  A globalWorkload map tracks each instructor's running council count across the
   whole generation pass. The candidate score subtracts 0.5 × workload, and the
  chair tiebreaker prefers the lowest-assigned chair candidate.

  Diagram: After Council 1, Smith.assigned = 1. When picking Council 2's chair,
  Lee (assigned = 0) beats Smith (assigned = 1) → Lee chairs. If we generated 22
   councils, this map would keep no single instructor from being overloaded.

  ---
  9. Domain quality (soft signal)

  Mechanism — tiered domain matching.
  computeDomainMatchScore gives 1.0 for an exact domain match between instructor
   and cluster, 0.5 for a same-group match. It feeds:
  - The merge score (encourages topical coherence between merged clusters).
  - The candidate score (helps domain-aligned outsiders beat strangers when no
  supervisor candidate is available).

  Diagram: the A'⊕B merge score includes +0.5 × 2 = 1.0 from domain overlap as a
   tiebreaker on top of the dominant shared-supervisor signal.

  ---
  Summary: the constraint hierarchy

  ┌───────────────┬────────────────────────────────┬───────────────────────┐
  │     Tier      │           Constraint           │    Where enforced     │
  ├───────────────┼────────────────────────────────┼───────────────────────┤
  │ Structural    │ Reviewer MUST be on council    │ Clustering seeds +    │
  │               │                                │ final invariant throw │
  ├───────────────┼────────────────────────────────┼───────────────────────┤
  │               │ Capacity (≤ maxPerCouncil),    │ Split, merge guards,  │
  │ Hard limit    │ reviewers fit (≤ councilSize), │ chair filter          │
  │               │  chair non-supervision         │                       │
  ├───────────────┼────────────────────────────────┼───────────────────────┤
  │ Soft          │ Supervisor SHOULD be on        │ Merge score +         │
  │ preference    │ council, domain match,         │ candidate score +     │
  │               │ workload balance               │ tiebreakers           │
  ├───────────────┼────────────────────────────────┼───────────────────────┤
  │               │ Reviewer ≠ Supervisor, all     │ Upstream during       │
  │ Pre-validated │ members are active instructors │ reviewer assignment + │
  │               │                                │  DB-layer validation  │
  └───────────────┴────────────────────────────────┴───────────────────────┘

  The pipeline is designed so that hard rules constrain the search space
  (impossible to violate) while soft rules shape the objective (always satisfied
   when feasible, gracefully traded off when not). The worked example shows both
   halves: Park gets dropped (soft tradeoff) so that Smith and Lee stay (hard
  MUST), and the diagram traces every decision back to a concrete constraint.
