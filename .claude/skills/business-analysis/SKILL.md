---
name: business-analysis
description: Use when analyzing, auditing, or validating system behavior against business rules. Covers rule compliance checks, status flow validation, permission audits, edge case discovery, and gap analysis between spec and implementation.
user-invocable: true
allowed-tools: Read, Grep, Glob, Bash(cd server && npx tsc --noEmit), Bash(cd client && npx tsc --noEmit)
argument-hint: [analysis target: e.g. "pre-thesis application flow", "period transitions", "role permissions", "credit verification"]
---

# Business Analysis — Thesis Management System

Reference doc: `.claude/skills/business-analysis/references/business.md` (compact rules cheat-sheet)
Primary source of truth: `DOCUMENT.md` + `server/CLAUDE.md` + `client/CLAUDE.md`

---

## When to Use This Skill

- "Does this behavior match the spec?" — validate implementation vs. business rules
- "What rules govern X?" — look up invariants for a feature before coding
- "What edge cases am I missing?" — discover gaps in validation logic
- "Is this permission correct?" — audit role-based access
- "Why is the status wrong?" — trace status flow against spec
- Before implementing a feature — confirm rules before writing code
- Code review — check that a PR does not violate business invariants

---

## Analysis Framework

### Step 1: Identify the Domain

Determine which area you are analyzing:

| Domain | Key Files |
|--------|-----------|
| Period lifecycle | `server/src/modules/periods/` · `common/utils/period-status.util.ts` |
| Pre-thesis workflow | `server/src/modules/pre-thesis-applications/` · `pre-thesis-topics/` |
| Thesis workflow | `server/src/modules/thesis/` |
| Credit verification | `server/src/modules/course-enrollments/` |
| Signatures | `server/src/modules/thesis-registration-forms/` |
| Batch requirements | `server/src/modules/batch-requirements/` |
| Notifications | `server/src/modules/notifications/` |
| Grading & defense | `server/src/modules/thesis-grades/` · `defense-councils/` · `thesis-reviewers/` · `domains/` |
| Instructor management | `server/src/modules/domains/` · User model `academicTitle` + `domains` |
| Frontend behavior | `client/src/pages/` · `client/src/hooks/` · `client/src/services/api.ts` |

### Step 2: Load the Rules
age
1. Read the relevant section of `references/business.md` for quick reference
2. For grading/defense/reviewer/council rules, read `references/grading-defense.md` (dedicated spec)
3. If the rule is complex or unclear, go to `DOCUMENT.md` for the canonical spec
4. Check `server/CLAUDE.md` → "Business Logic" section for implementation notes

### Step 3: Inspect the Implementation

```bash
# Find the service handling the operation
grep -r "methodName\|endpointKeyword" server/src/modules/ --include="*.ts" -l

# Check period status enforcement
grep -r "assertPeriodStatus\|periodStatus" server/src/modules/ --include="*.ts"

# Check role guards on a controller
grep -r "Roles\|RolesGuard" server/src/modules/TARGET_MODULE/ --include="*.ts"
```

### Step 4: Validate Against Rules

Mark every checklist item **PASS** or **FAIL** from the actual code, with a `file:line` reference. An item you have not verified is not a PASS.

The lists below summarise the rules. Where they disagree with the code, report the disagreement rather than assuming either is right.

Work through each checklist section below that applies.

---

## Validation Checklists

### Period Status Enforcement

For any mutating operation, verify:

- [ ] `assertPeriodStatus()` is called with the correct allowed statuses
- [ ] `ARCHIVED` is always in the blocked list
- [ ] Status check happens **before** any data mutation
- [ ] Error thrown is `BadRequestException` with a clear message

Expected allowed statuses per operation (from spec):

