# Test Plan — Thesis & Council/Grading Feature

**Scope:** Thesis lifecycle (SUBMITTED → COMPLETED/FAILED), Reviewer Assignment, Phase 1 Grading (SUPERVISOR/REVIEWER), Defense Councils, Phase 2 Grading (COUNCIL), Final grade calculation.

**Reference:** `.claude/skills/business-analysis/grading-defense.md`

**Coverage summary:** 16 status transitions · 10 reviewer cases · 13 phase 1 grading cases · 15 defense council cases · 10 phase 2 COUNCIL cases · 9 permission matrices · 12 invariant checks · 2 full flows · 11 integration/negative cases = **~98 test cases**.

**Priority breakdown:** CRITICAL ~35 · HIGH ~45 · MEDIUM ~18.

---

## 1. Status Transition Tests — ThesisStatus

| ID | Category | Test Case | Preconditions | Steps | Expected Result | Priority |
|----|----------|-----------|---------------|-------|-----------------|----------|
| ST-TH-001 | Valid | IN_PROGRESS → SUBMITTED | Thesis in IN_PROGRESS; admin logged in | Admin marks SUBMITTED | Status = SUBMITTED | HIGH |
| ST-TH-002 | Valid | IN_PROGRESS → DROPPED | Thesis in IN_PROGRESS; supervisor logged in | Supervisor marks DROPPED | Status = DROPPED; terminal | HIGH |
| ST-TH-003 | Valid | SUBMITTED → PHASE1_GRADING (auto) | Thesis in SUBMITTED | Admin assigns reviewer | Status auto → PHASE1_GRADING | CRITICAL |
| ST-TH-004 | Valid | PHASE1_GRADING → ELIGIBLE_FOR_DEFENSE (auto) | SUPERVISOR=60, REVIEWER=70 submitted | Both grades submitted | phase1Avg=65; status=ELIGIBLE_FOR_DEFENSE | CRITICAL |
| ST-TH-005 | Valid | PHASE1_GRADING → NOT_ELIGIBLE (auto) | SUPERVISOR=40, REVIEWER=45 submitted | Both grades submitted | phase1Avg=42.5; status=NOT_ELIGIBLE | CRITICAL |
| ST-TH-006 | Valid | ELIGIBLE_FOR_DEFENSE → DEFENSE_SCHEDULED | Thesis ELIGIBLE | Admin assigns to council | Status = DEFENSE_SCHEDULED | HIGH |
| ST-TH-007 | Valid | DEFENSE_SCHEDULED → COMPLETED (auto) | All COUNCIL grades submitted; finalAvg ≥ 50 | Last COUNCIL grade submitted | Status=COMPLETED; finalGrade set | CRITICAL |
| ST-TH-008 | Valid | DEFENSE_SCHEDULED → FAILED (auto) | All COUNCIL grades submitted; finalAvg < 50 | Last COUNCIL grade submitted | Status=FAILED | CRITICAL |
| ST-TH-009 | Invalid | SUBMITTED → DROPPED | Thesis SUBMITTED | Supervisor marks DROPPED | 400 — DROPPED only from IN_PROGRESS | HIGH |
| ST-TH-010 | Invalid | IN_PROGRESS → PHASE1_GRADING (skip) | Thesis IN_PROGRESS, no reviewer | Attempt direct transition | 400 — must go through SUBMITTED | HIGH |
| ST-TH-011 | Invalid | COMPLETED → any | Thesis COMPLETED | Any mutation attempt | 400 — terminal state | CRITICAL |
| ST-TH-012 | Invalid | FAILED → any | Thesis FAILED | Any mutation | 400 — terminal | CRITICAL |
| ST-TH-013 | Invalid | DROPPED → any | Thesis DROPPED | Any mutation | 400 — terminal | HIGH |
| ST-TH-014 | Invalid | NOT_ELIGIBLE → DEFENSE_SCHEDULED | Thesis NOT_ELIGIBLE | Admin assigns to council | 400 — only ELIGIBLE_FOR_DEFENSE allowed | CRITICAL |
| ST-TH-015 | Edge | Phase 1 at threshold exactly 50 | SUPERVISOR=50, REVIEWER=50 | Submit both | phase1Avg=50; status=ELIGIBLE_FOR_DEFENSE (≥50) | CRITICAL |
| ST-TH-016 | Edge | Phase 1 just below threshold | SUPERVISOR=49, REVIEWER=50 | Submit both | phase1Avg=49.5; status=NOT_ELIGIBLE | CRITICAL |

