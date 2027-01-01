# CSE-HCMIU Thesis Management System — Business Logic Documentation

## System Overview

A digital thesis management system for the CSE Department at HCMIU with **two completely independent workflows**: Pre-Thesis (student-initiated) and Thesis (instructor-initiated). The system manages the full lifecycle from topic registration through deliverable submission, digital signatures, and completion.

### Two-Workflow Architecture

| Aspect | Pre-Thesis (DCLV/DACN) | Thesis (LVTN/DATN) |
|--------|------------------------|---------------------|
| **Initiated by** | Student applies to a topic | Instructor creates thesis & assigns students |
| **Topic browsing** | Yes — `PreThesisTopic` catalog | No — instructor defines project directly |
| **Verification record** | `PreThesisApplication` (status field) | `Thesis.enrollmentStatus` (inline field — no separate model) |
| **Work tracking** | `PreThesis` (auto-created on VERIFIED) | `Thesis` (created by instructor) |
| **EDUSoft course** | `PRE_THESIS` | `THESIS` |
| **Digital signatures** | Not applicable | Student + Instructor |
| **Registration form** | Not applicable | `ThesisTopicRegistrationForm` DOCX generation |

**Key rule**: There is NO automatic connection between the two workflows. Completing a pre-thesis does NOT auto-create a thesis.

### Infrastructure

| Component | Technology | Purpose |
|-----------|-----------|---------|
| **Backend** | NestJS + TypeScript | REST API server |
| **Database** | PostgreSQL + Prisma ORM | Relational data |
| **File Storage** | MinIO (S3-compatible) | Signatures, reports, Excel uploads |
| **Queue** | Bull Queue + Redis | Batch Excel processing |
| **Frontend** | React 18 + TypeScript + Vite | SPA with role-based routing |

**MinIO Buckets:**
- `thesis-registration-forms` — Digital signatures (student/instructor PNG images)
- `thesis-reports` — Thesis report submissions (PDF/DOCX)
- `enrollment-files` — EDUSoft Excel uploads for verification
- `pre-thesis-submissions` — Pre-thesis deliverables

---

## Period Lifecycle

Every semester is managed through a `Period` entity with a strict status flow:

```
PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED
```

| Status | What happens |
|--------|-------------|
| `PLANNING` | Admin configures the period (dates, batch requirements). Instructors create topics. |
| `REGISTRATION` | Students can browse topics and submit pre-thesis applications. Instructors can create theses. |
| `REVIEW` | Instructors review and accept/deny pre-thesis applications. No new student applications. |
| `VERIFICATION` | Admin uploads EDUSoft Excel data. System verifies enrollment & credits. |
| `EXECUTION` | Students submit deliverables (optional). Digital signature workflow active. |
| `ARCHIVED` | Terminal state. No changes allowed. Requires all theses to be in terminal state (COMPLETED, FAILED, DROPPED, or NOT_ELIGIBLE). |

**Period key dates (must be provided in this chronological order):**
- `planningStartDate` / `planningEndDate` — Admin configuration window
- `registrationStartDate` / `registrationEndDate` — Application window (minimum 7 days)
- `reviewDeadline` — Instructor must complete reviews by this date
- `verificationDate` — Admin verification target
- `submissionDeadline` — Optional student submission deadline
- `maxApplicationsPerStudent` — Limits concurrent pre-thesis applications

**Date ordering rule:** All dates must satisfy:
```
planningStart ≤ planningEnd ≤ registrationStart ≤ registrationEnd
  ≤ reviewDeadline ≤ verificationDate ≤ submissionDeadline
```
Violation throws `400 Bad Request` with the exact pair and dates that are out of order. This is enforced on both `POST /periods` and `PATCH /periods/:id`.

---

## Phase 0: Admin Preparation (PLANNING status)

### Step 0.1: Configure Batch Credit Requirements

Admin creates credit requirements per batch year + major. These determine the minimum credits a student needs to be eligible for thesis/pre-thesis courses.

**Formula:**
```
minimumCredits = Math.ceil((totalRequiredCredits - thesisCourseCredits) × minimumPercentage)

Example: 2019 IT batch
  totalRequiredCredits: 126
  thesisCourseCredits: 10
  minimumPercentage: 0.9
  minimumCredits = Math.ceil((126 - 10) × 0.9) = 105 credits required
```

**Lookup:** Exact match by `(batchYear, major)`. If no exact match, falls back to wildcard `(batchYear, '*')` — useful when all majors in a batch year share the same requirements.

**API:** `POST /batch-requirements` (Admin only)

### Step 0.2: Period Creation & Configuration

Admin creates a new period with all date boundaries and transitions it through statuses as the semester progresses.

#### Period Code Format

Period codes follow the pattern `SEMx-YYYY`:
- `SEM` — fixed prefix
- `x` — semester digit (`1` = Semester 1, `2` = Semester 2, `3` = Semester 3)
- `-` — separator
- `YYYY` — last 2 digits of `academicYear` Y1 concatenated with last 2 digits of Y2

**Example:** Code `SEM1-2526` → Semester 1 of academic year `2025-2026`
- Semester digit: `1`
- Year part: `25` (from 2025) + `26` (from 2026) = `2526`

**Example:** Code `SEM3-2526` → Semester 3 of academic year `2025-2026`

**Code regex:** `/^SEM\d-\d{4}$/` (validated by DTO)

#### Academic Year Format

`academicYear` must be in the format `YYYY-YYYY` where **Y2 = Y1 + 1** (consecutive years).

