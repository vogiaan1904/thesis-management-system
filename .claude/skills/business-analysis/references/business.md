# Business Rules Reference — CSE Thesis Management System

> Compact cheat-sheet for quick rule lookup. Canonical source: `DOCUMENT.md` + `server/CLAUDE.md`.
> Grading & defense spec: `grading-defense.md` (detailed business rules for reviewer assignment, defense councils, grading).
> Last synced: January 1, 2027

---

## System Overview

Two **completely independent** workflows — no automatic connection between them:

| | Pre-Thesis (DCLV / DACN) | Thesis (LVTN / DATN) |
|-|--------------------------|----------------------|
| **Initiator** | Student applies to a topic | Instructor creates & assigns |
| **Topic browsing** | Yes — `PreThesisTopic` catalog | No |
| **Verification record** | `PreThesisApplication` | `Thesis.enrollmentStatus` (no separate model) |
| **Work tracking** | `PreThesis` (auto-created on VERIFIED) | `Thesis` (created by instructor) |
| **EDUSoft course** | `PRE_THESIS` | `THESIS` |
| **Digital signatures** | Not applicable | Student + Instructor |
| **Registration form** | Not applicable | DOCX with signatures |

---

## Period Lifecycle

```
PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED
```

| Status | What's allowed |
|--------|---------------|
| PLANNING | Admin configures dates & batch requirements. Instructors create topics. |
| REGISTRATION | Students apply to topics. Instructors create theses. |
| REVIEW | Instructors review applications. No new student applications. Instructors can still create theses. Admin **can begin** EDUSoft upload & credit verification early. |
| VERIFICATION | Admin continues/completes EDUSoft verification. Resolve discrepancies & pending credit updates. |
| EXECUTION | Students submit deliverables (optional, no phases). Signature workflow active. |
| ARCHIVED | Terminal. No changes. All theses must be in a terminal state first. |

**Key Period Dates (must be in this order):**
- `planningStartDate` / `planningEndDate` — Admin config window
- `registrationStartDate` / `registrationEndDate` — Application window (**minimum 7 days**)
- `reviewDeadline` — Instructor review must complete by this date
- `verificationDate` — Admin verification target
- `submissionDeadline` — Student submission deadline
- `maxApplicationsPerStudent` — Concurrent pre-thesis application cap

**Date ordering rule:** `planningStart ≤ planningEnd ≤ regStart ≤ regEnd ≤ reviewDeadline ≤ verificationDate ≤ submissionDeadline`. `submissionDeadline` is optional. Enforced on `POST /periods` and `PATCH /periods/:id`.

**Period code format:** `SEMxYYYY` — `x` = semester digit (1, 2, or 3 for Summer), `YYYY` = Y1last2 + Y2last2 of academicYear. E.g., `SEM12526` = Semester 1, 2025-2026. `SEM32526` = Summer Semester, 2025-2026.

**Academic year rule:** `academicYear` format `YYYY-YYYY`, Y2 must equal Y1 + 1. E.g., `2025-2026` valid; `2024-2026` invalid.

**Auto-transition cron:** Runs daily at 00:05 AM (Asia/Ho_Chi_Minh) for periods with `autoTransition = true`.
EXECUTION → ARCHIVED is **never** automatic (requires all theses in a terminal state).

**Period Status Enforcement — Allowed statuses per operation:**

| Operation | Allowed Statuses |
|-----------|-----------------|
| Student applies for topic | `REGISTRATION` |
| Instructor reviews application | `REGISTRATION`, `REVIEW` |
| Pre-thesis deliverable submission | all except `ARCHIVED` |
| Instructor creates thesis | `REGISTRATION`, `REVIEW` |
| Thesis deliverable submission | all except `ARCHIVED` |
| Mark thesis completed | all except `ARCHIVED` |
| EDUSoft Excel upload | `REGISTRATION` (preview only), `REVIEW`, `VERIFICATION` |
| Manual credit update & re-verify | `REGISTRATION`, `REVIEW`, `VERIFICATION` |
| Verify thesis enrollment (manual override) | `REVIEW`, `VERIFICATION` |
| Revoke thesis enrollment | all except `ARCHIVED` (requires `force=true` if thesis is beyond IN_PROGRESS) |