---

## 2. Feature Tests — Reviewer Assignment

| ID | Category | Test Case | Preconditions | Steps | Expected Result | Priority |
|----|----------|-----------|---------------|-------|-----------------|----------|
| FT-REV-001 | Happy Path | Admin assigns reviewer to thesis | Thesis SUBMITTED; instructor exists, not supervisor | POST /thesis-reviewers { thesisId, reviewerId } | 201; reviewer linked; thesis → PHASE1_GRADING; notifications sent to reviewer+student | CRITICAL |
| FT-REV-002 | Business Rule | Cannot assign supervisor as reviewer | reviewerId == thesis.instructorId | POST /thesis-reviewers | 400 — reviewer cannot be supervisor | CRITICAL |
| FT-REV-003 | Business Rule | Cannot assign second reviewer to thesis | Thesis already has reviewer | POST /thesis-reviewers | 409 — unique constraint on thesisId | HIGH |
| FT-REV-004 | Business Rule | Cannot assign non-INSTRUCTOR user | reviewerId has STUDENT role | POST /thesis-reviewers | 400 — reviewer must be INSTRUCTOR | HIGH |
| FT-REV-005 | Permission | Student attempts to assign reviewer | STUDENT role | POST /thesis-reviewers | 403 Forbidden | HIGH |
| FT-REV-006 | Permission | Instructor attempts to assign reviewer | INSTRUCTOR role | POST /thesis-reviewers | 403 — admin only | HIGH |
| FT-REV-007 | Happy Path | Reviewer suggestions domain-ranked | Thesis with domain D1; instructors with varying domain overlap | GET /thesis-reviewers/suggest?thesisId= | List sorted by domain match desc, workload asc; supervisor excluded | MEDIUM |
| FT-REV-008 | Edge | Reassign reviewer (replace) | Thesis has reviewer R1 | PATCH with new reviewerId R2 | R1 replaced with R2; notification to R2 | MEDIUM |
| FT-REV-009 | Validation | Assign reviewer to terminal-state thesis | Thesis COMPLETED | POST /thesis-reviewers | 400 — thesis in terminal state | HIGH |
| FT-REV-010 | Edge | Reviewer sees list of assigned theses | Reviewer R assigned to 3 theses | GET /thesis-reviewers/my-theses | 3 theses returned | MEDIUM |

---

## 3. Feature Tests — Phase 1 Grading (SUPERVISOR & REVIEWER)

| ID | Category | Test Case | Preconditions | Steps | Expected Result | Priority |
|----|----------|-----------|---------------|-------|-----------------|----------|
| FT-GRD-001 | Happy Path | Supervisor submits SUPERVISOR grade | Thesis PHASE1_GRADING; supervisor logged in | POST /thesis-grades { thesisId, type:SUPERVISOR, score:75 } | 201; SUPERVISOR stored; phase1 not yet calc (REVIEWER missing) | CRITICAL |
| FT-GRD-002 | Happy Path | Reviewer submits REVIEWER grade | Thesis PHASE1_GRADING; SUPERVISOR=70 exists | POST /thesis-grades { type:REVIEWER, score:80 } | 201; REVIEWER stored; phase1Avg=75; status=ELIGIBLE_FOR_DEFENSE; notification HIGH priority | CRITICAL |
| FT-GRD-003 | Permission | Non-supervisor tries SUPERVISOR grade | Instructor X, not supervisor of thesis | POST /thesis-grades type=SUPERVISOR | 403 — relationship auth fail | CRITICAL |
| FT-GRD-004 | Permission | Non-reviewer tries REVIEWER grade | Instructor X, not reviewer of thesis | POST /thesis-grades type=REVIEWER | 403 — not assigned reviewer | CRITICAL |
| FT-GRD-005 | Permission | Supervisor tries REVIEWER | Supervisor of thesis | POST /thesis-grades type=REVIEWER | 403 — SUPERVISOR grader cannot submit REVIEWER | HIGH |
| FT-GRD-006 | Validation | Score > 100 | SUPERVISOR=150 | POST /thesis-grades | 400 — score must be 0-100 | HIGH |
| FT-GRD-007 | Validation | Score < 0 | SUPERVISOR=-5 | POST | 400 — score must be ≥0 | HIGH |
| FT-GRD-008 | Edge | Score boundary 0 | SUPERVISOR=0 | POST | 201 — accepted | MEDIUM |
| FT-GRD-009 | Edge | Score boundary 100 | SUPERVISOR=100 | POST | 201 — accepted | MEDIUM |
| FT-GRD-010 | Business Rule | Grade thesis not in PHASE1_GRADING | Thesis IN_PROGRESS | POST SUPERVISOR | 400 — wrong status | HIGH |
| FT-GRD-011 | Edge | Edit SUPERVISOR grade before REVIEWER submitted | SUPERVISOR=70 exists, no REVIEWER | PATCH SUPERVISOR=75 | Updated; no auto-calc yet | MEDIUM |
| FT-GRD-012 | Edge | Edit SUPERVISOR after phase1 calc (period not ARCHIVED) | ELIGIBLE_FOR_DEFENSE | PATCH SUPERVISOR | Recalc triggered; may change status | HIGH |
| FT-GRD-013 | Business Rule | Edit grade after period ARCHIVED | Period ARCHIVED | PATCH SUPERVISOR | 400 — grades locked | CRITICAL |

