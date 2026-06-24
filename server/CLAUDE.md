# Server CLAUDE.md — Thesis Management System Backend

> **CRITICAL: ALWAYS UPDATE THIS FILE WHEN MAKING CHANGES**

## Quick Reference

| Item | Details |
|------|---------|
| **Framework** | NestJS v10.3.0+ with TypeScript |
| **Database** | PostgreSQL with Prisma ORM (`prisma/schema.prisma` is source of truth) |
| **Storage** | Garage (S3-compatible) for files/signatures |
| **Auth** | JWT with role-based access (STUDENT / INSTRUCTOR / ADMIN) |
| **Queue** | Bull Queue for batch operations |
| **API Docs** | See `API_DOC.md` for full endpoint reference |

---

## System Overview

Two **completely independent** workflows — no automatic connection:

| | Pre-Thesis (Student-Initiated) | Thesis (Instructor-Initiated) |
|-|-------------------------------|-------------------------------|
| Flow | Browse topics → Apply → Review → Verify → PreThesis auto-created | Instructor creates → Verify enrollment → Submit → Grade → Defense |
| Verification | `PreThesisApplication.status` | `Thesis.enrollmentStatus` (inline, no separate model) |
| Signatures | N/A | Student + Instructor (PNG → MinIO) |

---

## Architecture

### Module Map

```
server/src/modules/
├── auth/                          # JWT + RolesGuard
├── periods/                       # Lifecycle (PLANNING→...→ARCHIVED) + daily cron auto-transition
├── pre-thesis-topics/             # Topic CRUD
├── pre-thesis-topic-templates/    # Reusable templates
├── pre-thesis-applications/       # Applications, reviews, bulk-review
├── pre-thesis/                    # Work tracking & submissions
├── thesis/                        # Creation, execution, admin enrollment verification
├── thesis-registration-forms/     # Digital signatures & DOCX forms
├── course-enrollments/            # EDUSoft verification (both workflows) + WebSocket gateway
├── batch-requirements/            # Credit requirements per batch/major
├── domains/                       # Research domain catalog (admin-managed, instructor request)
├── domain-groups/                 # Domain grouping for tiered matching (admin CRUD)
├── instructors/                   # Instructor profile, pre-registration, saved signature
├── thesis-reviewers/              # Reviewer assignment (single + bulk), suggestions, batch plan (optimal via min-cost max-flow)
├── thesis-grades/                 # Criteria-based grading (SUPERVISOR/REVIEWER/COUNCIL, 7 criteria), auto-calculation, exports
├── defense-councils/              # Council management, generation (reviewer-centric clustering + consolidation, cost-aware chair matching), member replacement, grade export
├── ai/                            # Gemini: domain auto-classification cron
├── documents/                     # DOCX generation
└── notifications/                 # Persistent notifications (DB + Socket.io; email transport dormant)
```

### Global Modules (inject anywhere, no import needed)

- `PrismaService` — database access
- `EventEmitter2` — event-driven notifications (from `EventEmitterModule.forRoot()`)
- `StorageService` — S3-compatible file storage. Bucket names via env vars; access via `storageService.BUCKETS.*` — never hardcode bucket strings.

### Notification Architecture

```
Service → eventEmitter.emit(EVENT, payload)
  → NotificationListener (@OnEvent)
    → NotificationsService.createAndSend()
      ├── DB persist (awaited first → in-app notification is durable)
      └── Socket.io push (/notifications namespace, JWT auth)
```

**Email is currently dormant.** `createAndSend` does **not** send email — the previous email methods were dead code (never wired) and were removed. `MailerModule` is still configured in `app.module.ts` so email can be re-enabled later (preferably via the Bull queue for retry), but no notification sends email today regardless of priority.

**Key files**: `notification-events.ts`, `notification.listener.ts`, `notifications.gateway.ts`, `notifications.service.ts`
**Rule**: Never call `NotificationsService` directly. Always emit via `EventEmitter2`.

---

## Key Models (see `prisma/schema.prisma` for full definitions)