Valid: `2025-2026`, `2024-2025`
Invalid: `2024-2026`, `2020-2030`

#### Period Creation Validation Rules

`POST /periods` runs deep validation before writing to the database. All hard blocks throw `400 Bad Request`:

| Check | Severity | Bypassable? | Error example |
|-------|----------|-------------|---------------|
| Academic year consecutive (Y2 = Y1 + 1) | HARD BLOCK | No | `Academic year "2024-2026" is invalid — Y2 must be Y1 + 1 (expected "2025")` |
| Code ↔ academic year consistency | HARD BLOCK | No | `Code "SEM1-2526" is inconsistent with academic year "2024-2025" — code year part must be "2425"` |
| Date ordering (all 7 pairs) | HARD BLOCK | No | `Date ordering violation: registrationEndDate (2025-02-01) must be ≤ reviewDeadline (2025-01-15)` |
| Registration window ≥ 7 days | HARD BLOCK | No | `Registration window must be at least 7 days (current: 3 day(s))` |
| Batch credit requirements coverage | HARD BLOCK → warn if `force=true` | Yes (`force=true`) | `Missing batch credit requirements for 30 cohort(s)...` |
| Duplicate semester in same academic year | WARN only | N/A | Warning returned in response |

#### Batch Requirements Coverage Check

Before creating a period for academic year `Y1-Y2`, the system checks that `BatchCreditRequirement` records exist for all relevant student cohorts. Students can stay up to 8 years, so the relevant batch years are `[Y1-7, Y1-6, Y1-5, Y1-4, Y1-3, Y1-2]` across all 5 majors (`CE`, `CS`, `DS`, `IT`, `NE`) — 30 pairs total.

If any pair is missing:
- Without `force=true` → `400 Bad Request` listing all missing `(batchYear, major)` pairs
- With `force=true` → period created, response includes `warnings[]` listing the missing pairs

#### `POST /periods` Response Shape

```json
{
  "period": { ...periodObject },
  "warnings": [
    "WARNING: 5 batch cohort(s) have no credit requirements: 2018-CE, 2018-CS, ..."
  ]
}
```

`warnings` is always present (empty array if no warnings).

#### PLANNING → REGISTRATION Transition Batch Check

When transitioning `PLANNING → REGISTRATION`, the same batch requirements coverage check runs again — but this time it is **not bypassable** (no `force` option). All 30 `(batchYear, major)` pairs must have requirements or the transition is blocked with `400 Bad Request`.

This acts as a second safety net: even if a period was created with `force=true`, the admin must add the missing requirements before opening registration.

#### Update Validation

`PATCH /periods/:id` also enforces date ordering. The incoming patch is merged with the existing period's dates and the full ordering constraint is checked on the merged result. This prevents an update that breaks the ordering even when only some dates are provided.

**API:**
- `POST /periods` — Create period (returns `{ period, warnings }`)
- `PATCH /periods/:id` — Update period dates/settings (validates merged date ordering)
- `PATCH /periods/:id/transition` — Advance status (e.g., PLANNING → REGISTRATION)
- `POST /periods/:id/set-current` — Mark as current active period

---

## Workflow A: Pre-Thesis (Student-Initiated)

### Phase A1: Registration (REGISTRATION status)

#### Step A1.1: Instructor Creates Topics

Instructors publish pre-thesis topics for students to browse and apply to. Topics can be created from scratch or cloned from reusable templates.

**Topic information:** Title, description, topic type (DCLV/DACN/etc.), max students, program types (CQ/CN/IU), prerequisites, references, extra instructors.

**Slot system:** Each topic has `maxStudents` and `currentStudents`. When `currentStudents >= maxStudents`, topic status becomes `FULL` and no new applications are accepted.

**Editing rules:** For both the owning instructor and admins, `maxStudents` cannot go below `currentStudents`, and topics in an `ARCHIVED` period cannot be edited.

**API:**
- `POST /pre-thesis-topics` — Create topic (Instructor)
- `POST /pre-thesis-topic-templates/:id/clone/:periodId` — Clone from template

#### Step A1.2: Student Browses Topics

Students view the topic catalog with real-time slot availability, filtered by period. The `getTopicAvailability()` utility computes effective status: `AVAILABLE`, `FULL`, `INACTIVE`, or `SEMESTER_CLOSED`.

**API:** `GET /pre-thesis-topics/period/:periodId`

#### Step A1.3: Student Submits Application

Student selects a topic and submits an application with an optional motivation letter. System creates a `PreThesisApplication` with status `PENDING_INSTRUCTOR_REVIEW`.

**Validation rules:**
- Registration period must be open
- Topic must not be FULL
- Student must not have already applied to the same topic
- Student must not exceed `maxApplicationsPerStudent` for the period

**API:** `POST /pre-thesis-applications/apply`

### Phase A2: Instructor Review (REVIEW status)

#### Step A2.1: Instructor Reviews Applications

Instructors see all pending applications for their topics and accept or deny each one.

**ACCEPT action (within a transaction):**
1. Verify no existing accepted application for the same student in the same period
2. Update status → `INSTRUCTOR_ACCEPTED`
3. Increment `topic.currentStudents` by 1
4. If `currentStudents >= maxStudents`, mark topic as `FULL`

**DENY action:**
- Update status → `INSTRUCTOR_DENIED`
- Slots remain unchanged
- Student can apply to other topics