---

## 4. Feature Tests — Defense Council Management

| ID | Category | Test Case | Preconditions | Steps | Expected Result | Priority |
|----|----------|-----------|---------------|-------|-----------------|----------|
| FT-DC-001 | Happy Path | Admin creates 3-member council | 3 instructors available | POST /defense-councils { members:[CHAIR,MEMBER,SECRETARY] positions [1,2,3] } | 201; council created with 3 members | CRITICAL |
| FT-DC-002 | Happy Path | Admin creates 4-member council | 4 instructors | POST with 4 members positions [1..4] | 201 | HIGH |
| FT-DC-003 | Validation | Create council with 2 members | Only 2 members | POST | 400 — size 3-4 required | HIGH |
| FT-DC-004 | Validation | Create council with 5 members | 5 members | POST | 400 — max 4 | HIGH |
| FT-DC-005 | Business Rule | Council missing CHAIR | Members: MEMBER+MEMBER+SECRETARY | POST | 400 — exactly 1 CHAIR required | CRITICAL |
| FT-DC-006 | Business Rule | Council with 2 CHAIRs | Two CHAIRs | POST | 400 — exactly 1 CHAIR | CRITICAL |
| FT-DC-007 | Business Rule | Council missing SECRETARY | No SECRETARY | POST | 400 — exactly 1 SECRETARY | CRITICAL |
| FT-DC-008 | Business Rule | Duplicate position | positions [1,1,2] | POST | 400 — position unique per council | CRITICAL |
| FT-DC-009 | Business Rule | Same user twice in council | userId X has two slots | POST | 400 — user unique per council | HIGH |
| FT-DC-010 | Happy Path | Assign ELIGIBLE thesis to council | Thesis ELIGIBLE_FOR_DEFENSE; council exists | POST /defense-councils/:id/theses | 201; thesis → DEFENSE_SCHEDULED; notifications to student+supervisor+members | CRITICAL |
| FT-DC-011 | Business Rule | Assign NOT_ELIGIBLE thesis | Thesis NOT_ELIGIBLE | POST | 400 — only ELIGIBLE_FOR_DEFENSE | CRITICAL |
| FT-DC-012 | Business Rule | Assign thesis to 2 councils | Thesis already in council C1 | POST to C2 | 409 — unique thesisId | CRITICAL |
| FT-DC-013 | Edge | Same lecturer on multiple councils | Instructor X on C1 | Add X to C2 | 201 — allowed | MEDIUM |
| FT-DC-014 | Permission | Non-admin creates council | INSTRUCTOR | POST /defense-councils | 403 | HIGH |
| FT-DC-015 | Edge | Supervisor sits on own thesis council | Supervisor of T1 added to council grading T1 | POST | 201 — allowed per spec | MEDIUM |

---

## 5. Feature Tests — Phase 2 COUNCIL Grading