| Model | Key Fields | Notes |
|-------|-----------|-------|
| `Period` | code (auto: `SEM{sem}-{y1y2}`), status, dates, autoTransition | `semester` + `academicYear` immutable after creation |
| `PreThesisTopic` | maxStudents, currentStudents, status (ACTIVE/INACTIVE/FULL) | Slot system: accept→++, revoke→-- |
| `PreThesisApplication` | status (7 states), studentId, topicId, periodId | Status drives verification flow |
| `PreThesis` | auto-created on VERIFIED, unique(periodId, studentId) | Always IN_PROGRESS |
| `Thesis` | status (9 states), enrollmentStatus (6 states), finalGrade | 1 student per thesis, enrollment fields inline |
| `ThesisReviewer` | thesisId (unique), reviewerId, assignedBy | 1 reviewer per thesis |
| `ThesisGrade` | gradeType (SUPERVISOR/REVIEWER/COUNCIL), score 0-100 | All types have `GradeCriteria` children (7 criteria) |
| `DefenseCouncil` | periodId, council members (CHAIR/SECRETARY/MEMBER) | 3-5 members (floor 3, ceiling `councilSize`), ~8 theses. Reviewer-centric: reviewer MUST be on council, chair MUST (prefers a reviewer-chair), supervisor SHOULD (only fills up to floor) |
| `Notification` | type, priority (HIGH/MEDIUM/LOW), entityId/entityType | All priorities = DB + socket. Email is dormant (not sent); priority currently only affects ordering/UI |

### Domain & Domain Groups

```
PreThesisTopicTemplateDomain, PreThesisTopicDomain, ThesisDomain — junction tables
DomainGroup — groups of related domains (e.g., "AI" contains ML, NLP, etc.)
DomainGroupMember — many-to-many: domain ↔ group
```
- Thesis: if `domainIds` omitted, auto-populated from instructor's domains
- Domain creation: ADMIN only; instructors request via `POST /domains/request`
- **Tiered domain scoring** (shared util: `common/utils/domain-scoring.util.ts`): exact match = 1.0, same-group = 0.5
- Seed: ~226 ACM CCS-grounded CSE domains in ~27 groups

### AI Domain Auto-Classification

- **Module**: `server/src/modules/ai/`
- **Trigger**: `Domain.needsGroupClassification = true` (schema default; set on every new domain). The 226 seed domains are seeded `false` (groups pre-assigned), so a fresh DB has **nothing pending** and the cron short-circuits silently after "Checking..." — this is normal, not a failure.
- **Cron**: Every 30 min, skipped if `GEMINI_API_KEY` not set
- **Model**: `GEMINI_MODEL` (default `gemini-2.5-flash`). Must be a model with free-tier quota — `gemini-2.0-flash` returns `429 limit: 0` on the free tier, which makes `generateContent` return `null` and the domain retry forever.
- **Flow**: Fetch flagged domains → Gemini API classify (returns JSON array of group UUIDs; non-existent IDs are dropped via `confirmedIds` filter) → create group memberships → clear flag → notify admins
- Manual group assignment also clears the flag

---

## Status Flows

### Period: `PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED`
- Archive requires all theses in terminal state. Auto-transition cron: daily 00:05 AM Asia/Ho_Chi_Minh. EXECUTION→ARCHIVED never automatic.

### Thesis Execution
```
IN_PROGRESS → SUBMITTED → PHASE1_GRADING → ELIGIBLE_FOR_DEFENSE / NOT_ELIGIBLE
ELIGIBLE_FOR_DEFENSE → DEFENSE_SCHEDULED → COMPLETED / FAILED
Special: IN_PROGRESS | SUBMITTED | PHASE1_GRADING → DROPPED (supervisor, terminal)
```
- `SUBMITTED → PHASE1_GRADING`: on reviewer assignment
- `PHASE1_GRADING → ELIGIBLE/NOT_ELIGIBLE`: auto on both supervisor + reviewer grades (`avg ≥ 50`)
- `DEFENSE_SCHEDULED → COMPLETED/FAILED`: auto on all committee grades (`avg(all) ≥ 50`)
- Admin force-finalize via `POST /thesis/admin/:id/complete` is restricted to source status `DEFENSE_SCHEDULED` only. Any other source status throws `BadRequestException` — promotion to COMPLETED from IN_PROGRESS / SUBMITTED / FAILED / DROPPED / NOT_ELIGIBLE is blocked.
- Grade correction allowed within same phase; auto-recalculates and may reverse status

