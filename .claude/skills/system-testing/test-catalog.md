# Test Catalog — CSE Thesis Management System

Detailed test areas per domain. Read this when generating comprehensive test cases for a specific domain.

---

## 1. Periods (PER)

### Feature Tests
- Create period with valid data (all dates, academic year, semester)
- Create period with `force: true` when batch reqs missing → warnings returned
- Create period without `force` when batch reqs missing → 400 blocked
- Update period dates (PATCH) → merged date validation
- Transition to next status (each valid transition)
- Set period as current (activate)
- Archive period (requires all theses in terminal state)

### Validation Tests
- Date ordering violations (all 7 pairs: planningStart ≤ planningEnd ≤ regStart ≤ regEnd ≤ reviewDeadline ≤ verificationDate ≤ submissionDeadline)
- Registration window < 7 days → rejected
- Academic year non-consecutive (e.g., "2024-2026") → rejected
- Period code ↔ academic year mismatch → rejected
- Code regex violation (not matching `/^HK\d{5}$/`)
- Update that breaks date ordering on merged result

### Status Transition Tests
- Valid: PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED
- Invalid: skip (e.g., PLANNING → REVIEW), reverse (e.g., REVIEW → REGISTRATION)
- PLANNING → REGISTRATION blocked when batch reqs incomplete (not bypassable)
- EXECUTION → ARCHIVED blocked when theses not all in terminal state
- Auto-transition cron: triggers at correct dates, emits AUTO_TRANSITION_BLOCKED on failure

### Edge Cases
- Duplicate semester in same academic year → warning
- Auto-transition with `autoTransition = false` → skipped
- submissionDeadline is optional (null) → no deadline enforcement

---

## 2. Pre-Thesis Applications (PTA)

### Feature Tests
- Student applies to topic (happy path)
- Instructor accepts application (within transaction)
- Instructor denies application
- Student withdraws pending application
- Admin revokes accepted/verified application
- Bulk review (accept/deny multiple)

### Business Rule Tests
- Duplicate application guard: same student + same topic + same period → 409
- Max applications per student per period → 400 when exceeded
- Topic must not be FULL → 400
- Registration window enforcement (before start, after end)
- Accept: no existing INSTRUCTOR_ACCEPTED for same student in same period
- Accept transaction atomicity: status + slot increment + FULL check
- Revoke: slot decremented, FULL → ACTIVE restored
- Slots never go negative (revoke when currentStudents = 0 edge case)

### Status Flow Tests
- PENDING → INSTRUCTOR_ACCEPTED → VERIFIED (via EDUSoft)
- PENDING → INSTRUCTOR_ACCEPTED → INVALID_CREDITS
- PENDING → INSTRUCTOR_ACCEPTED → NOT_ENROLLED_EDUSOFT
- PENDING → INSTRUCTOR_ACCEPTED → PENDING_CREDIT_UPDATE → VERIFIED
- PENDING → INSTRUCTOR_ACCEPTED → PENDING_CREDIT_UPDATE → INVALID_CREDITS
- PENDING → INSTRUCTOR_DENIED (terminal for this app)
- Any accepted/verified → ADMIN_REVOKED

### Permission Tests
- Student: apply (own only), withdraw (own only), view own apps
- Instructor: review (own topics only), view applications for own topics
- Admin: view all, revoke, export CSV

---

## 3. Pre-Thesis Topics (PTT)

### Feature Tests
- Instructor creates topic (from scratch)
- Clone from template to period
- Update topic
- Deactivate topic

### Business Rule Tests
- Slot management: maxStudents, currentStudents tracking
- Topic status: ACTIVE → FULL when slots exhausted, FULL → ACTIVE when slot freed
- programTypes filtering (CQ, CN, IU)

---

## 4. Pre-Thesis Work (PT)

### Feature Tests
- Auto-creation when application reaches VERIFIED
- Student submits REPORT (file upload)
- Student submits REPOSITORY (GitHub link)
- Student deletes submission
- Instructor views student's pre-thesis