**API:**
- `GET /pre-thesis-applications/instructor/applications` — View applications
- `POST /pre-thesis-applications/review` — Accept/deny (body: `{ applicationId, decision: 'ACCEPT' | 'REJECT', comment? }`)

### Phase A3: Admin Verification (VERIFICATION status)

#### Step A3.1: Upload EDUSoft Data (Pre-Thesis Course)

Admin uploads an Excel file from EDUSoft containing students enrolled in the **pre-thesis course**. The system parses the Excel and stores `CourseEnrollment` records.

**Expected Excel columns:** No., Student ID, Full name, Date of birth, Class, Credits

**Credits column is optional.** If absent, blank, or not a number (e.g. "N/A") for some rows, those `CourseEnrollment` records are stored with `credits = null`. Credits already stored for the student, such as a value an admin entered by hand, are kept and used for verification.

**API:** `POST /course-enrollments/pre-thesis/upload` (Admin, multipart/form-data)

#### Step A3.2: Automated Verification

For each `PreThesisApplication` with status `INSTRUCTOR_ACCEPTED` (or `NOT_ENROLLED_EDUSOFT` / `INVALID_CREDITS` / `PENDING_CREDIT_UPDATE` from prior runs):

```
IF student NOT found in EDUSoft data:
  → Status = NOT_ENROLLED_EDUSOFT ❌

IF student found BUT credits = null:
  → Status = PENDING_CREDIT_UPDATE ⏳
  (admin must supply the credit value manually)

IF student found AND credits present:
  IF credits >= minimumCredits (from batch requirements):
    → Status = VERIFIED ✅
  ELSE:
    → Status = INVALID_CREDITS ❌
```

**Slots are NOT affected** — they were already adjusted during instructor acceptance.

#### Step A3.2b: Manual Credit Update (when credits were missing)

Admin can set the credit value for any `CourseEnrollment` record. The system immediately re-verifies the linked application and updates its status to `VERIFIED` or `INVALID_CREDITS`.

**API:** `PATCH /course-enrollments/:id/credits` (body: `{ credits: number }`)

#### Step A3.3: Discrepancy Detection

System automatically detects two types of discrepancies:
- **`STUDENT_IN_EDUSOFT_NOT_TMS`** — Enrolled in EDUSoft but has no application in the system
- **`STUDENT_IN_TMS_NOT_EDUSOFT`** — Has an application but not enrolled in EDUSoft

Admin can resolve or ignore each discrepancy.

**API:**
- `GET /verification-discrepancies` — List discrepancies
- `PUT /verification-discrepancies/:id/resolve` — Mark as resolved
- `PUT /verification-discrepancies/:id/ignore` — Ignore

#### Step A3.4: Manual Intervention

Admin can manually revoke an application (e.g., after investigation).

**Revoke action:**
- Status → `ADMIN_REVOKED`
- `topic.currentStudents` decremented by 1
- Topic status restored to `ACTIVE` if it was `FULL`

**API:** `POST /pre-thesis-applications/:id/revoke`

### Phase A3.5: PreThesis Auto-Creation (on VERIFIED)

When a `PreThesisApplication` reaches `VERIFIED` status during EDUSoft verification, the system automatically creates a `PreThesis` record linking the student, topic, period, and application. This separates the **application tracking** concern from the **work/submission** concern.

**PreThesis model:**
- `id`, `periodId`, `studentId`, `topicId`, `applicationId`
- `status`: always `IN_PROGRESS` (no completion flow in this iteration)
- Unique constraint: `(periodId, studentId)` — one pre-thesis per student per period
- Submissions are linked to `PreThesis` (not to `PreThesisApplication`)

**Auto-creation happens in 3 code paths** within `CourseEnrollmentsService`:
1. Initial EDUSoft Excel upload verification
2. Re-upload verification (re-verifying existing applications)
3. Manual credit update via `PATCH /course-enrollments/:id/credits`

### Phase A4: Execution (EXECUTION status)

#### Step A4.1: Student Submits Deliverables (Optional)

Students with a `PreThesis` record (created when their application is `VERIFIED`) can submit deliverables. There are no mandatory phases — submissions are a flat list.

**Submission types:**
- `REPORT` — File upload (PDF/DOCX, max 50MB), stored in MinIO
- `REPOSITORY` — GitHub link with optional description

**Deadline enforcement:** Submissions blocked after `submissionDeadline` (if set on the period). Period must not be `ARCHIVED`.

**Ownership check:** Only the pre-thesis owner (student) can create/delete submissions.

**API:**
- `GET /pre-thesis/my` — Get student's pre-thesis for current period (query: `periodId?`)
- `GET /pre-thesis/:id` — Get pre-thesis by ID
- `POST /pre-thesis/:id/submissions` — Submit deliverable
- `GET /pre-thesis/:id/submissions` — List submissions
- `DELETE /pre-thesis/:id/submissions/:subId` — Delete submission (before deadline)
- `GET /pre-thesis/files/:submissionId` — Download file
- `GET /pre-thesis/instructor/students` — Instructor's pre-thesis students (query: `periodId?`)
- `GET /pre-thesis-applications/files/:submissionId` — Download file

---

## Workflow B: Thesis (Instructor-Initiated)

### Phase B1: Thesis Creation (REGISTRATION or REVIEW status)

#### Step B1.1: Instructor Creates Thesis

The instructor directly creates a thesis project and assigns students. There is no topic browsing or application step — the instructor defines everything.

**Required fields:** Period, student (ID + name), thesis title, goals
**Optional fields:** agreed requirements, extra instructors (co-advisors), notes