### Pre-Thesis Application: `PENDING_INSTRUCTOR_REVIEW → ACCEPTED/DENIED → [EDUSoft] → VERIFIED/INVALID_CREDITS/NOT_ENROLLED/PENDING_CREDIT_UPDATE`

### Thesis Enrollment: `PENDING_VERIFICATION → [EDUSoft] → VERIFIED/INVALID_CREDITS/NOT_ENROLLED/PENDING_CREDIT_UPDATE`

---

## Business Logic

### Period Status Enforcement

Helper: `assertPeriodStatus()` in `common/utils/period-status.util.ts`

| Operation | Allowed Statuses |
|-----------|-----------------|
| Student applies | REGISTRATION |
| Instructor reviews / creates thesis | REGISTRATION, REVIEW |
| EDUSoft upload / manual credit update | REGISTRATION (preview), REVIEW, VERIFICATION |
| Verify thesis enrollment | REVIEW, VERIFICATION |
| Deliverable submission / mark completed | All except ARCHIVED |
| Revoke enrollment | All except ARCHIVED (`force=true` if beyond IN_PROGRESS) |

### Credit Verification
```
minimumCredits = Math.ceil((totalRequiredCredits - thesisCourseCredits) × minimumPercentage)
```
- `CourseEnrollment.credits` is nullable. Missing → `PENDING_CREDIT_UPDATE`
- `PATCH /course-enrollments/:id/credits` auto re-triggers verification
- Smart upsert on re-upload: preserves manually-set credits
- **REGISTRATION preview mode**: EDUSoft upload during REGISTRATION runs in preview — only discrepancy detection executes; `verifyPreThesisApplications` / `verifyThesisEnrollments` are skipped so no app status transitions or `PreThesis` auto-creations happen. Verification runs normally when the period advances to REVIEW (admin can re-upload, or manual credit edits trigger it per record).

### EDUSoft Column Headers (EN + VI aliases)
Student ID: `Student ID` / `MSSV` / `Mã Số Sinh Viên` · Full Name: `Full Name` / `HoTen` / `Họ Tên` · Credits: `Credits` / `SoTCTL` / `Số Tín Chỉ`

### Slot Management (Pre-Thesis only)
Accept → `currentStudents++` (if `>= maxStudents` → FULL). Revoke → `currentStudents--` (restore ACTIVE if was FULL). Never negative. Thesis has no slot system.

### Signature Flow
Thesis only. Student + Instructor. `allSigned` when both present. Storage: `{thesisId}/signatures/{role}-signature.png`. Instructor saved: `instructors/{userId}/saved-signature.png`.

### Discrepancy Actions
| Action | Type | Effect |
|--------|------|--------|
| RESOLVE | A (in EDUSoft, not TMS) | Note only |
| IGNORE | A | No entity changes |
| REMOVE_APPLICATION | B (in TMS, not EDUSoft) | Revoke linked application/enrollment |
| GRANT_EXEMPTION | B | Revert to pre-verification status |
| AWAITING_STUDENT | B | Keep PENDING, save note |

### Auth & Role Assignment

Login methods: Microsoft OAuth (always supported) and password login (dev only). All routes are JWT-protected except those marked `@Public()`.

| Env var | Default (prod) | Default (dev) | Purpose |
|---------|---------------|---------------|---------|
| `PASSWORD_AUTH_ENABLED` | `false` | `true` | Gates `POST /auth/login`. `false` → 403 from `PasswordAuthGuard`. |
| `INSTRUCTOR_REQUIRE_PRE_REGISTRATION` | `true` | `false` | When `true`, an `@hcmiu.edu.vn` OAuth login with no existing User row is rejected — admin must `POST /instructors/pre-register` first. |
| `ADMIN_EMAILS` | empty | empty | Comma-separated whitelist. When non-empty, listed emails resolve to `ADMIN`; existing `ADMIN`s not in the list are demoted on next OAuth login. Must be on `@<MICROSOFT_INSTRUCTOR_DOMAIN>`. |

Role resolution inside `AuthService.findOrCreateOAuthUser` (single source of truth — `MicrosoftStrategy` only extracts the profile):