### Business Rule Tests
- Unique constraint: (periodId, studentId) — one pre-thesis per student per period
- Ownership: only the pre-thesis owner can submit/delete
- Submission deadline enforcement (if set)
- Period not ARCHIVED
- No completion flow (status always IN_PROGRESS)

---

## 5. Thesis (TH)

### Feature Tests
- Instructor creates thesis (solo)
- Instructor creates thesis (team — 2 students)
- Edit thesis info (PATCH)
- Submit deliverable (REPORT / REPOSITORY)
- Admin marks SUBMITTED
- Supervisor marks DROPPED

### Business Rule Tests
- Instructor-only creation (student cannot create)
- Sets `enrollmentStatus = PENDING_VERIFICATION` on the thesis
- Thesis ↔ pre-thesis completely independent
- Period status: create allowed in REGISTRATION, REVIEW only
- Submission deadline enforcement

### Status Flow Tests (Expanded)
- IN_PROGRESS → SUBMITTED (admin bulk)
- SUBMITTED → PHASE1_GRADING (auto when reviewer assigned)
- PHASE1_GRADING → ELIGIBLE_FOR_DEFENSE (auto, avg ≥ 50)
- PHASE1_GRADING → NOT_ELIGIBLE (auto, avg < 50)
- ELIGIBLE_FOR_DEFENSE → DEFENSE_SCHEDULED (auto when assigned to council)
- DEFENSE_SCHEDULED → COMPLETED (auto, final avg ≥ 50)
- DEFENSE_SCHEDULED → FAILED (auto, final avg < 50)
- IN_PROGRESS → DROPPED (supervisor only, terminal)
- Terminal states: COMPLETED, FAILED, DROPPED, NOT_ELIGIBLE — no transitions out

---

## 6. Thesis Enrollments (TE)

### Feature Tests
- Auto-creation on thesis creation (PENDING_VERIFICATION)
- Admin verifies single enrollment
- Admin batch verifies from EDUSoft
- Admin revokes enrollment
- Bulk revoke

### Status Flow Tests
- PENDING_VERIFICATION → VERIFIED (found + credits ≥ min)
- PENDING_VERIFICATION → INVALID_CREDITS (found + credits < min)
- PENDING_VERIFICATION → NOT_ENROLLED_EDUSOFT (not found)
- PENDING_VERIFICATION → PENDING_CREDIT_UPDATE (found + credits null)
- PENDING_CREDIT_UPDATE → VERIFIED (admin sets sufficient credits)
- PENDING_CREDIT_UPDATE → INVALID_CREDITS (admin sets insufficient credits)
- Any → ADMIN_REVOKED

---

## 7. Course Enrollments / EDUSoft Verification (CE)

### Feature Tests
- Upload Excel for PRE_THESIS course
- Upload Excel for THESIS course
- Manual credit update (PATCH)
- Re-upload Excel (smart upsert)
- Bulk delete enrollments
- Bulk update credits

### Business Rule Tests
- Smart upsert: re-upload does NOT delete existing records
- Upsert key: (periodId, courseType, studentId)
- Manually-set credits preserved on re-upload (only overwritten if new file has non-null value)
- PATCH credits auto-triggers re-verification (CreditCheckerService)
- Column header support: EN and VI column names
- Credits column optional (null credits → PENDING_CREDIT_UPDATE)

### Credit Verification Formula
- `minimumCredits = Math.ceil((totalRequired - thesisCourseCredits) × percentage)`
- Test with exact boundary: credits = minimumCredits → VERIFIED
- Test boundary-1: credits = minimumCredits - 1 → INVALID_CREDITS
- Different batch years + majors → different requirements

### Period Status Enforcement
- Upload allowed in REGISTRATION (preview only), REVIEW, VERIFICATION
- Credit update allowed in REGISTRATION, REVIEW, VERIFICATION

---

## 8. Batch Requirements (BR)

### Feature Tests
- Create requirement (batchYear + major)
- Update requirement
- Lookup by year/major
- Coverage check: 6 years × 5 majors = 30 pairs

### Edge Cases
- Duplicate (batchYear, major) → conflict
- Missing pairs block PLANNING → REGISTRATION transition

