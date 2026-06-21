/**
 * Read-only empirical analysis of the reviewer-matching signal & outcome.
 *
 * Mirrors `ThesisReviewersService.generateReviewerPlan` data-prep EXACTLY and
 * reuses the production functions (`computeDomainMatchScore`, `buildDomainGroupMap`,
 * `matchReviewers`) so the numbers reflect what the real feature would produce.
 *
 * It answers two questions:
 *   (1) Is the domain proximity SIGNAL the bottleneck? — distribution of pair
 *       scores {0, group-only, exact}, and how many theses have NO eligible
 *       reviewer with any overlap (structurally unfixable by any algorithm).
 *   (2) Does the utilitarian optimum STRAND theses? — for each thesis, compare
 *       the assigned score to the best score available among eligible reviewers
 *       (ignoring capacity). A gap = opportunity a quality-floor/fairness variant
 *       could recover.
 *
 * Run:  npx ts-node scripts/analyze-reviewer-matching.ts
 */
import { PrismaClient, ThesisStatus, UserRole } from '@prisma/client';
import * as dotenv from 'dotenv';
import {
  computeDomainMatchScore,
  buildDomainGroupMap,
} from '../src/common/utils/domain-scoring.util';
import {
  matchReviewers,
  ReviewerMatchEdge,
  ReviewerCapacity,
} from '../src/modules/thesis-reviewers/reviewer-matching.util';

dotenv.config();
const prisma = new PrismaClient();

const DOMAIN_MATCH_SCORE = 3; // same constant as generateReviewerPlan
const balanceWeight = 1; // dto default

function bar(n: number, max: number, width = 30): string {
  if (max === 0) return '';
  return '█'.repeat(Math.round((n / max) * width));
}

