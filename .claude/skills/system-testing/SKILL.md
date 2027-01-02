---
name: system-testing
description: Generate structured test case tables for the CSE Thesis Management System. Covers feature tests, full-flow tests, status transition tests, permission tests, validation tests, and business rule compliance tests. Use when the user asks to create test cases, test plans, QA checklists, or wants to verify system behavior against business rules.
---

# System Testing — CSE Thesis Management System

## Quick Start

1. Read business docs to understand the domain being tested:
   - `.claude/skills/business-analysis/references/business.md` — compact rules cheat-sheet
   - `.claude/skills/business-analysis/references/grading-defense.md` — grading & defense spec
   - `DOCUMENT.md` — canonical full spec
2. Identify which **test type** the user wants (see Test Types below)
3. Identify which **domain** to test (see Domain Reference below)
4. Generate a test case table using the appropriate template

## Test Types

| Type | Code | When to use | Scope |
|------|------|-------------|-------|
| **Feature Test** | `FT` | Test a single feature/endpoint in isolation | 1 module |
| **Full Flow Test** | `FF` | Test an end-to-end workflow across multiple steps | Multi-module |
| **Status Transition Test** | `ST` | Validate a state machine exhaustively | 1 status enum |
| **Permission Test** | `PT` | Verify role-based access for a set of endpoints | 1 module |
| **Validation Test** | `VT` | Test input validation, boundary values, constraints | 1 endpoint |
| **Business Rule Test** | `BR` | Verify system invariants are not violated | Cross-cutting |
| **Integration Test** | `IT` | Test cross-module side effects and cascading logic | 2+ modules |
| **Negative Test** | `NT` | Test that forbidden/invalid operations are rejected | 1 module |

When the user says "test this feature" → `FT`. "Test the full flow" → `FF`. "Test all status transitions" → `ST`. If unclear, ask.

## Test Case Table Format

Every test case table MUST use this structure:

```markdown
| ID | Category | Test Case | Preconditions | Steps | Expected Result | Priority |
|----|----------|-----------|---------------|-------|-----------------|----------|
| FT-PTA-001 | Happy Path | ... | ... | ... | ... | HIGH |
```

### ID Convention

`{Type}-{Domain}-{Number}`

Domain codes:
- `PER` — Periods
- `PTA` — Pre-Thesis Applications
- `PTT` — Pre-Thesis Topics
- `PT` — Pre-Thesis (work tracking)
- `TH` — Thesis
- `TE` — Thesis Enrollments
- `CE` — Course Enrollments (EDUSoft)
- `SIG` — Signatures / Registration Forms
- `BR` — Batch Requirements
- `GRD` — Grading (supervisor, reviewer, council)
- `DC` — Defense Councils
- `REV` — Thesis Reviewers
- `NOT` — Notifications
- `DSC` — Discrepancies
- `AUTH` — Authentication
- `DOM` — Domains
- `INS` — Instructors

### Link to Browser Tests

The `feature` skill turns a plan into Playwright tests. `testing/<feature>-test-plan.md` is
checked against `client/e2e/<feature>.spec.ts`, and each test title starts with the ID it
covers (`FT-PTA-001: ...`). Once that spec exists, the run fails for every ID in the plan
without a test, so keep cases meant for manual or API testing in a separate plan. Never
reuse or renumber an ID.

### Priority Levels

| Priority | Criteria |
|----------|----------|
| **CRITICAL** | Data integrity, security, money-equivalent (grade calculation, credit verification) |
| **HIGH** | Core business flows, status transitions, permission enforcement |
| **MEDIUM** | Secondary features, edge cases that affect UX |
| **LOW** | Cosmetic, nice-to-have, rarely triggered paths |

## How to Generate Test Cases

### For Feature Tests (FT)

1. Identify the feature's API endpoint(s)
2. Read the service file to understand the logic
3. Generate cases for:
   - **Happy path** — normal successful operation
   - **Auth/permission** — wrong role tries the action
   - **Period status** — operation attempted in wrong period status
   - **Validation** — missing/invalid input fields
   - **Business rule** — domain-specific constraints
   - **Edge cases** — boundary values, empty data, concurrent operations

### For Full Flow Tests (FF)

1. Pick a workflow (Pre-Thesis lifecycle, Thesis lifecycle, Grading pipeline, etc.)
2. List all steps in chronological order
3. For each step, define the actor, action, and expected state change
4. Include decision branches (e.g., accept vs deny, eligible vs not eligible)
5. Test the complete happy path first, then alternate paths