**System auto-sets:**
- `Thesis.enrollmentStatus = PENDING_VERIFICATION` for the assigned student
- This enrollment status must be moved to `VERIFIED` by admin (via EDUSoft upload or manual override) before thesis execution is considered fully validated
- There is no separate `ThesisEnrollment` model; verification fields live directly on `Thesis`

**API:** `POST /thesis` (Instructor only)

### Phase B2: Admin Verification (VERIFICATION status)

#### Step B2.1: Upload EDUSoft Data (Thesis Course)

Admin uploads an Excel file from EDUSoft containing students enrolled in the **thesis course** (separate from the pre-thesis course upload).

**Credits column is optional.** If absent, blank, or not a number (e.g. "N/A") for some rows, those `CourseEnrollment` records are stored with `credits = null`. Credits already stored for the student, such as a value an admin entered by hand, are kept and used for verification.

**API:** `POST /course-enrollments/thesis/upload` (Admin, multipart/form-data)

#### Step B2.2: Enrollment Verification

For each `Thesis` whose `enrollmentStatus` is `PENDING_VERIFICATION` (or `NOT_ENROLLED_EDUSOFT` / `INVALID_CREDITS` / `PENDING_CREDIT_UPDATE` from prior runs):

```
IF student NOT found in EDUSoft data:
  → Status = NOT_ENROLLED_EDUSOFT ❌

IF student found BUT credits = null:
  → Status = PENDING_CREDIT_UPDATE ⏳
  (admin must supply the credit value manually)

IF student found AND credits present:
  IF credits >= minimumCredits:
    → Status = VERIFIED ✅
  ELSE:
    → Status = INVALID_CREDITS ❌
```

#### Step B2.2b: Manual Credit Update (when credits were missing)

Admin can set the credit value for any `CourseEnrollment` record. The system immediately re-verifies the linked thesis (updating `Thesis.enrollmentStatus`) to `VERIFIED` or `INVALID_CREDITS`.

**API:** `PATCH /course-enrollments/:id/credits` (body: `{ credits: number }`)

Admin can also manually verify or revoke individual thesis enrollments. These operations update `Thesis.enrollmentStatus` directly — there is no separate enrollment table.

**Revoking also drops the thesis:** `Thesis.status` becomes `DROPPED` (terminal), so verifying the enrollment again does not bring the thesis back. A thesis past `IN_PROGRESS` can only be revoked with `force: true`, which also deletes its grades, reviewer, and council assignment. Resolving a discrepancy with `REMOVE_APPLICATION` drops an `IN_PROGRESS` thesis too, but leaves the status of later ones unchanged.

**API:**
- `GET /thesis/admin/all?enrollmentStatus=...` — List theses filtered by enrollment status (Admin)
- `GET /thesis/admin/enrollment-stats?periodId=...` — Stats breakdown by `enrollmentStatus` for a period
- `POST /thesis/admin/:id/verify-enrollment` — Manually override enrollment status (body: `{ status, adminComment?, creditsVerified? }`)
- `POST /thesis/admin/:id/revoke-enrollment` — Revoke enrollment (body: `{ comment? }`)
- `POST /thesis/admin/bulk-revoke-enrollment` — Bulk revoke (body: `{ thesisIds: string[], comment? }`)

### Phase B3: Thesis Execution (EXECUTION status)

#### Step B3.1: Edit Thesis Information

Both students and instructors can edit thesis details (title, goals, requirements, contact info, extra instructors) through the shared edit page.

**API:** `PATCH /thesis/:id/info`

#### Step B3.2: Submit Deliverables (Optional)

Students can optionally submit deliverables. There are no mandatory phases — submissions are a flat list.

**Submission types:** Same as pre-thesis — `REPORT` (file upload) or `REPOSITORY` (GitHub link)

**Thesis status:** Follows the expanded lifecycle: `IN_PROGRESS → SUBMITTED → PHASE1_GRADING → ELIGIBLE_FOR_DEFENSE/NOT_ELIGIBLE → DEFENSE_SCHEDULED → COMPLETED/FAILED`. Supervisor can mark as `DROPPED` from `IN_PROGRESS`, `SUBMITTED`, or `PHASE1_GRADING`. See "Thesis Execution Status" section for full details.

**Deadline enforcement:** Submissions blocked after `submissionDeadline` (if set on the period).

**API:**
- `POST /thesis/:id/submissions` — Submit deliverable (multipart/form-data)
- `GET /thesis/:id/submissions` — List submissions
- `DELETE /thesis/:id/submissions/:subId` — Delete submission

#### Step B3.3: Digital Signature Workflow

The thesis registration form requires digital signatures from all parties. This is a **thesis-only** feature (NOT available for pre-thesis).

**Signature order:**
1. Student signs
2. Instructor signs

**`allSigned` calculation:**
- Student + Instructor signatures required (allSigned when both present)

**Signature process:**
1. User draws signature on a canvas component (`react-signature-canvas`)
2. Canvas exported as PNG blob
3. PNG uploaded to MinIO: `{thesisId}/signatures/{student|instructor}-signature.png`
4. Database record (`ThesisTopicRegistrationForm`) tracks paths and timestamps
5. System recalculates `allSigned` after each upload/delete

**Authorization:**
- Student can only sign/delete their own signature (studentId match)
- Instructors can only sign/delete for theses they supervise (instructorId match)
- Admin can view/download but cannot sign