async function analyzePeriod(periodId: string, periodCode: string) {
  // ---- 1. SUBMITTED theses without reviewers (same query as the service) ----
  const theses = await prisma.thesis.findMany({
    where: { periodId, status: ThesisStatus.SUBMITTED, reviewer: null },
    include: {
      instructor: { select: { id: true, fullName: true } },
      domains: { include: { domain: { select: { id: true, name: true } } } },
    },
  });
  if (theses.length === 0) return;

  // ---- 2. Eligible instructors (same query) ----
  const instructors = await prisma.user.findMany({
    where: { role: UserRole.INSTRUCTOR, isActive: true },
    select: {
      id: true,
      fullName: true,
      instructorDomains: { include: { domain: { select: { id: true } } } },
      _count: { select: { reviewerAssignments: true } },
    },
  });

  const domainToGroups = await buildDomainGroupMap(prisma as never);
  const maxReviewLoad = Math.ceil(theses.length / instructors.length) + 2;

  const instructorMap = new Map(
    instructors.map((inst) => [
      inst.id,
      {
        id: inst.id,
        fullName: inst.fullName,
        domainIds: new Set(inst.instructorDomains.map((d) => d.domain.id)),
        domainCount: inst.instructorDomains.length,
        existingWorkload: inst._count.reviewerAssignments,
      },
    ]),
  );

  // Thesis domain resolution with supervisor-domain fallback (same as service)
  const thesisProfiles = theses.map((t) => {
    const thesisDomainIds =
      t.domains.length > 0
        ? new Set(t.domains.map((d) => d.domain.id))
        : (instructorMap.get(t.instructorId)?.domainIds ?? new Set<string>());
    return {
      id: t.id,
      supervisorId: t.instructorId,
      domainIds: thesisDomainIds,
      domainCount: thesisDomainIds.size,
    };
  });

  // ---- 3. Eligible edges + record every pair score for the distribution ----
  const edges: ReviewerMatchEdge[] = [];
  const pairScore = new Map<string, number>(); // `${thesisId}|${reviewerId}` -> tieredScore
  const allPairScores: number[] = [];
  const bestAvailableByThesis = new Map<string, number>(); // ignoring capacity
  let thesesWithNoSignal = 0;

  for (const thesis of thesisProfiles) {
    let best = 0;
    for (const inst of instructorMap.values()) {
      if (inst.id === thesis.supervisorId) continue; // reviewer !== supervisor
      const { tieredScore } = computeDomainMatchScore(
        thesis.domainIds,
        inst.domainIds,
        domainToGroups,
      );
      edges.push({ thesisId: thesis.id, reviewerId: inst.id, tieredScore });
      pairScore.set(`${thesis.id}|${inst.id}`, tieredScore);
      allPairScores.push(tieredScore);
      if (tieredScore > best) best = tieredScore;
    }
    bestAvailableByThesis.set(thesis.id, best);
    if (best === 0) thesesWithNoSignal++;
  }

  // ---- 4. Run the REAL optimizer ----
  const reviewerCapacities: ReviewerCapacity[] = [...instructorMap.values()].map(
    (inst) => ({
      reviewerId: inst.id,
      remainingCapacity: Math.max(0, maxReviewLoad - inst.existingWorkload),
      existingWorkload: inst.existingWorkload,
    }),
  );
  const { assignments, unassignedThesisIds } = matchReviewers({
    thesisIds: thesisProfiles.map((t) => t.id),
    reviewers: reviewerCapacities,
    edges,
    domainWeight: DOMAIN_MATCH_SCORE,
    balanceWeight,
  });

  // ---- 5. Metrics ----------------------------------------------------------
  const totalPairs = allPairScores.length;
  const pairZero = allPairScores.filter((s) => s === 0).length;
  const pairGroupOnly = allPairScores.filter((s) => s > 0 && s < 1).length;
  const pairExact = allPairScores.filter((s) => s >= 1).length;

  // Assigned-thesis quality
  let aZero = 0,
    aGroupOnly = 0,
    aExact = 0;
  const assignedScores: number[] = [];
  for (const [thesisId, reviewerId] of assignments) {
    const s = pairScore.get(`${thesisId}|${reviewerId}`) ?? 0;
    assignedScores.push(s);
    if (s === 0) aZero++;
    else if (s < 1) aGroupOnly++;
    else aExact++;
  }

  // Stranding: best available (ignoring capacity) vs assigned
  let strandedExactLost = 0; // exact match existed, got < exact
  let strandedAnyLost = 0; // some overlap existed, got 0
  let recoverableScoreGap = 0;
  for (const [thesisId, reviewerId] of assignments) {
    const assigned = pairScore.get(`${thesisId}|${reviewerId}`) ?? 0;
    const best = bestAvailableByThesis.get(thesisId) ?? 0;
    if (best >= 1 && assigned < 1) strandedExactLost++;
    if (best > 0 && assigned === 0) strandedAnyLost++;
    if (best > assigned) recoverableScoreGap += best - assigned;
  }

  // Avg domains tagged
  const avgThesisDomains =
    thesisProfiles.reduce((a, t) => a + t.domainCount, 0) /
    thesisProfiles.length;
  const instArr = [...instructorMap.values()];
  const avgInstDomains =
    instArr.reduce((a, i) => a + i.domainCount, 0) / instArr.length;
  const instWithNoDomains = instArr.filter((i) => i.domainCount === 0).length;
  const thesesWithNoDomains = thesisProfiles.filter(
    (t) => t.domainCount === 0,
  ).length;

  const pct = (n: number, d: number) =>
    d === 0 ? '0.0%' : `${((n / d) * 100).toFixed(1)}%`;

  console.log(`\n${'='.repeat(70)}`);
  console.log(`PERIOD ${periodCode}  (${periodId})`);
  console.log('='.repeat(70));
  console.log(
    `Theses needing a reviewer : ${theses.length}` +
      `   |  Eligible instructors: ${instructors.length}` +
      `   |  maxReviewLoad: ${maxReviewLoad}`,
  );
  console.log(
    `Avg domains tagged        : thesis ${avgThesisDomains.toFixed(2)}` +
      `  reviewer ${avgInstDomains.toFixed(2)}` +
      `  |  theses w/0 domains: ${thesesWithNoDomains}` +
      `  instructors w/0 domains: ${instWithNoDomains}`,
  );

  console.log(`\n--- (1) SIGNAL: distribution of all ${totalPairs} eligible (thesis,reviewer) pair scores ---`);
  const pmax = Math.max(pairZero, pairGroupOnly, pairExact);
  console.log(`  0  (no overlap)      ${String(pairZero).padStart(6)}  ${pct(pairZero, totalPairs).padStart(6)}  ${bar(pairZero, pmax)}`);
  console.log(`  0<s<1 (group-only)   ${String(pairGroupOnly).padStart(6)}  ${pct(pairGroupOnly, totalPairs).padStart(6)}  ${bar(pairGroupOnly, pmax)}`);
  console.log(`  >=1 (>=1 exact)      ${String(pairExact).padStart(6)}  ${pct(pairExact, totalPairs).padStart(6)}  ${bar(pairExact, pmax)}`);
  console.log(
    `  => Theses with NO eligible reviewer having ANY overlap: ${thesesWithNoSignal}/${theses.length} ` +
      `(${pct(thesesWithNoSignal, theses.length)})  [structurally unfixable by any algorithm]`,
  );

  console.log(`\n--- (2) OUTCOME: quality of the ${assignments.size} assignments the optimizer made ---`);
  console.log(`  Assigned reviewer with NO overlap (s=0)      : ${aZero}  (${pct(aZero, assignments.size)})`);
  console.log(`  Assigned group-only (0<s<1, no exact)        : ${aGroupOnly}  (${pct(aGroupOnly, assignments.size)})`);
  console.log(`  Assigned with >=1 exact domain match (s>=1)  : ${aExact}  (${pct(aExact, assignments.size)})`);
  console.log(`  Unassigned (no capacity / no eligible)       : ${unassignedThesisIds.length}`);
  const meanAssigned =
    assignedScores.reduce((a, b) => a + b, 0) / (assignedScores.length || 1);
  const minAssigned = assignedScores.length ? Math.min(...assignedScores) : 0;
  console.log(`  Assigned score: mean ${meanAssigned.toFixed(2)}  min ${minAssigned.toFixed(2)}`);

  console.log(`\n--- (3) STRANDING: did the utilitarian optimum leave value on the table? ---`);
  console.log(
    `  Theses where an EXACT-match reviewer existed but got worse : ${strandedExactLost}  (${pct(strandedExactLost, assignments.size)})`,
  );
  console.log(
    `  Theses that got s=0 while SOME overlapping reviewer existed : ${strandedAnyLost}  (${pct(strandedAnyLost, assignments.size)})`,
  );
  console.log(
    `  Total recoverable score gap (sum of best-available − assigned): ${recoverableScoreGap.toFixed(1)}`,
  );
  console.log(
    `  NOTE: some gap is legitimate capacity contention, not a flaw — this is an UPPER BOUND on what a fairness/quality-floor variant could recover.`,
  );
}

