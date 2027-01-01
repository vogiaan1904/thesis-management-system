# Server CLAUDE.md — Thesis Management System Backend

> Update this file when behaviour changes. Describe how things are now; history belongs in git, so do not append a changelog.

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
| Signatures | N/A | Student + Instructor (PNG → Garage) |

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
├── reports/                       # Aggregated reports (e.g. instructor load)
├── verification-discrepancies/    # EDUSoft vs TMS mismatch handling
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

## Rules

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
1. Update this CLAUDE.md if behaviour changed
2. Update `API_DOC.md` if endpoints changed
3. Run `npx tsc --noEmit`

