# Grading & Defense Council — Business Specification

> Source of truth for thesis grading, reviewer assignment, defense council, and final grade calculation.
> Derived from department's real grading sheet and confirmed Q&A with department.
> Created: March 30, 2026
>
> `GradeType` values are `SUPERVISOR`, `REVIEWER` and `COUNCIL`.
---

## Overview

After a thesis is submitted to the department, it goes through a **two-phase grading process**:

1. **Phase 1 (Reviewer Grading)**: Supervisor and Reviewer each grade the thesis independently. Their combined average determines defense eligibility.
2. **Phase 2 (Defense Council)**: A council of 3-5 members evaluates the thesis during a defense session. Each council member grades their own column.

The final grade is the **equal-weight average** of all columns (5, 6, or 7 total).

---

## Terminology

| Term | Description |
|---|---|
| Supervisor | The instructor who supervises the thesis (`Thesis.instructorId`) |
| Reviewer | A lecturer assigned by admin to independently evaluate the thesis |
| Defense Council | A panel of 3-5 lecturers that evaluates theses during defense (shown as "Committee" in the UI) |
| Council Chair | The council leader |
| Council Member | A regular council member |
| Council Secretary | A council member who also handles administrative documentation |
| Final Average | The arithmetic mean of all grade columns |

---

## Grade Columns

| Column | Graded by | Phase |
|--------|-----------|-------|
| Supervisor | Thesis supervisor (per-thesis) | 1 |
| Reviewer | Assigned reviewer (per-thesis) | 1 |
| Member 1 to Member 3-5 | Each council member (per-council) | 2 |

Different theses in one council have different supervisors and reviewers, while the same council members grade all of that council's theses.

### Grading Scale & Weights

- **Scale**: 0-100 (integer or decimal TBD)
- **Weights**: All columns weighted equally
- **Final grade formula**: sum of the supervisor, reviewer and council grades divided by the number of grades
- **Number of grades**: 5 to 7 (2 plus one per council member)

---

## Phase 1: Reviewer Assignment & Grading

### Reviewer Assignment

- **Who assigns**: Admin (department staff) manually assigns
- **Constraint**: Reviewer must be an INSTRUCTOR-role user within the department (no external reviewers)
- **Domain matching**: Soft preference — system suggests reviewers whose domains overlap with the thesis topic area, but admin can override
- **One reviewer per thesis**: Each thesis has exactly 1 assigned reviewer
- **Reviewer workload**: A reviewer can be assigned to multiple theses. The batch reviewer plan (`POST /thesis-reviewers/generate-plan`) enforces a hard per-reviewer cap `maxReviewLoad` (optional; default adaptive `ceil(theses/instructors) + 2`). Manual single/bulk assignment is not capped.
- **Reviewer != Supervisor**: The reviewer must NOT be the same person as the thesis supervisor

### Reviewer Suggestion Algorithm

System ranks eligible instructors for a single thesis (`GET /thesis-reviewers/suggestions/:thesisId`):
1. Filter: all INSTRUCTOR-role users EXCEPT the thesis supervisor
2. Score: tiered domain match between instructor and thesis topic area (exact 1.0, same-group 0.5)
3. Sort: by domain match score (descending), then by current reviewer workload (ascending)
4. Display: show domain overlap and current workload count to admin

### Batch Reviewer Plan Algorithm (Optimal Assignment)

For assigning many theses at once (`POST /thesis-reviewers/generate-plan`), the system computes the **optimal** assignment via **min-cost max-flow** — the unit-capacity special case of the assignment problem (a min-cost bipartite b-matching / transportation problem), solvable optimally in polynomial time:
1. Build eligible (thesis, reviewer) pairs — every active instructor except each thesis's supervisor.
2. Minimize flow cost `−Σ(3·tieredDomainScore) + Σ balanceWeight·load` — i.e. maximize domain match while balancing load via an increasing (convex) per-assignment penalty.
3. Hard constraints are structural: reviewer≠supervisor (forbidden pairs excluded), one reviewer per thesis (thesis capacity 1), `maxReviewLoad` (reviewer capacity).
4. Assigns every thesis that can be assigned; truly unassignable theses are reported with a reason. Admin reviews the grouped plan and applies it (override allowed).

### Phase 1 Grading

- **Supervisor**: The thesis supervisor enters their grade (0-100) for the thesis
- **Reviewer**: The assigned reviewer enters their grade (0-100)
- **Both grades are independent** — neither grader sees the other's score before submitting

### Phase 1 Result Calculation

```
phase1Average = (supervisorGrade + reviewerGrade) / 2

if phase1Average < 50:
    thesis.status -> NOT_ELIGIBLE
    // Student cannot proceed to defense
else:
    thesis.status -> ELIGIBLE_FOR_DEFENSE
    // Student can be assigned to a defense council
```

### Phase 1 Timeline

Per the semester schedule:
- Submission to Department: 24/04-29/04
- Reviewer Grading & Peer Review: 04/05-18/05
- Defense eligibility determined by end of reviewer grading period

---

## Phase 2: Defense Council & Grading

### Council Formation