// ===========================================================================
// STRESS TESTS — the seed is the easy case (dense overlap, full pool, 0 prior
// load). These exercise the two regimes where a quality-floor/fairness variant
// would actually earn its keep: (A) a shrinking pool starves domain coverage;
// (B) lopsided prior loads create capacity contention with full coverage.
// ===========================================================================
type ScenarioMetrics = {
  label: string;
  assigned: number;
  unassigned: number;
  noSignal: number; // theses with no overlapping reviewer available (unfixable)
  aExact: number;
  aGroupOnly: number;
  aZero: number;
  strandedExactLost: number; // exact existed, got <exact (FIXABLE by quality-floor)
  strandedAnyLost: number; // overlap existed, got 0 (FIXABLE)
  minAssigned: number;
};

function runScenario(
  thesisProfiles: { id: string; supervisorId: string; domainIds: Set<string> }[],
  pool: { id: string; domainIds: Set<string>; existingWorkload: number }[],
  domainToGroups: Map<string, Set<string>>,
  maxReviewLoad: number,
  label: string,
): ScenarioMetrics {
  const edges: ReviewerMatchEdge[] = [];
  const pairScore = new Map<string, number>();
  const bestAvailable = new Map<string, number>();
  let noSignal = 0;
  for (const thesis of thesisProfiles) {
    let best = 0;
    for (const inst of pool) {
      if (inst.id === thesis.supervisorId) continue;
      const { tieredScore } = computeDomainMatchScore(
        thesis.domainIds,
        inst.domainIds,
        domainToGroups,
      );
      edges.push({ thesisId: thesis.id, reviewerId: inst.id, tieredScore });
      pairScore.set(`${thesis.id}|${inst.id}`, tieredScore);
      if (tieredScore > best) best = tieredScore;
    }
    bestAvailable.set(thesis.id, best);
    if (best === 0) noSignal++;
  }
  const { assignments, unassignedThesisIds } = matchReviewers({
    thesisIds: thesisProfiles.map((t) => t.id),
    reviewers: pool.map((i) => ({
      reviewerId: i.id,
      remainingCapacity: Math.max(0, maxReviewLoad - i.existingWorkload),
      existingWorkload: i.existingWorkload,
    })),
    edges,
    domainWeight: DOMAIN_MATCH_SCORE,
    balanceWeight,
  });
  let aExact = 0,
    aGroupOnly = 0,
    aZero = 0,
    strandedExactLost = 0,
    strandedAnyLost = 0,
    minAssigned = Infinity;
  for (const [tid, rid] of assignments) {
    const s = pairScore.get(`${tid}|${rid}`) ?? 0;
    minAssigned = Math.min(minAssigned, s);
    if (s === 0) aZero++;
    else if (s < 1) aGroupOnly++;
    else aExact++;
    const best = bestAvailable.get(tid) ?? 0;
    if (best >= 1 && s < 1) strandedExactLost++;
    if (best > 0 && s === 0) strandedAnyLost++;
  }
  return {
    label,
    assigned: assignments.size,
    unassigned: unassignedThesisIds.length,
    noSignal,
    aExact,
    aGroupOnly,
    aZero,
    strandedExactLost,
    strandedAnyLost,
    minAssigned: minAssigned === Infinity ? 0 : minAssigned,
  };
}