### For Status Transition Tests (ST)

1. Pick a status enum (PeriodStatus, ApplicationStatus, ThesisStatus, etc.)
2. For each valid transition: test that it works with correct preconditions
3. For each invalid transition: test that it's rejected
4. Test terminal states: verify no transitions out are possible
5. Test auto-transitions: verify system triggers them correctly

### For Permission Tests (PT)

1. List all endpoints in the module
2. For each endpoint, test with each role: STUDENT, INSTRUCTOR, ADMIN
3. Verify: correct role succeeds, wrong roles get 403
4. Test ownership: student accessing another student's data → 403
5. Test relationship-based auth: instructor accessing non-owned thesis → 403

## System Domains & What to Test

For detailed test areas per domain, see [test-catalog.md](test-catalog.md).

### Domain Quick Reference

| Domain | Key Business Rules | Critical Test Areas |
|--------|-------------------|---------------------|
| **Periods** | Date ordering, 7-day min registration, batch req coverage, auto-transition | Status transitions, date validation, PLANNING→REGISTRATION gate |
| **Pre-Thesis Apps** | Max applications, slot management, duplicate guard, accept transaction atomicity | Apply → Review → Verify flow, slot counting, concurrent accepts |
| **Thesis** | Instructor-only creation, independent from pre-thesis, expanded status flow | Creation, status lifecycle, DROPPED marking |
| **Credit Verification** | Formula calculation, smart upsert, null credits handling, re-verify on credit update | EDUSoft upload, PENDING_CREDIT_UPDATE resolution, re-upload preserves manual credits |
| **Signatures** | Signing order, allSigned calculation, re-signing, thesis-only | Solo vs team flows, order enforcement, allSigned edge cases |
| **Grading** | Relationship-based auth (not role-based), phase auto-calculation, threshold 50 | supervisor and reviewer grades by the correct person only, phase 1 auto-calc, final grade auto-calc |
| **Defense Councils** | 3-5 members, CHAIR+MEMBER+SECRETARY | Council creation, thesis assignment, grading per member |
| **Notifications** | Event-driven only, never direct calls, DB + socket delivery (no email) | Event emission after business logic, correct recipients, priority ordering |

## Key Invariants to Always Test

These 20 invariants from the spec should be covered in every comprehensive test plan:

1. Pre-thesis and thesis are completely independent
2. Thesis creation is instructor-initiated only
3. Period statuses follow sequence — never skip/reverse
4. ARCHIVED is terminal — no mutations
5. Archive requires all theses in terminal state
6. Slot count never goes negative
7. allSigned recomputed after every signature change
8. Credit verification re-runs after manual credit update
9. EDUSoft re-upload preserves manually-set credits
10. Notifications are event-driven only
11. Period dates in strict chronological order
12. Registration window ≥ 7 days
13. Period code matches academicYear
14. academicYear Y2 = Y1 + 1
15. Batch requirements coverage before REGISTRATION
16. Reviewer ≠ thesis supervisor
17. Each thesis in exactly 1 defense council
18. Each council member submits exactly 1 grade per thesis
19. Phase 1 auto-calculated when both supervisor and reviewer grades are submitted
20. Final grade auto-calculated when all council grades are submitted

## Output Guidelines

- **Write test plans to a markdown file in the repo's `testing/` directory** — do NOT display full tables in chat. Plans are committed to a public repository: never name a real person
- File naming convention: `{feature-or-domain}-test-plan.md` (kebab-case), e.g. `thesis-grading-council-test-plan.md`
- Use the `Write` tool to create the file; after creation, respond in chat with only a brief summary: file path, section headings, total test count, and priority breakdown
- Always structure test cases as **markdown tables** inside the file
- Group by category (Happy Path, Validation, Permission, Edge Case, etc.) with section headers
- Include at least 1 happy-path and 2-3 negative/edge cases per feature
- For full flows: 1 complete happy path + branches for each decision point
- For status transitions: cover ALL valid + ALL invalid transitions
- If a matching test plan file already exists, ask the user whether to overwrite, append, or create a versioned file

## Tester Tracker — xlsx Export

When a human tester needs to execute the plan and track results, generate an
xlsx tracker from the markdown plan via the bundled script. The markdown file
remains the source of truth; the xlsx is a disposable tracking artifact.

**Script:** [generate_xlsx.py](generate_xlsx.py)

**Usage:**

```bash
python3 .claude/skills/system-testing/generate_xlsx.py \
    testing/<feature>-test-plan.md \
    testing/<feature>-test-tracker.xlsx
```

