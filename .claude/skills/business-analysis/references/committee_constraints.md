# Defense Council Business Constraints

> Extracted from `defense-councils.service.ts` (`generateDraftCouncils`, `create`, `bulkCreate`, `assignTheses`, `removeThesis`, `remove`, `replaceMember`) and the business analysis skill rules.
> Last updated: 2026-05-27

---

## 1. Composition — Hard Rules

| # | Constraint | Source |
|---|-----------|--------|
| C1 | Council must have **exactly 1 CHAIR** | `create()`, `bulkCreate()` |
| C2 | Council must have **exactly 1 SECRETARY** | `create()`, `bulkCreate()` |
| C3 | All remaining members get role **MEMBER** | `assignRoles()` |
| C4 | **No duplicate members** — same person cannot appear twice on one council | `create()`, `bulkCreate()` |
| C5 | All members must be **active instructors** (`role=INSTRUCTOR`, `isActive=true`) | `create()`, `bulkCreate()`, `replaceMember()` |
| C6 | Minimum council size: **3 members** (`MIN_COUNCIL_SIZE`) | invariant in `generateDraftCouncils()` |
| C7 | Maximum council size: **councilSize** (configurable, UI default = 5) — it is a **ceiling, not a target** | invariant in `generateDraftCouncils()` |

---

## 2. Thesis Eligibility — What Can Be Assigned

| # | Constraint | Source |
|---|-----------|--------|
| C8 | Only theses in status **`ELIGIBLE_FOR_DEFENSE`** can be assigned (at apply/bulk-create time) | `assignTheses()`, `bulkCreate()` |
| C9 | A thesis can only belong to **one council** — assigning the same thesis twice throws `ConflictException` | `assignTheses()`, schema unique constraint |

---

## 3. Reviewer-Centric Rule (Hardest Constraint in Generation)

| # | Constraint | Source |
|---|-----------|--------|
| C10 | **Reviewer MUST be on the council** for every thesis assigned to it — enforced as a post-generation invariant (throws `Error` if violated) | `generateDraftCouncils()` line 1113–1119 |
| C11 | Reviewer may **not** be the same person as the thesis supervisor | SKILL.md / `thesis-reviewers` assignment guards |
| C12 | Each thesis has **exactly 1 reviewer** (unique DB constraint on `thesisId`) | `ThesisReviewer` schema |

---

## 4. Chair Selection Rules

| # | Constraint | Source |
|---|-----------|--------|
| C13 | Chair must appear in the **`chairCandidates` list** (when provided) | `assignRoles()` |
| C14 | Chair **cannot supervise any thesis** in their own council | `assignRoles()` |
| C15 | Chair must not exceed their **`maxCouncils` cap** | `assignRoles()` |
| C16 | Among eligible chairs: prefer the one with **fewest assignments** (load balance), tie-broken by **academic title** (PGS > TS > ThS) | `assignRoles()` |
| C17 | If no eligible chair exists among current members, the algorithm tries to **inject an external chair** — displaces the weakest non-mandatory filler, never a mandatory reviewer | `assignRoles()` |
| C18 | Fallback (no chairCandidates configured): Chair = non-supervisor with **highest academic title** | `assignRoles()` |

---

## 5. Secretary Selection Rules

| # | Constraint | Source |
|---|-----------|--------|
| C19 | Secretary: **prefers a supervisor** among remaining (non-chair) members; if none, takes the first remaining member | `assignRoles()` |

---

## 6. Member Priority Tiers (Generation Only)

| Priority | Tier | Rule |
|----------|------|------|
| **MUST** | Reviewer | Every reviewer of a thesis in the cluster is mandatory on the council — enforced by post-generation invariant |
| **SHOULD** | Supervisor | All cluster supervisors are preferred fillers (greedy fill up to `councilSize` ceiling) |
| **OUTSIDER** | Domain-matched | Added only to reach the 3-member floor (`MIN_COUNCIL_SIZE`); never fills empty seats above the floor |

---

## 7. Generation Pre-conditions (Blocking Reasons)

| # | Constraint | Source |
|---|-----------|--------|
| C20 | **No existing councils** for the period — must delete all first | `getGenerationOverview()`, `bulkCreate()` |
| C21 | **At least one chair candidate** must be configured | `generateDraftCouncils()` |
| C22 | All theses must have a reviewer assigned — theses in `IN_PROGRESS` or `SUBMITTED` (no reviewer yet) **block generation** | `getGenerationOverview()` |
| C23 | At least one thesis must be in `ELIGIBLE_FOR_DEFENSE` or `PHASE1_GRADING` | `getGenerationOverview()` |
| C24 | Active instructor count must be **≥ councilSize** | `generateDraftCouncils()` |

---

## 8. Apply (Bulk Create) Pre-conditions

| # | Constraint | Source |
|---|-----------|--------|
| C25 | **`canApply`** is only `true` when zero theses remain in `PHASE1_GRADING` — all included theses must be fully `ELIGIBLE_FOR_DEFENSE` | `getGenerationOverview()` |

---

## 9. Clustering Constraints (Internal Algorithm)

| # | Constraint | Source |
|---|-----------|--------|
| C26 | Unique reviewers per cluster ≤ `councilSize` — ensures all reviewers fit as mandatory members | `clusterThesesByReviewer()` |
| C27 | Thesis count per cluster ≤ `maxThesesPerCouncil` (default 8) | `clusterThesesByReviewer()` |
| C28 | Oversized reviewer groups (one reviewer has > `maxPerCluster` theses) are **split into chunks**; the reviewer appears in every resulting council | `clusterThesesByReviewer()` |

---

## 10. Mutation Guards (After Council Exists)

| # | Constraint | Source |
|---|-----------|--------|
| C29 | **Cannot remove** a thesis from a council if council grades already exist (`gradeType=COUNCIL`) | `removeThesis()` |
| C30 | **Cannot delete** a council if any council grades exist for any of its theses | `remove()` |
| C31 | **Replacing a member** deletes their COUNCIL grades and reverts any `COMPLETED`/`FAILED` theses back to `DEFENSE_SCHEDULED` | `replaceMember()` |
| C32 | Replacement member must be an active instructor and **not already on the council** | `replaceMember()` |

---

## Summary by Severity

| Severity | Constraints |
|----------|-------------|
| 🔴 **Hard invariant** (throws if violated) | C1, C2, C4, C5, C6, C7, C10, C11, C12, C14 |
| 🟠 **Blocking pre-condition** (prevents generation/apply) | C20, C21, C22, C23, C24, C25 |
| 🟡 **Soft preference** (best-effort, not enforced) | C19 (secretary prefers supervisor), SHOULD-tier supervisors, outsider filler |
| 🔵 **Post-creation mutation guard** | C29, C30, C31, C32 |