- **Who creates**: Admin creates defense councils
- **Council size**: 3 to 5 members (floor 3, ceiling 5)
- **Council roles**: Each member has exactly one role:
  - `CHAIR` (Chu tich Hoi dong) — 1 per council
  - `MEMBER` — 1-3 per council
  - `SECRETARY` — 1 per council
- **Reviewer on council**: REQUIRED (hard constraint). The Phase 1 reviewer of every thesis MUST sit on the defense council that evaluates that thesis. Generation throws if this cannot be satisfied.
- **Supervisor on council**: PREFERRED (best-effort). The thesis supervisor SHOULD sit on the council whenever a seat remains after all reviewers are placed; if the reviewer count alone fills the council the supervisor is dropped.
- **Multi-council membership**: A lecturer CAN sit on multiple defense councils

### Council Suggestion Algorithm (Reviewer-Centric)

System suggests council composition by clustering theses around their reviewers:
1. Group eligible theses by their assigned Phase 1 reviewer (one initial cluster per distinct reviewer)
2. Constraint: unique reviewers per cluster ≤ `councilSize` so every reviewer fits as a mandatory member
3. Affinity merge — combine clusters when constraints allow, using shared supervisor / cross-link reviewer↔supervisor / domain overlap as signals
4. Consolidation merge — pack remaining **under-full** clusters together even when they share no affinity (ranked by affinity then fill), so unrelated single-thesis clusters don't each spin up their own 3-member council. Each consolidation merge is gated on **global chair feasibility**, so consolidation never produces an unchairable plan. Two already-substantial clusters are left alone (no maximally-packed mega-councils).
5. Chair matching runs **before** member filling, via a min-cost max-flow b-matching that prefers seating an existing reviewer as chair (no new seat) over an injected external chair (`chairCandidates` list; chair cannot supervise any thesis on the council).
6. Members, in seating order: mandatory reviewers (MUST) → chair (MUST) → supervisor fillers (SHOULD, only enough to reach the floor of 3) → domain-matched outsiders (only to reach the floor). `councilSize` is a ceiling, not a target — councils stay as lean as possible above the floor, so surplus supervisors are dropped.
7. Role assignment: chair from the matcher; secretary preferred from supervisors; others = MEMBER
8. Post-generation invariants: every thesis's reviewer must be on its council; council size is within [3, `councilSize`] — else generation throws

### Thesis Assignment to Council

- Each eligible thesis is assigned to exactly 1 defense council
- A council typically handles ~10 theses (but no hard limit)
- Admin assigns theses to councils manually (system can suggest grouping by domain)

### Phase 2 Grading

- Each council member grades **their own column** for all theses in the council
- Council members do NOT grade other members' columns
- Members are ordered CHAIR, SECRETARY, MEMBER (there is no stored position)

### Final Grade Calculation

```
allGrades = [supervisorGrade, reviewerGrade, ...councilGrades]
finalAverage = sum(allGrades) / allGrades.length

if finalAverage < 50:
    thesis.status -> FAILED
else:
    thesis.status -> COMPLETED
    thesis.finalGrade = finalAverage
```

### Phase 2 Timeline

Per the semester schedule:
- Establishment of Defense Council: 20/05
- Thesis Defense Sessions: 01/06-19/06
- Submission of Defense Results: 22/06

---

## Expanded Thesis Status Flow

```
IN_PROGRESS                    (thesis work ongoing)
    |
    v
SUBMITTED                     (submitted to department, admin confirms)
    |
    v
PHASE1_GRADING                (reviewer assigned, supervisor and reviewer grading in progress)
    |
    +---> NOT_ELIGIBLE         (phase1 avg < 50, cannot defend)
    |
    v
ELIGIBLE_FOR_DEFENSE          (phase1 avg >= 50)
    |
    v
DEFENSE_SCHEDULED             (assigned to a defense council)
    |
    +---> FAILED               (final avg < 50)
    |
    v
COMPLETED                     (final avg >= 50, thesis passed)

Special:
DROPPED                        (supervisor marks during progress check — terminal)
```

### Status Transition Rules

| From | To | Triggered by | Condition |
|------|-----|-------------|-----------|
| IN_PROGRESS | SUBMITTED | Admin action | Submission period open |
| IN_PROGRESS | DROPPED | Supervisor action | Progress check — student dropped |
| SUBMITTED | PHASE1_GRADING | System (auto) | Reviewer assigned to thesis |
| PHASE1_GRADING | ELIGIBLE_FOR_DEFENSE | System (auto) | Both supervisor and reviewer grades submitted AND avg >= 50 |
| PHASE1_GRADING | NOT_ELIGIBLE | System (auto) | Both supervisor and reviewer grades submitted AND avg < 50 |
| ELIGIBLE_FOR_DEFENSE | DEFENSE_SCHEDULED | Admin action | Thesis assigned to a council |
| DEFENSE_SCHEDULED | COMPLETED | System (auto) | All council grades submitted AND final avg >= 50 |
| DEFENSE_SCHEDULED | FAILED | System (auto) | All council grades submitted AND final avg < 50 |

### Terminal States