| ID | Category | Test Case | Preconditions | Steps | Expected Result | Priority |
|----|----------|-----------|---------------|-------|-----------------|----------|
| FT-GRD-020 | Happy Path | CHAIR at position 1 grades COUNCIL #1 | Thesis DEFENSE_SCHEDULED; council member at pos 1 | POST /thesis-grades { type:COUNCIL, score:80 } | 201; stored in COUNCIL #1 column | CRITICAL |
| FT-GRD-021 | Permission | Position-2 member grades COUNCIL #1 | Instructor at position 2 | POST for COUNCIL #1 | 403 — can only grade own column | CRITICAL |
| FT-GRD-022 | Permission | Non-council member grades COUNCIL | Instructor not on any council | POST COUNCIL | 403 | CRITICAL |
| FT-GRD-023 | Business Rule | Grade thesis not assigned to council | Instructor's council ≠ thesis's council | POST COUNCIL | 403 — relationship fail | CRITICAL |
| FT-GRD-024 | Happy Path | Final grade calc — 3-member (5 cols) | SUPERVISOR=70,REVIEWER=80,COUNCIL #1=75,COUNCIL #2=85,COUNCIL #3=90 | Submit last COUNCIL | finalAvg=80; status=COMPLETED; finalGrade=80 | CRITICAL |
| FT-GRD-025 | Happy Path | Final grade calc — 4-member (6 cols) | All 6 submitted total=480 | Submit last COUNCIL | finalAvg=80 | CRITICAL |
| FT-GRD-026 | Edge | Final grade exactly 50 | avg=50 | Submit last COUNCIL | status=COMPLETED | CRITICAL |
| FT-GRD-027 | Edge | Final grade 49.9 | avg just below 50 | Submit last | status=FAILED | CRITICAL |
| FT-GRD-028 | Business Rule | Missing one COUNCIL column blocks calc | 4-member council; only 3 COUNCIL grades | Submit 3 of 4 COUNCIL grades | No calc; status still DEFENSE_SCHEDULED | HIGH |
| FT-GRD-029 | Business Rule | Grade before DEFENSE_SCHEDULED | Thesis ELIGIBLE_FOR_DEFENSE | POST COUNCIL | 400 — wrong status | HIGH |

---

## 6. Permission Tests — Relationship-Based Auth

| ID | Category | Test Case | Role | Expected | Priority |
|----|----------|-----------|------|----------|----------|
| PT-GRD-001 | Supervisor grading | Supervisor of thesis T1 | grades T1 SUPERVISOR → 200; T2 SUPERVISOR → 403 | | CRITICAL |
| PT-GRD-002 | Reviewer grading | Reviewer of T1 | grades T1 REVIEWER → 200; T2 REVIEWER → 403 | | CRITICAL |
| PT-GRD-003 | Council grading | Council member pos=2 on council C1 containing T1 | COUNCIL #2 for T1 → 200; COUNCIL #1 for T1 → 403; COUNCIL #2 for T2 (not in C1) → 403 | | CRITICAL |
| PT-DC-001 | Council CRUD | ADMIN | full access | | HIGH |
| PT-DC-002 | Council CRUD | INSTRUCTOR | 403 on create/update/delete; 200 on read own | | HIGH |
| PT-DC-003 | View grades | Student | view own thesis grades → 200; other student → 403 | | HIGH |
| PT-REV-001 | View all theses | Admin | 200 | | HIGH |
| PT-TH-001 | Mark SUBMITTED | ADMIN only; INSTRUCTOR/STUDENT → 403 | | | HIGH |
| PT-TH-002 | Mark DROPPED | Supervisor of thesis → 200; other instructor → 403; Admin → 200 | | | HIGH |

---

## 7. Business Rule / Invariant Tests

| ID | Rule | Test | Expected | Priority |
|----|------|------|----------|----------|
| BR-GRD-001 | Invariant #16: reviewer ≠ supervisor | DB-level: create ThesisReviewer with reviewerId=instructorId | Constraint violation / guard 400 | CRITICAL |
| BR-GRD-002 | Invariant #17: 1 thesis = 1 council | Try DB insert of 2nd DefenseCouncilThesis | Unique constraint failure | CRITICAL |
| BR-GRD-003 | Invariant #18: each member grades exactly 1 COUNCIL column | Verify position unique per council | DB constraint | CRITICAL |
| BR-GRD-004 | Invariant #19: phase 1 auto-calc | SUPERVISOR submitted alone — no calc; REVIEWER added — calc fires | Verified | CRITICAL |
| BR-GRD-005 | Invariant #20: final auto-calc only when ALL COUNCIL grades submitted | 4-member council; submit 3 COUNCIL grades | No calc triggered | CRITICAL |
| BR-GRD-006 | Threshold 50 for phase 1 | avg=50 → ELIGIBLE; avg=49.99 → NOT_ELIGIBLE | | CRITICAL |
| BR-GRD-007 | Threshold 50 for final | avg=50 → COMPLETED; avg=49.99 → FAILED | | CRITICAL |
| BR-GRD-008 | Grades locked when ARCHIVED | PATCH any grade in ARCHIVED period | 400 | CRITICAL |
| BR-DC-001 | Council size 3 or 4 | Create size 3 → ok; size 4 → ok; size 2/5 → reject | | HIGH |
| BR-DC-002 | Position maps 1→COUNCIL #1, 2→COUNCIL #2, 3→COUNCIL #3, 4→COUNCIL #4 | Verify member pos=3 writes to COUNCIL #3 column | | CRITICAL |
| BR-TH-001 | Archive requires all terminal | Period has 1 IN_PROGRESS thesis; try archive | 400 — cannot archive | HIGH |
| BR-TH-002 | DROPPED is terminal | Try to grade DROPPED thesis | 400 | HIGH |