1. `ADMIN_EMAILS` is checked first when non-empty — promotes listed emails to `ADMIN`, demotes others that currently hold `ADMIN`.
2. `@<MICROSOFT_INSTRUCTOR_DOMAIN>` → `INSTRUCTOR`. New users are rejected when `INSTRUCTOR_REQUIRE_PRE_REGISTRATION=true`.
3. `@<MICROSOFT_STUDENT_DOMAIN>` → `STUDENT`. Auto-provisioned; an existing User with the same extracted `userId` (e.g. bulk-imported) is linked rather than duplicated.
4. Any other domain → 401.

`POST /auth/register` was removed (anyone could self-provision with arbitrary `role`). Provision admins via `ADMIN_EMAILS`, instructors via `POST /instructors/pre-register`, students via OAuth (auto-create) or bulk import.

`GET /auth/oauth/status` returns `{ passwordAuthEnabled, microsoft: { enabled, studentDomain, instructorDomain } }` so the frontend can hide the password form when password auth is off.

### Grading Criteria (7 criteria, total = 100)
Hardcoded in `grading-criteria.constants.ts`. All grade types (SUPERVISOR, REVIEWER, COUNCIL) use the same criteria.

| # | Max | Criteria |
|---|-----|----------|
| 1 | 15 | Research problem understanding & literature review |
| 2 | 10 | Problem formulation & realistic constraints |
| 3 | 20 | Methods, tools & instrumentation |
| 4 | 20 | Results meet/exceed objectives |
| 5 | 10 | Evaluation of validity/reliability |
| 6 | 10 | Significance & applicability |
| 7 | 15 | Oral presentation & defense |

---

## Development Patterns

### Pagination & Sorting
```typescript
import { createPaginationMeta, getPaginationParams, getSortParams } from '../../common/utils/pagination.util';
const { skip, take } = getPaginationParams(filterDto);
const orderBy = getSortParams(filterDto, ['createdAt', 'status'], 'createdAt', 'desc');
```
`getSortParams` supports nested fields via dot notation (`'student.fullName'` → `{ student: { fullName: order } }`).

### Guards
`ThrottlerGuard`, `JwtAuthGuard`, and `RolesGuard` are registered globally as `APP_GUARD` in `app.module.ts` (in that order — throttling fires first). Methods only need the `@Roles(...)` decorator; per-controller `@UseGuards` is redundant (but kept on legacy controllers for readability). New controllers should rely on the globals:

```typescript
@Roles(UserRole.ADMIN)   // enforced automatically
@Public()                // bypass JwtAuthGuard when needed
@SkipThrottle()          // bypass ThrottlerGuard for lightweight reads
@Throttle({ short: { limit: 5, ttl: 60000 } })  // override per-method
```

`RolesGuard.canActivate` returns `true` when `@Roles()` metadata is absent, so unrestricted endpoints stay reachable (still JWT-protected by the global `JwtAuthGuard`).

### Rate Limiting (@nestjs/throttler v6)

Global limits (applied to all routes by default):
- `short`: 60 requests per 60 seconds
- `long`: 300 requests per 900 seconds (15 min)

Per-method overrides:
- `POST /auth/login`: 5 req/min (brute-force protection)
- File upload endpoints (pre-thesis, thesis, instructors, thesis-registration-forms): 10 req/min
- EDUSoft Excel upload endpoints (course-enrollments): 5 req/min

`GET /auth/oauth/status` and `GET /auth/microsoft` use `@SkipThrottle()` since they are lightweight reads called on every frontend load.

### Event Emission
```typescript
this.eventEmitter.emit(NOTIFICATION_EVENTS.APPLICATION_SUBMITTED, { ...payload });
```

### Error Handling
Use NestJS exceptions: `BadRequestException`, `NotFoundException`, `ForbiddenException`, `ConflictException`.

### Database Commands
```bash
npm run db:reset                              # Full reset
npx prisma migrate dev --name describe_change # Create migration
npm run prisma:studio                         # Open Prisma Studio
npm run prisma:generate                       # Generate client
```

---

## Critical Rules