**Form download:**
- **Unsigned form:** DOCX generated from template with thesis data, no signatures
- **Signed form:** DOCX generated on-demand with whatever signatures currently exist, embedded via `docxtemplater-image-module-free` (150×50 pixels)
- Filename pattern: `DangKyDeTai_{studentUserId}_{status}.docx`

**Re-signing:** Delete existing signature, then upload a new one.

**API:**
- `GET /thesis-registration-forms/:thesisId/status` — Signature status
- `POST /thesis-registration-forms/:thesisId/student-signature` — Upload student signature (PNG, max 2MB)
- `POST /thesis-registration-forms/:thesisId/instructor-signature` — Upload instructor signature
- `DELETE /thesis-registration-forms/:thesisId/student-signature` — Delete for re-signing
- `DELETE /thesis-registration-forms/:thesisId/instructor-signature`
- `GET /thesis-registration-forms/:thesisId/download/base` — Download unsigned DOCX
- `GET /thesis-registration-forms/:thesisId/download/signed` — Download DOCX with available signatures

#### Step B3.4: Thesis Completion

Admin marks thesis as COMPLETED after all deliverables and signatures are in order. Allowed only from `DEFENSE_SCHEDULED`; any other status is rejected.

**API:** `POST /thesis/admin/:id/complete` (Admin only)

---

## Status Flows

### Pre-Thesis Application Status

```
Application Submitted
        ↓
[PENDING_INSTRUCTOR_REVIEW]
        ↓
    ┌───┴───┐
    ↓       ↓
[INSTRUCTOR_  [INSTRUCTOR_
 ACCEPTED]     DENIED]
    ↓
After EDUSoft Upload
    ↓
    ┌────────┬────────────────┬──────────────────────┐
    ↓        ↓                ↓                      ↓
[VERIFIED] [INVALID_CREDITS] [NOT_ENROLLED_EDUSOFT] [PENDING_CREDIT_UPDATE]
                                                         ↓
                                               Admin sets credits manually
                                               (PATCH /course-enrollments/:id/credits)
                                                         ↓
                                                ┌────────┴────────┐
                                                ↓                 ↓
                                           [VERIFIED]    [INVALID_CREDITS]

Any accepted/verified status can be manually → [ADMIN_REVOKED]
```

### Thesis Enrollment Status (stored as `Thesis.enrollmentStatus`)

> **Schema note**: There is no `ThesisEnrollment` model. The `enrollmentStatus` and related verification fields (`enrollmentAdminComment`, `enrollmentVerifiedBy`, `enrollmentVerifiedAt`, `creditsVerified`) live directly on `Thesis`. Admin verify/revoke endpoints are under `/thesis/admin/*`.

```
Thesis Created by Instructor
        ↓
[PENDING_VERIFICATION]   (Thesis.enrollmentStatus default)
        ↓
After EDUSoft Upload
        ↓
    ┌────────┬────────────────┬──────────────────────┐
    ↓        ↓                ↓                      ↓
[VERIFIED] [INVALID_CREDITS] [NOT_ENROLLED_EDUSOFT] [PENDING_CREDIT_UPDATE]
                                                         ↓
                                               Admin sets credits manually
                                               (PATCH /course-enrollments/:id/credits)
                                                         ↓
                                                ┌────────┴────────┐
                                                ↓                 ↓
                                           [VERIFIED]    [INVALID_CREDITS]

Any status can be manually → [ADMIN_REVOKED]
```

### Thesis Execution Status

```
[IN_PROGRESS] → [SUBMITTED] → [PHASE1_GRADING] → [ELIGIBLE_FOR_DEFENSE] or [NOT_ELIGIBLE]
[ELIGIBLE_FOR_DEFENSE] → [DEFENSE_SCHEDULED] → [COMPLETED] or [FAILED]
Special: [IN_PROGRESS] | [SUBMITTED] | [PHASE1_GRADING] → [DROPPED] (supervisor marks, or admin revokes enrollment; terminal)
```

**Status transitions:**
- `IN_PROGRESS → SUBMITTED`: Admin bulk-marks theses as submitted (readiness gate)
- `SUBMITTED → PHASE1_GRADING`: Triggered when a reviewer is assigned to the thesis (single or bulk assignment)
- `PHASE1_GRADING → ELIGIBLE_FOR_DEFENSE`: Auto-calculated when both HD and PB grades are submitted and `(HD + PB) / 2 ≥ 50`
- `PHASE1_GRADING → NOT_ELIGIBLE`: Auto-calculated when `(HD + PB) / 2 < 50` (terminal)
- `ELIGIBLE_FOR_DEFENSE → DEFENSE_SCHEDULED`: Triggered when thesis is assigned to a defense council
- `DEFENSE_SCHEDULED → COMPLETED`: Auto-calculated when all UV grades submitted and `avg(all grades) ≥ 50`
- `DEFENSE_SCHEDULED → FAILED`: Auto-calculated when `avg(all grades) < 50` (terminal)
- `IN_PROGRESS | SUBMITTED | PHASE1_GRADING → DROPPED`: Supervisor marks thesis as dropped (terminal, no undo)
- `IN_PROGRESS → DROPPED`: Admin revokes the thesis enrollment (later statuses need `force: true`)

**Grading (Phase 1 — Supervisor + Reviewer):**
- HD grade: submitted by thesis supervisor only (score 0-100)
- PB grade: submitted by assigned reviewer only (score 0-100)
- When both HD and PB are submitted, system auto-calculates phase 1 average and transitions status