---

## Batch Credit Requirements

**Formula:**
```
minimumCredits = Math.ceil((totalRequiredCredits - thesisCourseCredits) × minimumPercentage)

Example (2019 IT batch, IT major):
  totalRequiredCredits = 126
  thesisCourseCredits  = 10
  minimumPercentage    = 0.9
  minimumCredits       = Math.ceil((126 - 10) × 0.9) = 105
```

Lookup key: `(batchYear, major)`. Created by Admin only (`POST /batch-requirements`).
Fallback: if no exact `(batchYear, major)` match → tries `(batchYear, '*')` wildcard. Covers batch years where all majors share the same requirements.

**Coverage requirement for period creation:** For a period with `academicYear = "Y1-Y2"`, batch requirements must exist for all 30 pairs: batch years `[Y1-7, Y1-6, Y1-5, Y1-4, Y1-3, Y1-2]` × majors `[CE, CS, DS, IT, NE]` (6-year student retention window).
- Missing reqs → `POST /periods` blocked unless `force: true` is passed in body
- With `force: true` → period created; `warnings[]` in response lists missing pairs
- At `PLANNING → REGISTRATION` transition → same check, **not bypassable** (no `force` option)

---

## Workflow A: Pre-Thesis

### Application Rules

- Student cannot apply to the same topic twice (per period)
- Student cannot exceed `period.maxApplicationsPerStudent` active applications
- Topic must not be `FULL` at time of application
- Registration window: `registrationStartDate ≤ now ≤ registrationEndDate`

### Accept Rules (within prisma.$transaction)

1. Verify no existing `INSTRUCTOR_ACCEPTED` application for same student + same period
2. Set application status → `INSTRUCTOR_ACCEPTED`
3. Increment `topic.currentStudents` by 1
4. If `currentStudents >= maxStudents` → set topic status = `FULL`

### Slot Management (Pre-Thesis only)

- Slots never go negative
- Accept → `currentStudents++`; if `>= maxStudents` → topic `FULL`
- Revoke → `currentStudents--`; if topic was `FULL` → restore to `ACTIVE` (preserves INACTIVE or other statuses)
- Application creation (`applyForTopic`) wrapped in `prisma.$transaction` (prevents race conditions on slot limits)
- Thesis projects have **no slot system**

### Pre-Thesis Application Status Flow

```
PENDING_INSTRUCTOR_REVIEW
  ├── INSTRUCTOR_ACCEPTED  (instructor accepts)
  │     └── [after EDUSoft upload]
  │           ├── VERIFIED              (found + credits ≥ minimum) → PreThesis auto-created
  │           ├── INVALID_CREDITS       (found + credits < minimum)
  │           ├── NOT_ENROLLED_EDUSOFT  (not found in EDUSoft)
  │           └── PENDING_CREDIT_UPDATE (found + credits = null)
  │                 ├── VERIFIED        (admin sets credits → sufficient)
  │                 └── INVALID_CREDITS (admin sets credits → insufficient)
  └── INSTRUCTOR_DENIED   (instructor rejects)

[Any accepted/verified state] → ADMIN_REVOKED  (admin manual action)
```

### PreThesis (Work Tracking)

- `PreThesis` auto-created when application reaches `VERIFIED` (during EDUSoft verification)
- Status: always `IN_PROGRESS` (no completion flow)
- Unique constraint: `(periodId, studentId)` — one per student per period
- Submissions (`PreThesisSubmission`) linked to `PreThesis.id` (not to application)
- Ownership enforced: only the pre-thesis student can create/delete submissions
- Period must not be `ARCHIVED`; submission deadline enforced if set
- API base: `/pre-thesis/` (separate from `/pre-thesis-applications/`)
- Instructor views students via `GET /pre-thesis/instructor/students`

---

## Workflow B: Thesis

### Thesis Creation