1. **Pre-thesis vs Thesis**: Completely independent — no auto-link
2. **Thesis creation**: Instructor-initiated ONLY via `POST /thesis`
3. **Status transitions**: Never skip states in defined flows
4. **Notifications**: Always emit events via `EventEmitter2`, never call `NotificationsService` directly
5. **Period enforcement**: All mutations validate via `assertPeriodStatus()`. ARCHIVED = no mutations.
6. **Pagination**: Always use `getPaginationParams()`, `createPaginationMeta()`, `getSortParams()`
7. **Route ordering**: Bulk/export/stats routes BEFORE `:id` parameterized routes
8. **Student IDs**: `studentUserId` for display, `studentId` for DB UUID. 1 student per thesis.
9. **Verification**: `CourseEnrollmentsModule` handles BOTH pre-thesis and thesis
10. **CSV exports**: `text/csv` with BOM prefix (`\uFEFF`) + `Content-Disposition: attachment`
11. **Reviewer ≠ Supervisor**: Hard constraint on all assignment paths
12. **Grade correction**: Allowed within same phase, auto-recalculates status

### After Making Changes
1. Update this CLAUDE.md
2. Update `API_DOC.md` if endpoints changed
3. Run `npx tsc --noEmit`

---

**Jun 18, 2026 (server best-practices hardening — audit follow-up)** — Four scoped changes from the server architecture audit (`docs/superpowers/specs/2026-06-18-server-architecture-audit.md`), all low-risk. **(P2-1) Prisma slow-query logging.** `PrismaService` now constructs the client with event-level `log` and logs any query slower than `SLOW_QUERY_THRESHOLD_MS` (env, default 200) at WARN via a NestJS `Logger` (routed to winston); `console.log` replaced. New env documented in `.env.example`. **(P1-2) AI classifier atomicity.** `AiDomainClassifierService.classifyDomain` now wraps the `domainGroupMember.createMany` + `domain.update(clear flag)` writes in one `$transaction` (was two separate awaits — a crash between them could re-process the domain and duplicate memberships). **(P3-1) Reports N+1 removed.** `ReportsService.getInstructorLoad` fetched topics per-instructor in a `Promise.all(map)`; now one `findMany` for all instructors' topics + in-memory grouping (output shape preserved — grouping key stripped). **(P1-1) Dead email code removed.** The email path was never wired (`createAndSend`'s email call was commented out); removed `sendEmailNotification` + the 4 unused `notify*` helpers + `getStatusMessage` + the `sendEmail?` DTO field + the now-unused `MailerService`/`AppConfigService` injections, and pruned the `sendEmail` flag from `notification.listener.ts` (7 sites) and the email tests from the spec. **`MailerModule` is intentionally left wired in `app.module.ts`** so email can be re-enabled later (preferably via Bull); see the Notification Architecture note above. Net tests: 28 suites / 625 pass (new `reports.service.spec.ts`; +1 AI transaction test; ~19 dead email tests removed); `tsc --noEmit` clean.

**Jun 13, 2026 (committee generation: up-to-5 + chair-first + consolidation)** — Three changes to `DefenseCouncilsService.generateDraftCouncils` and its helpers. **(1) `councilSize` is "up to 5" end-to-end.** Service default `?? 3` → `?? 5` (matches the frontend default and `@Max(5)` DTO). Grade columns scale dynamically (HD + PB + UV1–UV5, up to 7), and the auto-final-grade calc (`councilGrades.length >= councilMemberCount`, averages all grades) and Excel export (`uvCount = members.length`) are count-agnostic — no grading/export code change. Spec `grading-defense.md` updated (councils 3-5, max 7 columns). **(2) Chair-before-supervisor seating.** The global chair b-matching now runs *before* member filling; seating order is reviewers (MUST) → matched chair (MUST) → supervisors only to reach the floor of 3 (SHOULD) → outsiders only to reach the floor. The old post-hoc "inject chair / displace weakest filler" path and the dead seniority fallback are removed (chairCandidates is required). **(3) `chair-matching.util.ts` is now min-cost max-flow** (was unweighted Edmonds-Karp): reviewer-chair edges cost 0, external-chair edges cost a fixed penalty, with a convex per-assignment balance term — so it **prefers seating an existing reviewer as chair** (no new seat) over an external one. Feasibility/diagnostics unchanged. **(4) Consolidation pass** in `clusterThesesByReviewer` (now takes `chairCandidates`): after affinity merges, packs remaining *under-full* clusters (one side < `ceil(maxThesesPerCouncil/2)` theses) together even at zero affinity, ranked by affinity then fill, each merge **gated on global chair feasibility** (`findChairAssignment(...).feasible`) so it never produces an unchairable plan. Fixes the old `bestScore > 0` gate that left unrelated single-thesis clusters as separate 3-member councils. 7 new tests (3 chair-matcher reviewer-chair-preference, 4 generate: 5-member council, chair-first leanness, zero-affinity consolidation, feasibility gate); all 639 backend tests pass.