**Grading (Phase 2 — Defense Council, 7 Criteria):**
- Each council member grades using the official university rubric with 7 criteria (total max = 100):
  1. Research problem understanding & literature review (max 15)
  2. Problem formulation & realistic constraints (max 10)
  3. Methods, tools & instrumentation (max 20)
  4. Results meet/exceed objectives (max 20)
  5. Evaluation of validity/reliability (max 10)
  6. Significance & applicability (max 10)
  7. Oral presentation & defense (max 15)
- Individual criterion scores are stored per council member per thesis (model: `CouncilGradeCriteria`)
- The total score (sum of 7 criteria) is stored as the council member's grade in `ThesisGrade.score`
- When all council members have graded, system auto-calculates final grade (average of all supervisor + reviewer + council grades) and transitions to COMPLETED or FAILED
- Pass/fail uses the unrounded average. Grade exports show the average to one decimal, and leave missing grades (and the average, until all are in) blank

**Student Grade Visibility:**
- Students can view their thesis grades ONLY after each phase completes — no real-time per-grade visibility
- Phase 1 grades (supervisor, reviewer, phase 1 average, eligibility result) are shown when thesis status reaches `ELIGIBLE_FOR_DEFENSE`, `NOT_ELIGIBLE`, or later
- Phase 2 grades (council member scores, final grade, pass/fail result) are shown when thesis status reaches `COMPLETED` or `FAILED`
- Before phase completion (`SUBMITTED`, `PHASE1_GRADING`): student sees a "Grading in progress" message only
- When thesis is `DEFENSE_SCHEDULED`: student sees Phase 1 grades + "Defense scheduled" message (no UV grades yet)
- Council information (council name) is shown when defense is scheduled
- **API:** `GET /thesis-grades/thesis/:thesisId` returns all grades for a thesis (no role restriction on the endpoint itself — visibility filtering is done client-side based on thesis status)

**Council Suggestion Algorithm:**
- System suggests optimal council member composition based on domain coverage and workload balance
- **API:** `GET /defense-councils/suggestions?periodId=...` (Admin only)
- Algorithm:
  1. Collect all domain IDs from supervisors of eligible theses (`ELIGIBLE_FOR_DEFENSE` + `DEFENSE_SCHEDULED`) in the period
  2. For each active instructor, count domain overlap with the thesis domain pool (`domainCoverageCount`)
  3. Count the instructor's current council memberships in this period (`currentCouncilCount`)
  4. Composite score: `domainCoverageCount - (currentCouncilCount × 0.5)`
  5. Sort by composite score descending (higher = better candidate)
- Admin can accept the suggestion or modify it before creating the council

**Council Generation Algorithm (`POST /defense-councils/generate`):**

The generation algorithm produces draft councils (not persisted) using a reviewer-centric clustering approach.

**Membership rules:**
- **Reviewer MUST be in the committee** — every thesis's Phase 1 reviewer is a mandatory member of the defense council that judges that thesis. Hard constraint; generation throws if it cannot be satisfied.
- **Supervisor SHOULD be in the committee** — every thesis's supervisor is a preferred council filler, seated only after the mandatory reviewers and the chair. Supervisors fill seats just up to the floor of 3; once the floor is reached, surplus supervisors are dropped (councils stay lean — `councilSize` is a ceiling, not a target).

*Parameters:*
- `maxThesesPerCouncil`: default 8, range 3-20
- `councilSize`: **maximum** members per council, default 5 (UI) / range 3-5. The algorithm treats this as a ceiling — councils may be smaller (down to a floor of 3) when fewer natural members exist; they will never exceed it.
- `chairCandidates`: **required** array of `{ userId, maxCouncils? }`. Restricts who can be assigned the CHAIR role. The backend throws `BadRequestException` if this array is empty or omitted.
  - Only instructors in this list can be chair
  - `maxCouncils` caps how many councils that instructor can chair (omit = no cap)
  - Chair assignment is a **min-cost max-flow b-matching** run *before* members are filled. Among all feasible assignments it minimizes cost: a chair who is already a mandatory reviewer in the cluster costs 0 (takes no new seat), an external chair costs a fixed penalty (a fresh seat), and a small convex per-assignment penalty balances load across chairs. So the matcher **prefers seating an existing reviewer as chair** over injecting an external one, keeping councils lean.
  - Among uncapped chairs, assignments are balanced (fewest-assigned-first)
  - **Chair-supervisor exclusion rule**: a chair cannot sit on a council that includes any thesis they supervise (a chair may, however, be the reviewer of a thesis on the council)

*Step 1 — Cluster by reviewer:*
- Group all eligible theses by their assigned Phase 1 reviewer
- Constraint per cluster: unique reviewers ≤ `councilSize` (so every reviewer fits as a mandatory council member)
- Oversized reviewer groups (one reviewer with more than `maxThesesPerCouncil` theses) are split into chunks of `maxThesesPerCouncil`; the reviewer appears as mandatory member in each resulting council

*Step 2 — Affinity merge:*
- Strong signal: clusters sharing the same supervisor (avoids spreading a supervisor across multiple councils when avoidable)
- Medium signal: one cluster's reviewer is supervisor in the other (cross-link)
- Weak signal: domain overlap between the clusters' thesis domains
- Merging respects `combined reviewers ≤ councilSize` and `combined theses ≤ maxThesesPerCouncil`