| Operation | Allowed |
|-----------|---------|
| Student applies for topic | `REGISTRATION` |
| Instructor reviews application | `REGISTRATION`, `REVIEW` |
| Pre-thesis deliverable submission | all except `ARCHIVED` |
| Instructor creates thesis | `REGISTRATION`, `REVIEW` |
| Thesis deliverable submission | all except `ARCHIVED` |
| Mark thesis completed | all except `ARCHIVED` |
| EDUSoft Excel upload | `REGISTRATION` (preview only), `REVIEW`, `VERIFICATION` |
| Manual credit update + re-verify | `REGISTRATION`, `REVIEW`, `VERIFICATION` |
| Verify enrollment (single) | `REVIEW`, `VERIFICATION` |
| Batch verify enrollments | `REVIEW`, `VERIFICATION` |
| Revoke enrollment | all except `ARCHIVED` |

### Pre-Thesis Application Rules

- [ ] Duplicate application guard: student cannot apply to the same topic twice
- [ ] `maxApplicationsPerStudent` limit enforced per period
- [ ] Topic slot check: topic must not be `FULL` before applying
- [ ] Registration window: `registrationStartDate ≤ now ≤ registrationEndDate`
- [ ] Accept transaction: atomic — update status + increment `currentStudents` + set `FULL` if needed
- [ ] Accept guard: no existing `INSTRUCTOR_ACCEPTED` application for same student in same period
- [ ] Revoke decrements `currentStudents`, restores `FULL` → `ACTIVE`
- [ ] Slots never go negative

### Thesis Enrollment Rules

- [ ] Only instructor can create thesis (`POST /thesis`)
- [ ] New thesis gets `enrollmentStatus = PENDING_VERIFICATION` (no separate enrollment model)
- [ ] No slot system — instructor assigns students directly
- [ ] Pre-thesis and thesis are **completely independent** — completing pre-thesis does NOT auto-create thesis

### Credit Verification Rules

- [ ] Formula: `minimumCredits = Math.ceil((totalRequiredCredits - thesisCourseCredits) × minimumPercentage)`
- [ ] Student in EDUSoft, credits present, credits ≥ minimum → `VERIFIED`
- [ ] Student in EDUSoft, credits present, credits < minimum → `INVALID_CREDITS`
- [ ] Student in EDUSoft, credits = null → `PENDING_CREDIT_UPDATE`
- [ ] Student NOT in EDUSoft → `NOT_ENROLLED_EDUSOFT`
- [ ] Re-upload does NOT delete existing records (smart upsert)
- [ ] Manually-set credits are preserved on re-upload (only overwritten if new file has non-null value)
- [ ] `PATCH /course-enrollments/:id/credits` triggers automatic re-verification

### Digital Signature Rules (Thesis only)

- [ ] Signatures are thesis-only — pre-thesis has no signature workflow
- [ ] Signing order: Student → Instructor
- [ ] `allSigned`: student + instructor signatures both present
- [ ] Student can only sign/delete their own signature slot
- [ ] Instructor can only sign for theses they supervise
- [ ] Admin can view/download but cannot sign
- [ ] Re-signing: delete existing → upload new

### Role & Permission Rules

- [ ] Restricted endpoints declare `@Roles(...)` (guards are global); `@Public()` only where intended
- [ ] Student accesses only own data (check `studentId === req.user.id`)
- [ ] Instructor accesses only own topics/theses (check `instructorId === req.user.id`)
- [ ] Admin can view all, but cannot perform student/instructor-specific actions (e.g., sign)

### Notification Rules

- [ ] Business services NEVER call `NotificationsService` directly
- [ ] Events emitted via `EventEmitter2` AFTER business logic succeeds
- [ ] Each business event maps to correct recipient(s) — see `business.md` notification table
- [ ] Every notification is persisted and pushed over the socket (no email is sent)

### Grading & Defense Rules (see `grading-defense.md` for full spec)