**Jun 10, 2026 (reviewer plan → optimal)** — `ThesisReviewersService.generateReviewerPlan` now computes the **optimal** batch assignment via **min-cost max-flow** instead of greedy best-match. The problem is the unit-capacity special case of the assignment problem (a min-cost bipartite b-matching / transportation problem — *not* NP-hard GAP), solvable optimally in polynomial time. New pure solver `thesis-reviewers/reviewer-matching.util.ts` (`matchReviewers`), the cost-weighted sibling of `defense-councils/chair-matching.util.ts`: SSP/SPFA over a flow network where `SOURCE→thesis` (cap 1) → `thesis→reviewer` (cap 1, cost `−round(3·tieredScore·1000)`, edge exists only for non-supervisor in-pool pairs) → `reviewer→SINK` (`remainingCapacity` parallel unit edges, j-th cost `+round(balanceWeight·(existingWorkload+j−1)·1000)` — convex load penalty). It minimizes `−Σ(3·tieredScore) + Σ balanceWeight·load`, the **exact same objective** the greedy approximated locally — no weight or business-rule change. Gains: globally-optimal domain match, principled load balancing, and **completeness** (assigns every thesis that can be assigned; greedy could strand a thesis whose only eligible reviewer was spent on an easier one). Hard constraints stay structural: reviewer≠supervisor = forbidden edge, one reviewer/thesis = thesis cap 1, `maxReviewLoad` = reviewer cap. **I/O contract unchanged** — controller, DTO fields, frontend, `applyReviewerPlan`, and the draft/apply flow are untouched. The greedy MRV sort + double-loop (was near-degenerate: `eligibilityCounts` only ever yielded `N−1`/`N`) is removed. Unassigned `reason` now distinguishes "all eligible reviewers at maxReviewLoad" vs "no eligible reviewer (only supervisor matches)". 10 new solver unit tests; all 12 existing batch-plan tests pass unchanged (objective preserved). 632 backend tests pass.

**Jun 10, 2026** — Council generation no longer packs supervisors up to `councilSize`. Previously supervisor SHOULD-fillers greedily filled every empty seat (`fillers = supervisorCandidates.slice(0, remainingSeats)`), so any cluster with `(mandatory reviewers + distinct supervisors) ≥ councilSize` was pinned at the ceiling — raising the default to 5 just produced 5-member councils with surplus supervisors. Supervisors now fill **only up to the floor** (`MIN_COUNCIL_SIZE = 3`): `fillers = supervisorCandidates.slice(0, min(MIN_COUNCIL_SIZE − mandatoryMembers, remainingSeats))`. `councilSize` is now a true ceiling — councils target 3 and grow above it only when mandatory reviewers or an injected external chair require it. Trade-off (accepted): a thesis may be defended without its own supervisor seated, since supervisor attendance is SHOULD, not MUST (reviewer stays MUST). Updated `generate-councils.dto.ts` description and the generate-spec test (old "keep all cluster supervisors" case → "fill supervisors only up to the floor"). All 622 backend tests pass.