*Step 2b — Consolidation merge:*
- Affinity merges only fire when clusters share a signal, so unrelated **under-full** clusters never merge — leaving wasteful councils (a 1-thesis cluster still needs 3 members + a chair). This pass packs under-full clusters together even at zero affinity, ranked by affinity (cohesive merges first) then by fill.
- A merge is eligible only when at least one side is under-full (fewer than `ceil(maxThesesPerCouncil / 2)` theses), so two already-substantial clusters are never force-merged into a mega-council.
- Every committed merge is **gated on global chair feasibility** (the chair b-matching must still succeed for the whole set), so consolidation never turns a chairable plan into an unchairable one.

*Step 3 — Select members per cluster (seating order encodes priority):*
1. Mandatory: every distinct reviewer in the cluster (MUST)
2. Chair (MUST): the matched chair (see chair matching above) — seated only if not already a reviewer on the council
3. Supervisors of theses in the cluster (SHOULD): best-scored first, **only enough to reach the floor of 3** after reviewers + chair. Surplus supervisors are dropped.
4. Domain-matched outsiders: added **only** when reviewers + chair + supervisors still fall short of the floor of 3. Above the floor, empty seats are acceptable — `councilSize` is a ceiling, not a target.
- Scoring (used to rank supervisor/outsider fillers):
  - `reviewerCount × 3` — reviewed theses in this cluster during Phase 1 (inert in the filler path, where candidates are non-reviewers)
  - `supervisorCount × 2` — supervises theses in this cluster
  - `domainCoverage × 1` — tiered domain overlap with cluster's thesis domains (exact = 1.0, same-group = 0.5)
  - `-workloadPenalty × 0.5` — existing council memberships in this period
- Workload is tracked globally across councils to ensure balance

*Step 4 — Validate:*
- After all councils are generated, the algorithm verifies that:
  1. Every thesis's reviewer is on its council (reviewer = MUST)
  2. No council exceeds `councilSize` members (max ceiling)
  3. No council has fewer than 3 members (regulation floor)
- Any violation throws — guarding against silent rule violations.

*Design rationale:* The reviewer is the council member with the most up-to-date judgment of the thesis from Phase 1, so the defense council benefits most from their presence at the oral defense. The supervisor adds context but is not strictly required; supervisor grades were already collected in Phase 1.

**Reviewer Assignment:**

Admin assigns a reviewer to one or more SUBMITTED theses. This transitions each thesis to `PHASE1_GRADING`.

*Single assignment:*
- `POST /thesis-reviewers` — Assign one reviewer to one thesis
- Reviewer must be an active instructor and cannot be the thesis supervisor
- Thesis must be in `SUBMITTED` status

*Bulk assignment:*
- `POST /thesis-reviewers/bulk-assign` — Assign one reviewer to multiple theses at once
- Body: `{ thesisIds: string[], reviewerId: string }`
- Each thesis is validated independently (partial success allowed)
- Returns: `{ succeeded: string[], failed: { id: string, reason: string }[] }`
- Per-thesis validation: must be SUBMITTED, no existing reviewer, reviewer ≠ supervisor
- UI gate: bulk assign button is only enabled when ALL selected theses have status `SUBMITTED`

*Bulk suggestions:*
- `GET /thesis-reviewers/bulk-suggestions?thesisIds=id1,id2,...` — Reviewer suggestions for multiple theses
- Builds the **union** of all supervisor domain IDs across the selected theses
- Excludes **all** supervisors from the candidate pool (not just one)
- Ranks candidates by domain match count against the union set (descending), then workload (ascending)
- Returns the same `ReviewerSuggestion[]` shape as single-thesis suggestions

*Single-thesis suggestions:*
- `GET /thesis-reviewers/suggestions/:thesisId` — Reviewer suggestions for a single thesis
- Matches candidate instructor domains against the thesis supervisor's domains
- Ranks by domain overlap (descending), then current workload (ascending)

**Reviewer Plan Generation (Reviewer-Centric):**

The batch plan algorithm generates an optimal reviewer assignment plan for all unassigned SUBMITTED theses in a period, outputting results **grouped by reviewer** so the admin can immediately see each reviewer's workload.

**UI gate:** The "Generate Reviewer Plan" button in the admin Thesis Management page is disabled when `statsData.submitted === 0` (no SUBMITTED theses without reviewers remain). The backend also enforces this and throws `BadRequestException: 'No SUBMITTED theses without reviewers found in this period'` if called with no eligible theses.

**API:** `POST /thesis-reviewers/generate-plan` (Admin only)
- Body: `{ periodId, maxReviewLoad?, balanceWeight?, availableReviewerIds? }`
- `maxReviewLoad`: Maximum reviews per instructor. Default: adaptive `ceil(theses / eligible instructors) + 2`
- `balanceWeight`: Workload penalty per existing assignment (0-10, default 1). Higher values favor less-loaded instructors.
- `availableReviewerIds`: Optional list of instructor IDs to restrict the reviewer pool. If omitted, all active instructors are considered. The admin configures this list via the Reviewer Configuration UI before generating.

*Algorithm (scoring matrix + greedy best-match):*
1. Fetch all SUBMITTED theses without reviewers in the period (use thesis domains; fallback to supervisor domains)
2. Fetch eligible instructors — if `availableReviewerIds` is provided, only those instructors; otherwise **all active instructors** with their domains and current review workload
3. Build scoring matrix: `score(instructor, thesis) = (+3 × matching domains) - (balanceWeight × total workload)`. Instructor === supervisor → score = -∞ (hard constraint)
4. Greedy assignment: sort theses by fewest eligible reviewers first (hardest to assign first). For each thesis, pick the instructor with the highest score who hasn't exceeded `maxReviewLoad`. Tie-break: lower current workload wins
5. Group output by reviewer (sorted by newAssignments descending)
6. Theses with no eligible reviewer (all at capacity) go to `unassigned[]` with reason