- Instructor-initiated **only** — students cannot create theses
- Instructor provides: periodId, student (id + name), thesisTitle, goals
- Optional: extraInstructors, agreedRequirements, notes
- System sets `Thesis.enrollmentStatus = PENDING_VERIFICATION` on creation (no separate `ThesisEnrollment` model)

### Thesis Enrollment Status Flow (on `Thesis.enrollmentStatus`)

> **Architecture change**: `ThesisEnrollment` was removed. The 5 verification fields (`enrollmentStatus`, `enrollmentAdminComment`, `enrollmentVerifiedBy`, `enrollmentVerifiedAt`, `creditsVerified`) now live directly on `Thesis`. Admin verify/revoke endpoints moved to `/thesis/admin/*`.

```
PENDING_VERIFICATION   (set on thesis creation)
  └── [after EDUSoft upload or manual admin action]
        ├── VERIFIED              (found + credits ≥ minimum)
        ├── INVALID_CREDITS       (found + credits < minimum)
        ├── NOT_ENROLLED_EDUSOFT  (not found in EDUSoft)
        └── PENDING_CREDIT_UPDATE (found + credits = null)
              ├── VERIFIED        (admin sets credits → sufficient)
              └── INVALID_CREDITS (admin sets credits → insufficient)

[Any status] → ADMIN_REVOKED  (admin manual action)
```

### Thesis Execution Status Flow