**Jun 3, 2026** — Authorization + status-flow hardening from the business-rule audit. Fixed four findings: (C1) `RolesGuard` is now registered globally as `APP_GUARD` in `app.module.ts` alongside `JwtAuthGuard` — closes the bypass on `ThesisController`, which declared `@Roles(...)` decorators but never wired the guard, leaving every thesis endpoint role-unenforced for any authenticated caller. Per-controller `@UseGuards` decorators stay (harmless redundancy). (C2) Restored the period auto-transition cron to `'5 0 * * *'` (00:05 Asia/Ho_Chi_Minh) in `period.scheduler.ts`; a leftover dev test schedule (`'46 20 * * *'`) was active. (H1) `PreThesisApplicationsService.revokeApplication` now decrements the topic slot for any post-accept revokable status (`INSTRUCTOR_ACCEPTED`, `VERIFIED`, `INVALID_CREDITS`, `NOT_ENROLLED_EDUSOFT`, `PENDING_CREDIT_UPDATE`) — previously only the first two decremented, leaving topics permanently inflated after credit-failure revokes. Aligns with `adminDeleteApplication` which already did this. (H2) `ThesisService.markCompleted` now requires source status `DEFENSE_SCHEDULED` — admin force-finalize can no longer promote IN_PROGRESS / FAILED / DROPPED / NOT_ELIGIBLE to COMPLETED, which previously bypassed the entire grading pipeline. All 622 backend tests pass; new parameterized cases cover all blocked source statuses for H2 and all three post-accept revokable statuses for H1.

**May 30, 2026** — Defense council generation now enforces chair feasibility strictly. New util `chair-matching.util.ts` runs Edmonds-Karp max-flow b-matching across (clusters ↔ chair candidates): an edge exists when the chair doesn't supervise in the cluster *and* either is a mandatory reviewer or there's a free seat (`mandatoryReviewerCount < councilSize`). `generateDraftCouncils` now throws `BadRequestException` listing every unchairable cluster (eligible chairs, rejected chairs and the rejection reason for each) when the matcher cannot assign every council a chair — silent fallback to "non-supervisor with highest title" is removed when `chairCandidates` is provided. Uncapped chairs preserve the original balance preference via an iterated min-supply formula (`ceil(K / uncappedCount)`, grown on infeasibility). New endpoint `POST /defense-councils/check-feasibility` runs the same pipeline up to (and including) matching and returns `{ feasible, reasons, councilEstimate, eligibleThesesCount }` without producing a draft — the frontend's new "Validate" button calls it before "Generate". Two-layer check: layer 1 = cheap cardinality (`checkChairCardinality`), layer 2 = full matching. 7 new tests in `chair-matching.util.spec.ts`, 5 in `defense-councils-generate.service.spec.ts` (cases A/C/D/E + cardinality). All 613 backend tests pass. See API_DOC §12.11.

**May 26, 2026** — Password login (`POST /auth/login`) now takes `{ email, password }` instead of `{ userId, password }`. `LoginDto.email` validated with `@IsEmail()`; `LocalStrategy.usernameField` is `'email'`; `AuthService.validateUser` trims+lowercases the input and looks up the user via `findFirst({ where: { email: { equals, mode: 'insensitive' } } })` so any mixed-case OAuth-stored emails still match. OAuth path unchanged. `API_DOC.md` updated.

**May 22, 2026 (prod auth hardening)** — Production now requires Microsoft OAuth: `POST /auth/login` is gated by `PasswordAuthGuard` (env `PASSWORD_AUTH_ENABLED`, default `false` in prod), and `POST /auth/register` was removed entirely (it accepted an arbitrary `role` from the request body, allowing self-provisioning). New envs `ADMIN_EMAILS` (whitelist that drives ADMIN promotion/demotion on OAuth) and `INSTRUCTOR_REQUIRE_PRE_REGISTRATION` (rejects unprovisioned `@hcmiu.edu.vn` logins, default `true` in prod) close the "any `@hcmiu.edu.vn` mail auto-becomes INSTRUCTOR" hole. `MicrosoftStrategy` no longer decides roles — all resolution lives in `AuthService.findOrCreateOAuthUser`. `GET /auth/oauth/status` extended with `passwordAuthEnabled` so the frontend can hide the password form. See "Auth & Role Assignment" section above. `deploy/.env.example`, `deploy/docker-compose.prod.yml`, and `server/.env.example` updated. 587 tests pass.