- `COMPLETED` — thesis passed, no further changes to grades
- `FAILED` — thesis failed defense
- `DROPPED` — student dropped out during progress check
- `NOT_ELIGIBLE` — failed Phase 1, cannot defend (could potentially be reopened? TBD)

---

## Progress Check

- **When**: During thesis implementation period (e.g., 26/03)
- **Who**: Supervisor evaluates student progress
- **Action**: Supervisor can mark thesis as `DROPPED` if student is not progressing
- **Effect**: Terminal status — thesis cannot proceed to grading or defense
- **System feature**: Simple status update by supervisor, no grading involved

---

## Instructor/Lecturer Management

### Domain Catalog

- Admin-managed list of research domains
- Initial seed list provided by department
- Admin can add new domains over time
- Each domain has a name (English) and optional Vietnamese name
- Domains can be deactivated (soft delete)

### Instructor Account Pre-Registration

- Admin adds instructor by organization email (`name@hcmiu.edu.vn`)
- When instructor signs in via Microsoft OAuth, system matches by email and assigns INSTRUCTOR role
- Instructor then sets their own academic title and domains from their profile

### Instructor Profile Fields

| Field | Set by | Description |
|-------|--------|-------------|
| `academicTitle` | Instructor | Academic title, for formal documents |
| `domains` | Instructor | Research domains from the catalog (multiple allowed) |
| `email` | Admin (pre-registration) | Organization email — `name@hcmiu.edu.vn` |

---

## Authorization for Grading & Defense Features

| Action | Student | Supervisor | Reviewer | Council Member | Admin |
|--------|---------|-----------|----------|---------------|-------|
| View own thesis grades | Yes (own) | — | — | — | — |
| Grade as supervisor | — | Own theses only | — | — | — |
| Grade as reviewer | — | — | Assigned theses only | — | — |
| Grade as council member | — | — | — | Council theses only | — |
| Assign reviewer | — | — | — | — | Yes |
| Create defense council | — | — | — | — | Yes |
| Assign theses to council | — | — | — | — | Yes |
| View all grades | — | — | — | — | Yes |
| Export grade sheet | — | — | — | — | Yes |
| Mark thesis SUBMITTED | — | — | — | — | Yes |
| Mark thesis DROPPED | — | Own theses only | — | — | Yes |
| Manage domain catalog | — | — | — | — | Yes |
| Pre-register instructors | — | — | — | — | Yes |
| Set own academic title | — | Yes | — | — | — |
| Set own domains | — | Yes | — | — | — |

**Important**: Supervisor, Reviewer, and Council Member are NOT separate system roles. They are all users with `INSTRUCTOR` role. Permission is determined by their **relationship** to a specific thesis or council, not by a global role enum.

---

## Data Model Summary

### New Models

| Model | Purpose |
|-------|---------|
| `Domain` | Research domain catalog (admin-managed) |
| `InstructorDomain` | Many-to-many: instructor <-> domain |
| `ThesisReviewer` | Links a reviewer to a thesis (1:1 per thesis) |
| `DefenseCouncil` | A defense panel for a period |
| `CouncilMember` | A lecturer's role/position in a council |
| `DefenseCouncilThesis` | Links thesis to council (1 thesis : 1 council) |
| `ThesisGrade` | Individual grade entry (one per grader per thesis) |

### Modified Models

| Model | Changes |
|-------|---------|
| `User` | Add `academicTitle` field |
| `Thesis` | Expand `ThesisStatus` enum; add `finalGrade` field |

### New Enums

| Enum | Values |
|------|--------|
| `CouncilRole` | `CHAIR`, `MEMBER`, `SECRETARY` |
| `GradeType` | `SUPERVISOR`, `REVIEWER`, `COUNCIL` |

### Expanded Enums

| Enum | New Values |
|------|-----------|
| `ThesisStatus` | `SUBMITTED`, `PHASE1_GRADING`, `ELIGIBLE_FOR_DEFENSE`, `NOT_ELIGIBLE`, `DEFENSE_SCHEDULED`, `FAILED`, `DROPPED` |

---

## Notification Events (New)

| Event | Recipients | Priority |
|-------|-----------|----------|
| Reviewer assigned to thesis | Reviewer + Student | MEDIUM |
| Phase 1 grade submitted (supervisor or reviewer) | Admin | LOW |
| Defense eligibility determined | Student + Supervisor | HIGH |
| Thesis assigned to defense council | Student + Supervisor + Council members | MEDIUM |
| Phase 2 grade submitted (council) | Admin | LOW |
| Final grade calculated | Student + Supervisor | HIGH |
| Thesis marked DROPPED | Student | HIGH |

---

## Open Questions (Deferred)

| # | Question | Default for v1 |
|---|----------|----------------|
| 1 | Max theses per reviewer? | No limit — show workload count to admin |
| 2 | Can grades be edited after submission? | Yes, until admin finalizes the period |
| 3 | Is there a "finalize grades" lock step? | No — grades locked when period is ARCHIVED |
| 4 | Export format (Excel/DOCX)? | Start with CSV, match department format later |
| 5 | Can NOT_ELIGIBLE be re-evaluated? | No for v1 — terminal within the period |