---

## 8. Full Flow Test — End-to-End Grading Happy Path

| Step | Actor | Action | Expected State Change |
|------|-------|--------|----------------------|
| 1 | Admin | Mark thesis T1 as SUBMITTED | T1.status = SUBMITTED |
| 2 | Admin | View reviewer suggestions for T1 | List sorted by domain overlap, supervisor excluded |
| 3 | Admin | Assign reviewer R to T1 | ThesisReviewer created; T1 → PHASE1_GRADING; notify R + student |
| 4 | Supervisor S | Submit SUPERVISOR=72 | Grade stored; no auto-calc (REVIEWER missing); notify admin LOW |
| 5 | Reviewer R | Submit REVIEWER=68 | Grade stored; phase1Avg=70; T1 → ELIGIBLE_FOR_DEFENSE; notify student+supervisor HIGH |
| 6 | Admin | Create council C1 with CHAIR(pos1), MEMBER(pos2), SECRETARY(pos3) | Council persisted |
| 7 | Admin | Assign T1 to C1 | DefenseCouncilThesis created; T1 → DEFENSE_SCHEDULED; notify student+supervisor+members |
| 8 | CHAIR | Submit COUNCIL #1=75 | Stored; no calc (COUNCIL #2, COUNCIL #3 missing) |
| 9 | MEMBER | Submit COUNCIL #2=80 | Stored; still no calc |
| 10 | SECRETARY | Submit COUNCIL #3=85 | All grades present; finalAvg=(72+68+75+80+85)/5=76; T1 → COMPLETED; finalGrade=76; notify student+supervisor HIGH |
| 11 | Student | View own grades | Sees SUPERVISOR, REVIEWER, COUNCIL #1-3, finalGrade, COMPLETED status |
| 12 | Admin | Export grade sheet CSV | All 6 columns per thesis + finalAvg |

---

## 9. Full Flow Test — Drop & Not-Eligible Branches

| Step | Actor | Action | Expected |
|------|-------|--------|----------|
| 1 | Supervisor | Mark IN_PROGRESS thesis as DROPPED | status=DROPPED terminal; notify student HIGH |
| 2 | Admin | Try to grade DROPPED | 400 rejected |
| — | **Branch: fail phase 1** | | |
| 3 | Supervisor | SUPERVISOR=30 | stored |
| 4 | Reviewer | REVIEWER=35 | avg=32.5; status=NOT_ELIGIBLE; no defense |
| 5 | Admin | Attempt to assign NOT_ELIGIBLE to council | 400 |
| — | **Branch: fail defense** | | |
| 6 | Council grades all COUNCIL grades low; finalAvg<50 | | status=FAILED |

---

## 10. Integration / Negative / Edge Cases

| ID | Test Case | Expected | Priority |
|----|-----------|----------|----------|
| IT-GRD-001 | Concurrent SUPERVISOR + REVIEWER submission (race) | Both persist; calc idempotent; final state correct | HIGH |
| IT-GRD-002 | Concurrent final COUNCIL submissions (4-member) | Last write triggers calc exactly once | HIGH |
| IT-GRD-003 | Remove reviewer after REVIEWER submitted | Reject or cascade — per spec decision | HIGH |
| IT-DC-001 | Delete council with assigned theses | 400 — must unassign first | HIGH |
| IT-DC-002 | Remove council member after they graded | 400 — or orphan grade handled | HIGH |
| IT-NOT-001 | Verify notifications emitted, not called directly | Event emitter fires after business logic | HIGH |
| IT-NOT-002 | Final grade notification has HIGH priority → email + socket | Delivered to both channels | MEDIUM |
| NT-GRD-001 | Negative score rejected | 400 | HIGH |
| NT-GRD-002 | Non-numeric score | 400 | HIGH |
| NT-GRD-003 | Grade non-existent thesisId | 404 | MEDIUM |
| NT-DC-001 | Create council with non-existent userId | 400 | MEDIUM |