*Response shape:*
```json
{
  "summary": {
    "totalTheses": 30,
    "totalReviewers": 8,
    "totalInstructors": 15,
    "averageLoad": 3.75,
    "maxReviewLoad": 6,
    "warnings": []
  },
  "reviewerGroups": [
    {
      "reviewer": { "id": "...", "fullName": "Dr. A", "academicTitle": "TS.", "domains": [...] },
      "currentWorkload": 1,
      "newAssignments": 5,
      "theses": [
        { "id": "...", "thesisTitle": "CNN-based...", "studentName": "Student A",
          "supervisor": { "id": "...", "fullName": "Dr. B" },
          "domainMatchCount": 2, "domains": [...] }
      ]
    }
  ],
  "unassigned": []
}
```

**Apply Plan:** `POST /thesis-reviewers/apply-plan` — Admin applies the reviewed plan (unchanged contract: `{ periodId, assignments: [{thesisId, reviewerId}] }`). Each assignment is validated independently; partial success allowed.

**Admin Thesis Management Page:**

Route: `/admin/thesis-management`

Lists all theses with server-side filtering:
- Search by student name or thesis title
- Filter by status (dropdown)
- Filter by supervisor / instructor (dropdown, `instructorId` query param)
- Filter by reviewer (dropdown, `reviewerId` query param)
- Sortable columns, paginated (20 per page)
- Bulk actions (Mark Submitted, Assign Reviewer, Export CSV) appear in a dedicated row when rows are selected

**API:** `GET /thesis/admin/all` — Query params: `periodId`, `status`, `instructorId`, `reviewerId`, `search`, `page`, `limit`, `sortBy`, `sortOrder`

**Admin Thesis Detail Page:**

Route: `/admin/thesis-management/:id`

Provides a consolidated admin view of a single thesis with:
- Thesis info (title, students, supervisor, status, dates)
- Reviewer section (assigned reviewer, or assign/remove actions)
- Grade summary (Phase 1: supervisor + reviewer scores + average; Phase 2: council grades; final grade)

This replaces the previously separate "Grade Summary" and "Reviewer Assignment" pages, which have been removed.

**Mark as Dropped:**
- Only the thesis supervisor can mark their thesis as DROPPED, from IN_PROGRESS, SUBMITTED, or PHASE1_GRADING
- Terminal status — no undo, thesis exits the pipeline entirely

### Period Status

```
[PLANNING] → [REGISTRATION] → [REVIEW] → [VERIFICATION] → [EXECUTION] → [ARCHIVED]
```

---

## Slot Management (Pre-Thesis Topics Only)

Thesis projects have no slot system — the instructor directly assigns students.

### When Slots Decrease (-1):
- Instructor accepts a pre-thesis application

### When Slots Increase (+1):
- Admin revokes an accepted/verified application
- Student withdraws an accepted application (if allowed)

### Rules:
- Slots can never go negative
- When `currentStudents >= maxStudents`, topic status → `FULL`
- When a slot is freed and topic was `FULL`, status → `ACTIVE` (other statuses like `INACTIVE` are preserved)
- Application creation (`applyForTopic`) is wrapped in a database transaction to prevent race conditions on concurrent applications to the same topic

---

## User Roles & Permissions

### Student
- Browse pre-thesis topics and submit applications
- View own application status and submit deliverables (pre-thesis)
- View own thesis, edit contact info, submit deliverables (thesis)
- View own thesis grades after each grading phase completes (not real-time per-grade)
- Sign registration form (thesis only)
- Download registration forms

### Instructor
- Create and manage pre-thesis topics (from templates or scratch)
- Review (accept/deny) student applications
- Create thesis projects and assign students
- Sign registration form (thesis only)
- View student progress and download submissions

### Admin
- Manage periods (create, configure dates, transition statuses)
- Configure batch credit requirements
- Upload EDUSoft Excel data (separate for pre-thesis and thesis courses)
- View and manage all applications and thesis enrollments
- Revoke applications and enrollments
- View and resolve verification discrepancies
- Mark theses as submitted (bulk) and assign reviewers (single or bulk)
- Mark theses as completed
- Create defense councils with domain-based member suggestions
- View thesis details and grade summaries (via admin thesis detail page)

---

## Student ID Format

```
DDMMPPYYNNN
DD = Department (IT)
MM = Major (IT, CS, DS, CE, NE)
PP = Program (IU, CQ, CN, B2, SN, VH, TX)
YY = Batch year (e.g., 22 = 2022)
NNN = Sequential number

Example: ITCSIU22001 = IT Dept, CS Major, IU Program, 2022 batch, #001
```

**Supported majors:**

| Code | Major |
|------|-------|
| ITIT | Information Technology |
| ITCS | Computer Science |
| ITDS | Data Science |
| ITCE | Computer Engineering |
| ITNE | Network Engineering |

---

## Authentication

- **Local login:** `POST /auth/login` with userId + password → JWT access token
- **Microsoft OAuth:** `/auth/microsoft` → callback with token
- **Role-based guards:** All endpoints protected by `JwtAuthGuard` + `RolesGuard`
- **Token storage:** JWT stored in localStorage, attached via Axios interceptor
- **Auto-logout:** 401 responses clear auth state and redirect to login

---

**System Status**: Production-ready
**Last Updated**: May 8, 2026