---

## 9. Digital Signatures (SIG)

### Feature Tests
- Student 1 uploads signature (PNG)
- Student 2 uploads signature (team project)
- Instructor uploads signature
- Delete and re-sign
- Download unsigned DOCX
- Download signed DOCX

### Business Rule Tests
- Signing order: Student 1 → Student 2 → Instructor
- allSigned calculation — solo: student1 + instructor
- allSigned calculation — team: student1 + student2 + instructor
- allSigned recomputed after every upload/delete
- Student can only sign/delete own slot (student1Id / student2Id match)
- Instructor can only sign for own theses
- Admin can view/download but NOT sign
- Thesis-only — pre-thesis has no signatures
- File constraints: PNG format, max 2MB

### Edge Cases
- Solo project: student2 signature slot does not affect allSigned
- Re-signing: delete → upload new (old signature removed from storage)
- allSigned flips to false when a signature is deleted after being true

---

## 10. Grading (GRD)

### Feature Tests
- Supervisor submits supervisor grade (0-100)
- Reviewer submits reviewer grade (0-100)
- Council member submits their own council grade
- View grades by thesis

### Authorization Tests (Relationship-Based)
- Supervisor grade: only thesis supervisor → 403 for anyone else
- Reviewer grade: only assigned reviewer → 403 for anyone else
- Council grade: only a member of the thesis's council → 403 for anyone else
- Supervisor, Reviewer, Council Member are NOT roles — they're relationships

### Auto-Calculation Tests
- Phase 1: both supervisor and reviewer grades submitted → auto-calculate avg
  - avg ≥ 50 → ELIGIBLE_FOR_DEFENSE
  - avg < 50 → NOT_ELIGIBLE
- Phase 2: all council grades submitted → auto-calculate final
  - 3-member council: avg(supervisor, reviewer, 3 council grades)
  - 5-member council: avg(supervisor, reviewer, 5 council grades)
  - final ≥ 50 → COMPLETED
  - final < 50 → FAILED

### Boundary Tests
- Supervisor=50, Reviewer=49 → avg=49.5 → NOT_ELIGIBLE (< 50)
- Supervisor=50, Reviewer=50 → avg=50.0 → ELIGIBLE_FOR_DEFENSE (≥ 50)
- All grades = 50 → final=50.0 → COMPLETED
- One grade = 0, rest = 100 → compute exact average, check threshold

### Student Visibility Tests
- IN_PROGRESS: no grade card
- SUBMITTED, PHASE1_GRADING: "grading in progress" — no scores
- ELIGIBLE_FOR_DEFENSE: sees supervisor and reviewer grades, phase 1 avg, eligibility
- NOT_ELIGIBLE: sees supervisor and reviewer grades, phase 1 avg, eligibility
- DEFENSE_SCHEDULED: phase 1 grades + "defense scheduled" with council name
- COMPLETED/FAILED: all grades + final grade + pass/fail

---

## 11. Defense Councils (DC)

### Feature Tests
- Admin creates council (3 members: CHAIR, MEMBER, SECRETARY)
- Admin creates council (4 members: CHAIR, MEMBER×2, SECRETARY)
- Assign thesis to council
- Council suggestion algorithm
- Member suggestions

### Business Rule Tests
- Council must have exactly 1 CHAIR and 1 SECRETARY
- Council has 3-5 members
- Each thesis in exactly 1 council (unique thesisId)
- Only ELIGIBLE_FOR_DEFENSE theses can be assigned
- A lecturer CAN sit on multiple councils
- Supervisor/Reviewer NOT guaranteed to be on council

### Suggestion Algorithm Tests
- Score: `domainCoverageCount - (currentCouncilCount × 0.5)`
- Instructor with more domain overlap ranked higher
- Instructor with more existing council memberships ranked lower

---

## 12. Thesis Reviewers (REV)

### Feature Tests
- Admin assigns reviewer to thesis
- Reviewer suggestion (domain-based)
- Reviewer workload view