See [Thesis Status Flow](#thesis-status-flow-expanded) under Grading & Defense. Deliverables are a flat list (no `phase` field), gated by the period's optional `submissionDeadline`.

### Digital Signature Rules

- **Thesis only** — pre-thesis has no signature workflow
- Requires student + instructor signatures
- `allSigned = true` when both student and instructor have signed
- Signing order (enforced by design): Student → Instructor
- Student can only sign/delete their own signature
- Instructor can only sign/delete for theses they supervise (`instructorId` match)
- Admin: view/download only, cannot sign
- Re-signing: delete existing signature → upload new PNG
- PNG stored in object storage (Garage, S3-compatible): `{thesisId}/signatures/{student|instructor}-signature.png`
- Max file size: 2MB, format: PNG
- DOCX form: unsigned (base) or with current signatures (signed), 150×50px embedded images

---

## Credit Verification Logic

Applies to both workflows identically:

```
Input: CourseEnrollment record for the student in the period

IF student NOT in EDUSoft:
    → NOT_ENROLLED_EDUSOFT

IF student found AND credits = null:
    → PENDING_CREDIT_UPDATE
    (admin uses PATCH /course-enrollments/:id/credits to resolve)

IF student found AND credits present:
    minimumCredits = Math.ceil((totalRequiredCredits - thesisCourseCredits) × minimumPercentage)
    IF credits >= minimumCredits:
        → VERIFIED
    ELSE:
        → INVALID_CREDITS
```

**EDUSoft Upload Behavior (Smart Upsert):**
- Re-uploading does NOT delete existing records
- Upsert key: `(periodId, courseType, studentId)`
- New students → created
- Existing students → `studentName` and `batchId` updated; `credits` updated only if new file has non-null value
- Manually-set credits (via `PATCH /course-enrollments/:id/credits`) are preserved unless new upload provides a value
- `PATCH /course-enrollments/:id/credits` automatically re-triggers `CreditCheckerService.verifyStudentCredits()`

**Supported Excel column headers (EN + VI):**
- Student ID: `Student ID` / `MSSV` / `Mã Số Sinh Viên`
- Full Name: `Full Name` / `HoTen` / `Ho Ten` / `Họ Tên`
- Credits: `Credits` / `SoTCTL` / `So TCTL` / `Số Tín Chỉ` / `Tín Chỉ`

---

## User Roles & Permissions

| Action | Student | Instructor | Admin |
|--------|---------|-----------|-------|
| Browse pre-thesis topics | own only | own topics | all |
| Submit pre-thesis application | own only | — | — |
| Review pre-thesis applications | — | own topics only | view all |
| Create pre-thesis topics | — | yes | — |
| Create thesis | — | yes | — |
| Edit thesis info | own thesis | own thesis | — |
| Submit deliverables | own thesis | — | — |
| Sign registration form | own signature slot | own thesis | view/download only |
| Upload EDUSoft Excel | — | — | yes |
| Manage batch requirements | — | — | yes |
| Manage periods | — | — | yes |
| Revoke application/enrollment | — | — | yes |
| Assign reviewer (single/bulk) | — | — | yes |
| Mark thesis completed | — | — | yes |
| View thesis detail + grade summary | — | — | yes |
| View verification discrepancies | — | — | yes |

---

## Discrepancy Detection (Pre-Thesis)

After EDUSoft upload, two discrepancy types are auto-detected:
- `STUDENT_IN_EDUSOFT_NOT_TMS` — Enrolled in EDUSoft but no application in TMS
- `STUDENT_IN_TMS_NOT_EDUSOFT` — Has application in TMS but not in EDUSoft

Admin can resolve or ignore each discrepancy.

---

## Notification Events

| Event | Emitted by | Recipients | Priority |
|-------|-----------|-----------|---------|
| Application submitted | `applyForTopic()` | Instructor | MEDIUM |
| Application reviewed (accept/deny) | `reviewApplication()` | Student | MEDIUM |
| Application withdrawn | `withdrawApplication()` | Instructor (if pending) | MEDIUM |
| Application revoked | `revokeApplication()` | Student + Instructor | HIGH (student) |
| Thesis created | `createThesis()` | Student1 + Student2 | MEDIUM |
| Deliverable submitted | `createSubmission()` | Instructor | MEDIUM |
| Thesis completed | `markCompleted()` | Students + Instructor | HIGH |
| Thesis info updated | `updateThesisInfo()` | Other thesis members | LOW |
| Period transitioned | `transition()` | Role-based bulk | MEDIUM |
| Auto-transition blocked | PeriodScheduler cron | All admins | HIGH |
| Signature uploaded | `uploadXxxSignature()` | Other parties | MEDIUM |
| All signatures complete | any upload when allSigned | All parties | HIGH |
| Signature deleted | `deleteXxxSignature()` | Other parties | LOW |
| Enrollment verified | `verifyEnrollment()` (ThesisService admin) | Student | MEDIUM |
| Enrollment revoked | `revokeEnrollment()` / `bulkRevokeEnrollments()` (ThesisService admin) | Student + Instructor | HIGH |
| Manual credit update | `updateCreditsAndReverify()` | Student | MEDIUM |
| Reviewer assigned | `assignReviewer()` | Reviewer + Student | MEDIUM |
| Phase 1 grade submitted | `submitGrade()` (supervisor or reviewer) | Admin | LOW |
| Defense eligibility | auto on both grades | Student + Supervisor | HIGH |
| Thesis assigned to council | `assignThesisToCouncil()` | Student + Supervisor + Council | MEDIUM |
| Phase 2 grade submitted | `submitGrade()` (council) | Admin | LOW |
| Final grade calculated | auto on all council grades | Student + Supervisor | HIGH |
| Thesis dropped | `markDropped()` | Student | HIGH |

**Rule**: Business services emit via `EventEmitter2`. `NotificationListener` handles all events.
**Never** call `NotificationsService.createAndSend()` directly from a business service.

---

## Student ID Format

```
DDMMPPYYNNN
DD = Department (IT)
MM = Major code (IT, CS, DS, CE, NE)
PP = Program (IU, CQ, CN, B2, SN, VH, TX)
YY = Batch year (e.g., 22 = 2022)
NNN = Sequential number

Example: ITCSIU22001 → IT Dept, CS Major, IU Program, 2022 batch, #001
```

**Supported Majors:**
| Code | Major |
|------|-------|
| ITIT | Information Technology |
| ITCS | Computer Science |
| ITDS | Data Science |
| ITCE | Computer Engineering |
| ITNE | Network Engineering |

---

## File Storage

Garage (S3-compatible). Bucket names come from env vars and are read through `StorageService.BUCKETS`; do not hardcode them.

--------|---------|
| `thesis-registration-forms` | Signature PNG files |
| `thesis-reports` | Thesis report submissions (PDF/DOCX, max 50MB) |
| `enrollment-files` | EDUSoft Excel uploads |
| `pre-thesis-submissions` | Pre-thesis deliverables |

---

## Grading & Defense (see `grading-defense.md` for full spec)

### Thesis Status Flow (Expanded)

```
IN_PROGRESS → SUBMITTED → PHASE1_GRADING → ELIGIBLE_FOR_DEFENSE or NOT_ELIGIBLE
ELIGIBLE_FOR_DEFENSE → DEFENSE_SCHEDULED → COMPLETED or FAILED
Special: IN_PROGRESS | SUBMITTED | PHASE1_GRADING → DROPPED (supervisor, terminal)
```

**Grade Correction**: Grades can be corrected (upserted) after initial submission:
- Phase 1 (supervisor and reviewer): Correctable while thesis is PHASE1_GRADING, ELIGIBLE_FOR_DEFENSE, or NOT_ELIGIBLE. Auto-recalculates eligibility and may reverse the status.
- Phase 2 (council): Correctable while thesis is DEFENSE_SCHEDULED, COMPLETED, or FAILED. Auto-recalculates final grade and may reverse pass/fail.
- Blocked once thesis has progressed beyond the relevant phase (e.g., Phase 1 grades cannot be corrected after DEFENSE_SCHEDULED).

### Grade Columns

| Column | Graded by | Phase | Scope |
|--------|-----------|-------|-------|
| Supervisor | Thesis supervisor | 1 | Per-thesis |
| Reviewer | Assigned reviewer | 1 | Per-thesis |
| Member 1-5 | Council members | 2 | Per-council (3-5 members) |

- Scale: 0-100, equal weight, final = arithmetic average
- Phase 1 fail: `(supervisor + reviewer) / 2 < 50` → `NOT_ELIGIBLE`
- Phase 2 fail: `avg(all columns) < 50` → `FAILED`

### Reviewer Assignment

- Admin assigns 1 reviewer per thesis (must be INSTRUCTOR, cannot be supervisor)
- Single assign: `POST /thesis-reviewers` — one thesis at a time
- Bulk assign: `POST /thesis-reviewers/bulk-assign` — one reviewer to multiple SUBMITTED theses (partial success, returns succeeded/failed)
- UI gate: bulk assign button enabled only when ALL selected theses are `SUBMITTED`
- Server validation per thesis: must be SUBMITTED, no existing reviewer, reviewer ≠ supervisor
- Bulk suggestions: `GET /thesis-reviewers/bulk-suggestions?thesisIds=...` — union of all supervisors' domains, excludes all supervisors from candidates
- Reviewer replacement: `PATCH /thesis-reviewers/:thesisId/replace` — replaces reviewer, deletes old grade, reverts thesis to PHASE1_GRADING if needed. Only works during Phase 1 (blocked after DEFENSE_SCHEDULED).
- Single suggestions: `GET /thesis-reviewers/suggestions/:thesisId` — supervisor domain overlap ranking
- Domain-based suggestion (soft match, not strict); ranked by domain overlap desc, then workload asc
- Reviewer can grade multiple theses

### Reviewer Plan Generation (Reviewer-Centric)

- `POST /thesis-reviewers/generate-plan` — generates optimal plan grouped by reviewer
- Optional `availableReviewerIds` — restricts reviewer pool to specified instructor IDs (admin-configured via Reviewer Configuration UI)
- Input: `{ periodId, maxReviewLoad?, balanceWeight? }`
- `maxReviewLoad` default: adaptive `ceil(theses / instructors) + 2`
- `balanceWeight` default: 1 (range 0-10) — penalty per existing assignment
- Considers **all active instructors** (not just supervisors) as potential reviewers
- Scoring: `+3 per matching domain`, `-(balanceWeight × workload)`, `-∞ if supervisor`
- Optimal batch assignment via min-cost max-flow
- Output: `reviewerGroups[]` — each group = `{ reviewer, currentWorkload, newAssignments, theses[] }`
- Unassigned theses (all at capacity) go to `unassigned[]` with reason
- `POST /thesis-reviewers/apply-plan` — applies plan (`{ periodId, assignments: [{thesisId, reviewerId}] }`), partial success allowed

### Defense Council

- 3-5 members (admin-configurable): CHAIR (1) + MEMBER (1-3) + SECRETARY (1)
- Each member grades their own column for all theses in that council
- ~8 theses per council (default, configurable 3-20)
- Supervisor/Reviewer CAN sit on the council evaluating their own theses
- A lecturer CAN sit on multiple councils
- Member replacement: `PATCH /defense-councils/:id/members/:memberId/replace` — replaces member, deletes their grades for all council theses, reverts COMPLETED/FAILED theses to DEFENSE_SCHEDULED

### Council Generation Algorithm (`POST /defense-councils/generate`)

- **Membership rules**: Reviewer of every thesis **MUST** be on the council (hard constraint). Supervisor of every thesis **SHOULD** be on the council (preferred filler, dropped if no seat remains).
- Clusters theses by their assigned reviewer (one initial cluster per distinct reviewer)
- **Cluster constraint**: unique reviewers per cluster ≤ `councilSize` (so every reviewer fits as a mandatory member)
- Oversized reviewer groups (one reviewer with more theses than `maxThesesPerCouncil`) are split into chunks of `maxThesesPerCouncil`; that reviewer appears as mandatory member in each resulting council.
- **Merge signals** for combining reviewer clusters: shared supervisor (strong), cross-link reviewer↔supervisor (medium), domain overlap (weak)
- Member selection: mandatory reviewers first → cluster supervisors as fillers → domain-matched outsiders to round out the council
- Scoring (ranks candidates within each tier): `reviewerCount × 3 + supervisorCount × 2 + domainCoverage − 0.5 × workload`
- **Role assignment**: chair from `chairCandidates` (cannot supervise any thesis on the council) → secretary preferred from supervisors → others as MEMBER
- **`chairCandidates: { userId, maxCouncils? }[]` is REQUIRED** — backend throws `BadRequestException` if absent or empty; UI button is disabled until at least one chair candidate is added
- `maxCouncils` caps chair assignments per instructor (omit = no cap, balanced fewest-first)
- **Chair-supervisor exclusion**: chair cannot be on a council including any thesis they supervise (chair MAY be a reviewer of a thesis on that council)
- Chair matching runs before member filling and prefers a reviewer as chair; generation fails if any council cannot get one
- Post-generation invariant: the algorithm asserts every thesis's reviewer is on its council and throws if not

### Instructor/Lecturer Management

- Admin pre-registers instructors by org email (`name@hcmiu.edu.vn`)
- Auto-matched on Microsoft OAuth sign-in
- `academicTitle`: PGS.TS., TS., THS., ThS.
- `domains`: multiple, from admin-managed catalog (extensible)

### Grading Authorization (relationship-based, NOT role-based)

| Action | Who can |
|--------|---------|
| Grade as supervisor | Thesis supervisor only |
| Grade as reviewer | Assigned reviewer only |
| Grade as council member | Council member (their own grade only) |
| Assign reviewer | Admin |
| Create/manage council | Admin |
| View own grades | Student (after phase completes) |

### Student Grade Visibility

| Thesis Status | What student sees |
|---|---|
| `IN_PROGRESS` | No grade card |
| `SUBMITTED`, `PHASE1_GRADING` | "Grading in progress" — no scores |
| `ELIGIBLE_FOR_DEFENSE`, `NOT_ELIGIBLE` | Phase 1: supervisor and reviewer grades, average, eligibility badge |
| `DEFENSE_SCHEDULED` | Phase 1 grades + "Defense scheduled" with council name |
| `COMPLETED`, `FAILED` | Phase 1 + council grades + final grade + pass/fail |
| `DROPPED` | No grade card |

**Rule**: Grades are revealed per-phase, not per-grade. Student never sees individual grades before the phase completes.

### Council Suggestion Algorithm (per-member ranking)

- Endpoint: `GET /defense-councils/suggestions?periodId=...` (Admin)
- Ranks all active instructors by domain coverage + workload balance
- Score: `domainCoverageCount - (currentCouncilCount × 0.5)`
- Domain coverage = overlap between instructor's domains and supervisors' domains of eligible theses
- Workload = number of council memberships in the period
- Admin can accept or modify suggestion before creating council

---

## Key Invariants (Never Violate)

1. Pre-thesis and thesis are **completely independent** — no auto-link between them
2. Thesis creation is **instructor-initiated only**; sets `enrollmentStatus = PENDING_VERIFICATION` inline (no separate ThesisEnrollment model)
3. Period statuses must follow the defined sequence — never skip, never reverse
4. `ARCHIVED` is terminal — no mutations allowed after archival
5. Archive requires ALL theses in the period to be `COMPLETED` or `FAILED` or `DROPPED` or `NOT_ELIGIBLE`
6. Slot count (`currentStudents`) must never go negative
7. `allSigned` must be recomputed after every signature upload/delete
8. Credit verification must re-run after `PATCH /course-enrollments/:id/credits`
9. EDUSoft Excel re-upload must preserve manually-set credits
10. Notifications are event-driven — never call `NotificationsService` directly from business logic
11. Period dates must be in strict chronological order — validated on create **and** update
12. Registration window must be ≥ 7 days
13. Period code year part must match `academicYear` (Y1last2 + Y2last2)
14. `academicYear` Y2 must equal Y1 + 1 (no non-consecutive year ranges)
15. Batch requirements for 6 cohort years × 5 majors must exist before opening REGISTRATION (non-bypassable at transition; bypassable at creation with `force=true`)
16. Reviewer must NOT be the same person as thesis supervisor
17. Each thesis assigned to exactly 1 defense council
18. Council members are ordered CHAIR → SECRETARY → MEMBER (role-based; `position` field removed from DB)
19. Phase 1 result auto-calculated when BOTH supervisor and reviewer grades are submitted
20. Final grade auto-calculated when ALL council grades are submitted
21. Chair cannot sit on a council that includes any thesis they supervise
22. `chairCandidates` is required for committee generation — backend rejects if absent or empty

---

## API Quick Reference

| Resource | Base Path | Notes |
|----------|-----------|-------|
| Pre-thesis applications | `/pre-thesis-applications` | apply, review, revoke, submit deliverables |
| Pre-thesis topics | `/pre-thesis-topics` | CRUD, period-filtered |
| Pre-thesis topic templates | `/pre-thesis-topic-templates` | CRUD + clone to period |
| Thesis | `/thesis` | create, edit info, submit, complete. Admin `GET /thesis/admin/all` supports `instructorId` + `reviewerId` query filters |
| Thesis enrollment verification | `/thesis/admin/enrollment-stats`, `/thesis/admin/:id/verify-enrollment`, `/thesis/admin/:id/revoke-enrollment`, `/thesis/admin/bulk-revoke-enrollment` | admin verify/revoke on `Thesis.enrollmentStatus` (no separate model) |
| Registration forms | `/thesis-registration-forms` | signatures, DOCX download |
| Course enrollments | `/course-enrollments` | EDUSoft upload, credit update |
| Batch requirements | `/batch-requirements` | CRUD, lookup by year/major |
| Periods | `/periods` | CRUD, transition, set-current, archive. `POST` returns `{ period, warnings[] }`. `force: true` body field bypasses batch req check. |
| Notifications | `/notifications` | list, unread-count, mark-read |
| Domains | `/domains` | CRUD for research domain catalog (Admin) |
| Thesis reviewers | `/thesis-reviewers` | assign (single + bulk), suggestions (single + bulk), workload, reviewer-centric plan generation + apply (Admin) |
| Defense councils | `/defense-councils` | create council, assign members/theses, member suggestions (Admin) |
| Thesis grades | `/thesis-grades` | submit/view grades (role-based) |