Install dependency once: `pip3 install openpyxl --break-system-packages`.

**What the script produces** (see [xlsx-template.md](xlsx-template.md) for the full spec):

- One worksheet per `## N. Section Heading` in the markdown
- Original markdown columns preserved + 5 tracker columns appended:
  `Status`, `Actual Result`, `Tester`, `Date`, `Notes`
- `Status` cells are a dropdown: `NOT RUN`, `PASS`, `FAIL`, `BLOCKED`, `SKIP`,
  with conditional-format color coding
- `Priority` cells auto-color by severity (CRITICAL red, HIGH amber, MEDIUM
  blue, LOW green)
- Header row frozen, autofilter enabled, alt-row shading, borders
- A `Summary` sheet at index 0 with per-sheet totals + grand total, computed
  via `COUNTIF` formulas (updates live as testers fill in Status)

**Rules:**

- Do NOT hand-write xlsx files or hand-edit cells via scripts — always
  regenerate from the markdown source to avoid drift.
- When the test plan markdown changes, regenerate the xlsx (the script
  overwrites the output file).
- File naming: `{feature-or-domain}-test-tracker.xlsx`, stored alongside the
  plan markdown in `testing/`.
- If the tester has already logged results in a prior tracker, warn the user
  before regenerating (it will overwrite their status entries).

## Example Output

### Feature Test: Student Applies for Pre-Thesis Topic

| ID | Category | Test Case | Preconditions | Steps | Expected Result | Priority |
|----|----------|-----------|---------------|-------|-----------------|----------|
| FT-PTA-001 | Happy Path | Student successfully applies to a topic | Period in REGISTRATION; topic ACTIVE with available slots; student has < max applications | POST /pre-thesis-applications/apply with valid topicId | 201 Created; application status = PENDING_INSTRUCTOR_REVIEW; notification sent to instructor | CRITICAL |
| FT-PTA-002 | Validation | Apply when period not in REGISTRATION | Period in REVIEW status | POST /pre-thesis-applications/apply | 400 Bad Request: period status violation | HIGH |
| FT-PTA-003 | Business Rule | Apply when topic is FULL | Topic has currentStudents >= maxStudents | POST /pre-thesis-applications/apply | 400 Bad Request: topic is full | HIGH |
| FT-PTA-004 | Business Rule | Apply exceeding max applications | Student already has maxApplicationsPerStudent active applications | POST /pre-thesis-applications/apply | 400 Bad Request: max applications exceeded | HIGH |
| FT-PTA-005 | Business Rule | Duplicate application to same topic | Student already applied to this topic in this period | POST /pre-thesis-applications/apply | 409 Conflict: already applied | HIGH |
| FT-PTA-006 | Permission | Instructor tries to apply | Logged in as INSTRUCTOR | POST /pre-thesis-applications/apply | 403 Forbidden | HIGH |
| FT-PTA-007 | Edge Case | Apply to last available slot | Topic has currentStudents = maxStudents - 1 | POST /pre-thesis-applications/apply | 201 Created; topic remains ACTIVE (slot not yet accepted) | MEDIUM |

### Full Flow: Pre-Thesis Happy Path

| Step | Actor | Action | Expected State Change | Verify |
|------|-------|--------|----------------------|--------|
| 1 | Admin | Create period with all dates | Period created, status = PLANNING | Dates in order, batch reqs warning if missing |
| 2 | Admin | Add batch requirements | Requirements created | All 30 pairs covered |
| 3 | Admin | Transition PLANNING → REGISTRATION | Period status = REGISTRATION | Batch req check passes |
| 4 | Instructor | Create pre-thesis topic | Topic created, status = ACTIVE | Slots = 0/maxStudents |
| 5 | Student | Apply to topic | Application created, status = PENDING_INSTRUCTOR_REVIEW | Notification to instructor |
| 6 | Instructor | Accept application | Status = INSTRUCTOR_ACCEPTED; topic.currentStudents++ | If slots full → topic FULL |
| 7 | Admin | Transition REGISTRATION → REVIEW → VERIFICATION | Period advances | No new student apps in REVIEW |
| 8 | Admin | Upload EDUSoft Excel | CourseEnrollment records created | Discrepancies detected |
| 9 | System | Auto-verify accepted applications | Status → VERIFIED or INVALID_CREDITS or PENDING_CREDIT_UPDATE | PreThesis auto-created for VERIFIED |
| 10 | Student | Submit deliverable | PreThesisSubmission created | File in storage / repo URL saved |