async function stressTest(periodId: string) {
  const theses = await prisma.thesis.findMany({
    where: { periodId, status: ThesisStatus.SUBMITTED, reviewer: null },
    include: {
      domains: { include: { domain: { select: { id: true } } } },
    },
  });
  const instructors = await prisma.user.findMany({
    where: { role: UserRole.INSTRUCTOR, isActive: true },
    select: {
      id: true,
      instructorDomains: { include: { domain: { select: { id: true } } } },
    },
    orderBy: { id: 'asc' }, // deterministic subset selection
  });
  const domainToGroups = await buildDomainGroupMap(prisma as never);
  const thesisProfiles = theses.map((t) => ({
    id: t.id,
    supervisorId: t.instructorId,
    domainIds: new Set(t.domains.map((d) => d.domain.id)),
  }));
  const allInst = instructors.map((i) => ({
    id: i.id,
    domainIds: new Set(i.instructorDomains.map((d) => d.domain.id)),
    existingWorkload: 0,
  }));

  const rows: ScenarioMetrics[] = [];

  // (A) Coverage stress: shrink the pool, keep capacity LOOSE (so theses still
  //     get assigned and we observe MATCH QUALITY, not capacity starvation).
  for (const n of [5, 8, 12, 18, allInst.length]) {
    const pool = allInst.slice(0, n).map((i) => ({ ...i }));
    const looseLoad = Math.ceil(theses.length / n) + 3;
    rows.push(
      runScenario(
        thesisProfiles,
        pool,
        domainToGroups,
        looseLoad,
        `A) pool=${n}, loose cap=${looseLoad}`,
      ),
    );
  }

  // (B) Capacity contention: full pool, but simulate lopsided prior loads so
  //     the best-matched reviewers are partly used up (forces exact->fallback).
  for (const fill of [0.4, 0.6, 0.8]) {
    const cap = Math.ceil(theses.length / allInst.length) + 2; // 12
    const pool = allInst.map((i, idx) => ({
      ...i,
      // deterministic lopsided prior load: every other reviewer pre-loaded
      existingWorkload: idx % 2 === 0 ? Math.floor(cap * fill) : 0,
    }));
    rows.push(
      runScenario(
        thesisProfiles,
        pool,
        domainToGroups,
        cap,
        `B) full pool, half pre-loaded to ${Math.round(fill * 100)}% (cap=${cap})`,
      ),
    );
  }

  console.log(`\n${'='.repeat(70)}`);
  console.log('STRESS TESTS  (regimes where a quality-floor could matter)');
  console.log('='.repeat(70));
  console.log(
    'scenario'.padEnd(40) +
      'asgn'.padStart(5) +
      'unasg'.padStart(6) +
      'exact'.padStart(6) +
      'grp'.padStart(5) +
      'zero'.padStart(5) +
      'noSig'.padStart(6) +
      ' | FIXABLE(exLost/anyLost)',
  );
  for (const r of rows) {
    console.log(
      r.label.padEnd(40) +
        String(r.assigned).padStart(5) +
        String(r.unassigned).padStart(6) +
        String(r.aExact).padStart(6) +
        String(r.aGroupOnly).padStart(5) +
        String(r.aZero).padStart(5) +
        String(r.noSignal).padStart(6) +
        ` | ${r.strandedExactLost} / ${r.strandedAnyLost}`,
    );
  }
  console.log(
    '\nKey: noSig = theses with NO overlapping reviewer in pool (NO algorithm can fix).',
  );
  console.log(
    '     FIXABLE exLost = exact match existed but thesis got <exact (quality-floor target).',
  );
  console.log(
    '     FIXABLE anyLost = overlap existed but thesis got zero (quality-floor target).',
  );
  console.log(
    '     A quality-floor/fairness change is only justified if FIXABLE columns are > 0.',
  );
}

async function main() {
  // Find every period that has SUBMITTED theses without a reviewer
  const periods = await prisma.period.findMany({
    select: { id: true, code: true },
    orderBy: { createdAt: 'desc' },
  });
  let analyzedAny = false;
  for (const p of periods) {
    const count = await prisma.thesis.count({
      where: { periodId: p.id, status: ThesisStatus.SUBMITTED, reviewer: null },
    });
    if (count > 0) {
      analyzedAny = true;
      await analyzePeriod(p.id, p.code);
      await stressTest(p.id);
    }
  }
  if (!analyzedAny) {
    console.log(
      '\nNo period has SUBMITTED theses without reviewers. Nothing to analyze.\n' +
        'Reviewer assignment runs on status=SUBMITTED, reviewer=null theses.',
    );
    // Show what statuses DO exist so we know where the data sits
    const byStatus = await prisma.thesis.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    console.log('\nThesis counts by status:');
    for (const row of byStatus) {
      console.log(`  ${row.status.padEnd(22)} ${row._count._all}`);
    }
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