**Last Updated**: Jun 24, 2026 — Security hardening Task 1: Rate limiting via `@nestjs/throttler` v6. Global limits (short: 60/min, long: 300/15min), strict 5/min on login, 10/min on file uploads, 5/min on EDUSoft Excel uploads. `ThrottlerGuard` registered as global `APP_GUARD` before `JwtAuthGuard`. See Guards and Rate Limiting sections above. Earlier: Server best-practices hardening from the architecture audit: Prisma slow-query logging, AI-classifier write atomicity, reports N+1 fix, and removal of dead (never-wired) email code (`MailerModule` kept wired for future re-enable). See top entry above. Earlier: Committee generation — `councilSize` up to 5 end-to-end, chair-before-supervisor seating, cost-aware chair matching (prefers reviewer-chairs), and a chair-feasibility-gated consolidation pass. Earlier: Reviewer batch plan switched from greedy to optimal min-cost max-flow (`reviewer-matching.util.ts`). Earlier: authorization + status-flow hardening (C1/C2/H1/H2 from business-rule audit). Earlier note: Frontend default `councilSize` raised from 3 to 5 (`CommitteeGenerationOverview.tsx`) so the MAX semantics (introduced May 20) have room to operate; with the default at 3, the floor `MIN_COUNCIL_SIZE=3` equaled the ceiling and every council was pinned at exactly 3 members. A short-lived experimental per-reviewer cap (`MAX_THESES_PER_REVIEWER_PER_COUNCIL=4`) was added then reverted — it did not change the structural "one reviewer per council" pattern (still 100% same-reviewer per resulting council), and implicitly overrode the admin's `maxThesesPerCouncil` setting.

**May 20, 2026** — `councilSize` is now a **maximum** (ceiling), not an exact target. Generation may produce committees smaller than `councilSize` when fewer natural members exist, bounded below by a floor of 3 (`MIN_COUNCIL_SIZE` in `defense-councils.service.ts`). Algorithm change in `generateDraftCouncils`: cluster supervisors (SHOULD) still greedily fill up to the cap, but domain-matched outsiders are added only when total members are below the floor (or to host a required external chair). New post-generation invariants: throws if a council exceeds `councilSize` (max) or is below 3 (floor). DTO description on `councilSize` updated. UI shows "Up to 3 / 4 / 5" and label "Max committee size" (`CommitteeGenerationOverview.tsx`). 19 generate-spec tests passing including 2 new max-semantics cases.

**May 19, 2026** — Defense council generation flipped to reviewer-centric. New rule: reviewer of every thesis MUST be on its council (hard constraint), supervisor SHOULD be on the council (preferred filler, dropped when no seat remains). `clusterThesesBySupervisor` renamed to `clusterThesesByReviewer`; cluster constraint is now `unique reviewers ≤ councilSize`. Chair-injection logic protects mandatory reviewers from displacement (was: non-supervisor fillers, now: non-mandatory fillers). Post-generation invariant throws if any thesis's reviewer is missing from its council. `DraftCommitteeMember` now exposes `isReviewer: boolean`; draft hydration also includes `reviewersIncluded` in stats. Specs updated; 17 generate-spec tests passing including 2 new MUST-reviewer cases.

**May 18, 2026** — Thesis registration form template simplified. Removed long-form fields (goals, agreedRequirements, notes, period info) — students now write these by hand on the printed form. New template placeholders: `{studentName}`, `{studentId}`, `{studentEmail}`, `{studentPhone}`, `{ThesisTitle}`, `{major}`, `{supervisor1Name}`, `{supervisor2Name}`, `{student1Name}`, `{dateOfSignedSupervisor1|2}`, `{dateOfSignedStudent1}`, image placeholders `{%signatureSupervisor1|2}`, `{%signatureStudent1}`. Supervisor 2 (optional) is populated from `Thesis.extraInstructors[0]` (name + title); no signature/date is tracked for the extra instructor. Signature image module unchanged (`docxtemplater-image-module-free`, inline `centered: false` mode).

**May 10, 2026** — Admin pre-thesis topics and pre-thesis management. New endpoints: `GET/PATCH/DELETE /pre-thesis-topics/admin/*` [ADMIN] — list, stats, update, deactivate, delete with notifications. `GET /pre-thesis/admin/all|stats` [ADMIN] — pre-thesis list with submission counts and stats. New DTOs: `AdminTopicFilterDto`, `AdminUpdateTopicDto`, `AdminPreThesisFilterDto`. New notification events: `TOPIC_DEACTIVATED`, `TOPIC_DELETED`.

_Full API documentation: `API_DOC.md` | Full schema: `prisma/schema.prisma` | Business rules: `DOCUMENT.md`_