### Business Rule Tests
- Reviewer ≠ thesis supervisor → 400 if same person
- One reviewer per thesis (unique thesisId)
- Reviewer must be INSTRUCTOR role
- Assignment auto-transitions thesis: SUBMITTED → PHASE1_GRADING

---

## 13. Notifications (NOT)

### Feature Tests
- List notifications (paginated)
- Unread count
- Mark single as read
- Mark all as read
- Socket.io real-time push

### Business Rule Tests
- Events emitted via EventEmitter2, NOT direct NotificationsService calls
- Correct recipients per event (see notification event table in business.md)
- All priorities → DB + socket (no email)
- MEDIUM/LOW → socket only

---

## 14. Discrepancies (DSC)

### Feature Tests
- Auto-detection after EDUSoft upload
- Resolve discrepancy
- Ignore discrepancy
- Bulk resolve/ignore

### Types
- STUDENT_IN_EDUSOFT_NOT_TMS: enrolled in EDUSoft, no TMS application
- STUDENT_IN_TMS_NOT_EDUSOFT: has TMS application, not in EDUSoft

### Action Tests
- REMOVE_APPLICATION: revokes linked application/enrollment
- GRANT_EXEMPTION: reverts to pre-verification status
- AWAITING_STUDENT: keeps pending, saves note

---

## 15. Authentication (AUTH)

### Feature Tests
- Local login (userId + password → JWT)
- Microsoft OAuth flow
- Token in localStorage, Axios interceptor
- Auto-logout on 401

### Permission Matrix (Cross-Cutting)

| Endpoint Category | STUDENT | INSTRUCTOR | ADMIN |
|-------------------|---------|------------|-------|
| Browse pre-thesis topics | Own period | Own topics | All |
| Submit application | Own only | — | — |
| Review applications | — | Own topics | View all |
| Create thesis | — | Yes | — |
| Upload EDUSoft | — | — | Yes |
| Manage periods | — | — | Yes |
| Grade as supervisor | — | Own theses | — |
| Grade as reviewer | — | Assigned theses | — |
| Grade as council member | — | Council theses | — |
| Sign registration form | Own slot | Own theses | View only |

---

## 16. Full Flow Test Scenarios

### FF-01: Complete Pre-Thesis Lifecycle
Admin creates period → Instructor creates topic → Student applies → Instructor accepts → Admin uploads EDUSoft → System verifies → PreThesis created → Student submits deliverable → Period archived

### FF-02: Complete Thesis Lifecycle (Solo)
Admin creates period → Instructor creates thesis (1 student) → Admin uploads EDUSoft → Enrollment verified → Student signs → Instructor signs → allSigned = true → Admin marks submitted → Reviewer assigned → supervisor + reviewer graded → Eligible → Council created → council graded → Final grade → COMPLETED

### FF-03: Complete Thesis Lifecycle (Team)
Same as FF-02 but with 2 students, student2 signature required, both enrollments verified

### FF-04: Thesis Failure Path
...→ Supervisor=30, Reviewer=40 → avg=35 < 50 → NOT_ELIGIBLE (terminal)

### FF-05: Thesis Defense Failure
...→ Eligible → Defense → council grades low → final avg < 50 → FAILED

### FF-06: Thesis Dropped
Instructor creates thesis → Supervisor marks DROPPED during progress check → terminal

### FF-07: Credit Verification with Manual Intervention
Upload EDUSoft with missing credits → PENDING_CREDIT_UPDATE → Admin sets credits → re-verify → VERIFIED or INVALID_CREDITS

### FF-08: EDUSoft Re-Upload (Smart Upsert)
First upload (no credits) → manual credit set → second upload (with credits for some) → verify manual credits preserved for students not in new file

### FF-09: Pre-Thesis Application Rejection & Re-Apply
Student applies → Instructor denies → Student applies to different topic → Instructor accepts

### FF-10: Period Auto-Transition
Create period with autoTransition=true → Dates expire → Cron advances statuses → Blocked at PLANNING→REGISTRATION if batch reqs missing → AUTO_TRANSITION_BLOCKED event → Admin fixes → Next cron run succeeds