- [ ] Reviewer must NOT be the same person as thesis supervisor
- [ ] Each thesis has exactly 1 reviewer (unique constraint on thesisId)
- [ ] Supervisor grade: only the thesis supervisor can submit
- [ ] Reviewer grade: only the assigned reviewer can submit
- [ ] Council grade: only a member of the thesis's council can submit, and only their own
- [ ] Phase 1 auto-calc: triggers when both supervisor and reviewer grades are present → `ELIGIBLE_FOR_DEFENSE` or `NOT_ELIGIBLE`
- [ ] Final grade auto-calc: triggers when all council grades are present → `COMPLETED` or `FAILED`
- [ ] Threshold: phase1 avg < 50 → NOT_ELIGIBLE; final avg < 50 → FAILED
- [ ] Council has exactly 1 CHAIR and 1 SECRETARY; remaining are MEMBER
- [ ] Council has 3-5 members, each appearing once
- [ ] A thesis can only be assigned to 1 council (unique constraint on thesisId)
- [ ] Only ELIGIBLE_FOR_DEFENSE theses can be assigned to a council

### Archive Rules

- [ ] `ARCHIVED` is terminal — no transitions, updates, or new actions allowed
- [ ] Archive requires ALL theses in the period to be in terminal state (`COMPLETED`, `FAILED`, `DROPPED`, or `NOT_ELIGIBLE`)
- [ ] EXECUTION never auto-transitions to ARCHIVED

---

## Gap Analysis Template

When reporting a finding, use this format:

```
FINDING: [Short title]
RULE: [Quote from DOCUMENT.md or business.md]
ACTUAL: [What the code currently does]
FILE: [path/to/file.ts:line_number]
IMPACT: [Who is affected, what can go wrong]
FIX: [Recommended change]
```

---

## Common Bug Patterns

| Pattern | What to look for |
|---------|-----------------|
| Missing period status check | Service method mutates data without calling `assertPeriodStatus()` |
| Race condition in slot management | `currentStudents` updated outside a `prisma.$transaction()` |
| Over-permissive role guard | Endpoint allows `STUDENT` where only `ADMIN` should act |
| Orphan status | Application stuck in `INSTRUCTOR_ACCEPTED` after EDUSoft upload that missed the student |
| Notification called directly | `this.notificationsService.createAndSend()` inside a business service (should be EventEmitter) |
| Wrong workflow linkage | Code that tries to auto-link pre-thesis → thesis (forbidden by spec) |
| Credits preserved incorrectly | Re-upload overwrites manually-set credits with null |
| `allSigned` incorrect | Not checking both student + instructor signatures |

---

## Quick Lookups

**What statuses can a pre-thesis application have?**
`PENDING_INSTRUCTOR_REVIEW` → `INSTRUCTOR_ACCEPTED` or `INSTRUCTOR_DENIED`
→ (after EDUSoft) `VERIFIED`, `INVALID_CREDITS`, `NOT_ENROLLED_EDUSOFT`, `PENDING_CREDIT_UPDATE`
→ (admin action) `ADMIN_REVOKED`

**What statuses can a thesis enrollment have?**
`PENDING_VERIFICATION` → (after EDUSoft) `VERIFIED`, `INVALID_CREDITS`, `NOT_ENROLLED_EDUSOFT`, `PENDING_CREDIT_UPDATE`
→ (admin action) `ADMIN_REVOKED`

**What statuses can a thesis have?**
`IN_PROGRESS` → `SUBMITTED` → `PHASE1_GRADING` → `ELIGIBLE_FOR_DEFENSE` or `NOT_ELIGIBLE`
`ELIGIBLE_FOR_DEFENSE` → `DEFENSE_SCHEDULED` → `COMPLETED` or `FAILED`
Special: `IN_PROGRESS` | `SUBMITTED` | `PHASE1_GRADING` → `DROPPED` (supervisor marks, terminal)

**What statuses can a period have?**
`PLANNING` → `REGISTRATION` → `REVIEW` → `VERIFICATION` → `EXECUTION` → `ARCHIVED`

**What triggers period auto-transition?**
Daily cron at 00:05 AM (Asia/Ho_Chi_Minh). Checks `autoTransition = true` periods.
Trigger dates: `planningEndDate`, `registrationEndDate`, `reviewDeadline`, `verificationDate`.
EXECUTION → ARCHIVED is never automatic.
