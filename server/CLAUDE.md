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
├── thesis-reviewers/              # Reviewer assignment (single + bulk), suggestions, reviewer-centric batch plan
├── thesis-grades/                 # Criteria-based grading for all types (SUPERVISOR/REVIEWER/COUNCIL, 7 criteria each), auto-calculation, grade exports (GradeExportService)
├── defense-councils/              # Council management, generation, member replacement, grade summary export
├── ai/                            # AI integration (Gemini): domain auto-classification cron
├── documents/                     # DOCX generation
└── notifications/                 # Persistent notifications (DB + Socket.io + Email)
```

### Global Modules (inject anywhere, no import needed)

- `PrismaService` — database access
- `EventEmitter2` — event-driven notifications (from `EventEmitterModule.forRoot()`)
- `StorageService` (Garage S3-compatible) — file storage. Bucket names are configured via env vars (`STORAGE_BUCKET_THESIS_REGISTRATION_FORMS`, `STORAGE_BUCKET_TRANSCRIPTS`, `STORAGE_BUCKET_REPORTS`, `STORAGE_BUCKET_VERIFICATION_FILES`, `STORAGE_BUCKET_ENROLLMENT_FILES`); defaults match the Garage init script. Access via `storageService.BUCKETS.THESIS_REGISTRATION_FORMS` etc. — never hardcode bucket name strings.

### Notification Architecture

```
Service → eventEmitter.emit(EVENT, payload)
  → NotificationListener (@OnEvent)
    → NotificationsService.createAndSend()
      ├── DB persist
      ├── Socket.io push (/notifications namespace, JWT auth)
      └── Email (HIGH priority only)
```

**Key files**: `notification-events.ts` (constants + typed payloads), `notification.listener.ts` (@OnEvent handlers), `notifications.gateway.ts` (Socket.io), `notifications.service.ts` (createAndSend)

**Rule**: Never call `NotificationsService` directly from business services. Always emit via `EventEmitter2`.

---

## Key Models (see `prisma/schema.prisma` for full definitions)

| Model | Key Fields | Notes |
|-------|-----------|-------|
| `Period` | code (auto: `SEM{sem}-{y1y2}`), status, dates, autoTransition | `semester` (1, 2, or 3=Summer) + `academicYear` immutable after creation |
| `PreThesisTopic` | maxStudents, currentStudents, status (ACTIVE/INACTIVE/FULL) | Slot system: accept→++, revoke→-- |
| `PreThesisApplication` | status (7 states), studentId, topicId, periodId | Status drives verification flow |
| `PreThesis` | auto-created on VERIFIED, unique(periodId, studentId) | Work tracking, always IN_PROGRESS |
| `Thesis` | status (9 states), enrollmentStatus (6 states), finalGrade | 1 student per thesis, enrollment fields inline |
| `ThesisReviewer` | thesisId (unique), reviewerId, assignedBy | 1 reviewer per thesis |
| `ThesisGrade` | gradeType (SUPERVISOR/REVIEWER/COUNCIL), score 0-100 | All grade types have `GradeCriteria` children (7 criteria) |
| `DefenseCouncil` | periodId, council members (CHAIR/SECRETARY/MEMBER) | 3-5 members, ~8 theses per council. Supervisor-centric: all supervisors in a council are mandatory members |
| `Notification` | type, priority (HIGH/MEDIUM/LOW), entityId/entityType | HIGH = email + socket; MEDIUM/LOW = socket only |

### Domain & Domain Groups

```
PreThesisTopicTemplateDomain, PreThesisTopicDomain, ThesisDomain — junction tables
DomainGroup — groups of related domains (e.g., "AI" group contains ML, NLP, etc.)
DomainGroupMember — many-to-many: domain ↔ group (one domain can be in multiple groups)
```
- Thesis: if `domainIds` omitted on creation, auto-populated from instructor's domains
- Domain creation restricted to ADMIN; instructors can request new domains via `POST /domains/request`
- Algorithms (reviewer suggestions, council generation) use **tiered domain scoring**:
  - Exact match (same domain ID): **1.0 points**
  - Same-group match (different domain, shared group): **0.5 points**
  - Shared utility: `common/utils/domain-scoring.util.ts` — `buildDomainGroupMap()` + `computeDomainMatchScore()`
- Seed: ~226 ACM CCS-grounded CSE domains in ~27 groups with cross-group memberships

### AI Domain Auto-Classification

- **Module**: `server/src/modules/ai/`
- **Trigger**: `Domain.needsGroupClassification = true` (set on creation, default)
- **Cron**: Every 30 min (`AiDomainClassifierScheduler`), skipped if `GEMINI_API_KEY` not set
- **Flow**: Fetch flagged domains → call Gemini API to classify into groups → create `DomainGroupMember` entries → clear flag → notify admins
- **Fallback**: If AI fails, flag stays set for next cycle; admin can manually assign groups
- **Config**: `GEMINI_API_KEY` + `GEMINI_MODEL` (default: `gemini-2.0-flash`) in `.env`
- Manual group assignment (via `DomainGroupsService.addDomains` or `update`) also clears the flag

---

## Status Flows

### Period: `PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED`

- Archive requires all theses in terminal state (COMPLETED, FAILED, DROPPED, NOT_ELIGIBLE)
- Auto-transition cron: daily 00:05 AM Asia/Ho_Chi_Minh. EXECUTION→ARCHIVED never automatic.

### Thesis Execution

```
IN_PROGRESS → SUBMITTED → PHASE1_GRADING → ELIGIBLE_FOR_DEFENSE / NOT_ELIGIBLE
ELIGIBLE_FOR_DEFENSE → DEFENSE_SCHEDULED → COMPLETED / FAILED
Special: IN_PROGRESS | SUBMITTED | PHASE1_GRADING → DROPPED (supervisor, terminal)
```

- `SUBMITTED → PHASE1_GRADING`: triggered on reviewer assignment
- `PHASE1_GRADING → ELIGIBLE/NOT_ELIGIBLE`: auto on both HD + PB grades (`avg ≥ 50`)
- `DEFENSE_SCHEDULED → COMPLETED/FAILED`: auto on all UV grades (`avg(all) ≥ 50`)
- Grade correction allowed within same phase; auto-recalculates and may reverse status

### Pre-Thesis Application: `PENDING_INSTRUCTOR_REVIEW → ACCEPTED/DENIED → [EDUSoft] → VERIFIED/INVALID_CREDITS/NOT_ENROLLED/PENDING_CREDIT_UPDATE`

### Thesis Enrollment: `PENDING_VERIFICATION → [EDUSoft] → VERIFIED/INVALID_CREDITS/NOT_ENROLLED/PENDING_CREDIT_UPDATE`

---

## Business Logic

### Period Status Enforcement

Helper: `assertPeriodStatus()` in `common/utils/period-status.util.ts`

| Operation | Allowed Statuses |
|-----------|-----------------|
| Student applies for topic | REGISTRATION |
| Instructor reviews application | REGISTRATION, REVIEW |
| Instructor creates thesis | REGISTRATION, REVIEW |
| EDUSoft upload / manual credit update | REVIEW, VERIFICATION |
| Verify thesis enrollment | REVIEW, VERIFICATION |
| Deliverable submission / mark completed | All except ARCHIVED |
| Revoke enrollment | All except ARCHIVED (`force=true` if thesis beyond IN_PROGRESS) |

### Credit Verification

```
minimumCredits = Math.ceil((totalRequiredCredits - thesisCourseCredits) × minimumPercentage)
```

- `CourseEnrollment.credits` is nullable. Missing credits → `PENDING_CREDIT_UPDATE`
- `PATCH /course-enrollments/:id/credits` auto re-triggers verification
- Smart upsert on re-upload: preserves manually-set credits

### EDUSoft Column Headers (EN + VI aliases for parser compatibility)

- Student ID: `Student ID` / `MSSV` / `Mã Số Sinh Viên`
- Full Name: `Full Name` / `HoTen` / `Ho Ten` / `Họ Tên`
- Credits: `Credits` / `SoTCTL` / `So TCTL` / `Số Tín Chỉ` / `Tín Chỉ`

### Slot Management (Pre-Thesis only)

- Accept → `currentStudents++`; if `>= maxStudents` → FULL
- Revoke → `currentStudents--`; restore ACTIVE if was FULL
- Never negative. Thesis has no slot system.

### Signature Flow

- Thesis only. Student + Instructor. `allSigned` when both present.
- Storage (Garage, `BUCKETS.THESIS_REGISTRATION_FORMS`): `{thesisId}/signatures/{student|instructor}-signature.png`
- Instructor saved signature (same bucket): `instructors/{userId}/saved-signature.png`

### Discrepancy Actions

| Action | Type | Effect |
|--------|------|--------|
| RESOLVE | A (in EDUSoft, not TMS) | Note only |
| IGNORE | A | No entity changes |
| REMOVE_APPLICATION | B (in TMS, not EDUSoft) | Revoke linked application/enrollment |
| GRANT_EXEMPTION | B | Revert to pre-verification status |
| AWAITING_STUDENT | B | Keep PENDING, save note |

### Grading Criteria (7 criteria, total = 100)

Hardcoded in `grading-criteria.constants.ts`. Model: `GradeCriteria` linked to `ThesisGrade`. All grade types (SUPERVISOR, REVIEWER, COUNCIL) use the same 7 criteria.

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
const [data, total] = await Promise.all([
  this.prisma.model.findMany({ where, skip, take, orderBy }),
  this.prisma.model.count({ where }),
]);
return { data, meta: createPaginationMeta(total, filterDto) };
```

`getSortParams` supports nested fields via dot notation (`'student.fullName'` → `{ student: { fullName: order } }`).

### Guards

```typescript
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
```

### Event Emission

```typescript
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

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
4. **EventEmitter**: Globally available — inject directly, no module import needed
5. **Notifications**: Always emit events, never call `NotificationsService` directly
6. **Period enforcement**: All mutations validate via `assertPeriodStatus()`. ARCHIVED = no mutations.
7. **Pagination**: Always use `getPaginationParams()`, `createPaginationMeta()`, `getSortParams()`
8. **Route ordering**: Bulk/export/stats routes BEFORE `:id` parameterized routes
9. **Student IDs**: `studentUserId` for display, `studentId` for DB UUID. 1 student per thesis.
10. **Verification**: `CourseEnrollmentsModule` handles BOTH pre-thesis and thesis
11. **CSV exports**: `text/csv` with BOM prefix (`\uFEFF`) + `Content-Disposition: attachment`
12. **Reviewer ≠ Supervisor**: Hard constraint on all reviewer assignment paths
13. **Grade correction**: Allowed within same phase, auto-recalculates status

### After Making Changes

1. **Update this CLAUDE.md**
2. Update `API_DOC.md` if endpoints changed
3. Run `npx tsc --noEmit`

---

**Last Updated**: May 10, 2026 — Admin pre-thesis topics and pre-thesis management. New endpoints: `GET /pre-thesis-topics/admin/all` [ADMIN] — paginated list with instructor/status/type/search filters and sorting; `GET /pre-thesis-topics/admin/stats?periodId=` [ADMIN] — topic stats (total, active, inactive, full, by type); `PATCH /pre-thesis-topics/admin/:id` [ADMIN] — update topic without ownership check, validates maxStudents >= currentStudents; `PATCH /pre-thesis-topics/admin/:id/deactivate` [ADMIN] — set INACTIVE, notifies instructor via TOPIC_DEACTIVATED event; `DELETE /pre-thesis-topics/admin/:id` [ADMIN] — delete topic, blocked if accepted/verified applications exist, notifies instructor via TOPIC_DELETED event. `GET /pre-thesis/admin/all` [ADMIN] — paginated pre-thesis list with instructor/search filters, includes submission counts and application status; `GET /pre-thesis/admin/stats?periodId=` [ADMIN] — pre-thesis stats (total, withSubmissions, withoutSubmissions). New DTOs: `AdminTopicFilterDto`, `AdminUpdateTopicDto` (pre-thesis-topics), `AdminPreThesisFilterDto` (pre-thesis). New notification events: `TOPIC_DEACTIVATED`, `TOPIC_DELETED` with listener handlers. New Prisma enum values: `NotificationType.TOPIC_DEACTIVATED`, `NotificationType.TOPIC_DELETED`.

**Last Updated (previous)**: May 9, 2026 — Admin edit feature for instructors, theses, and pre-thesis applications. New endpoints: `PATCH /instructors/admin/:id` [ADMIN] — update instructor fullName, email, academicTitle, domains (validates email uniqueness, validates domain IDs, transaction for domain replacement); `PATCH /thesis/admin/:id/info` [ADMIN] — update thesis info fields without membership check, blocked on ARCHIVED period, emits `THESIS_INFO_UPDATED` event; `PATCH /pre-thesis-applications/admin/:id` [ADMIN] — update adminComment only (no edit of motivationLetter or creditsClaimed), blocked on ARCHIVED period. New DTOs: `AdminUpdateInstructorDto` (instructors module), `AdminUpdateApplicationDto` (pre-thesis-applications module). New service methods: `InstructorsService.adminUpdateInstructor()`, `ThesisService.adminUpdateThesisInfo()`, `PreThesisApplicationsService.adminUpdateApplication()`.

**Last Updated (previous)**: May 6, 2026 — Reviewer assignment export feature. Two new export endpoints in `GradeExportService`: `generateReviewerAssignmentSummary(periodId)` exports applied reviewer assignments as XLSX (6 columns: No., Thesis Title, Student ID, Student Name, Supervisor, Reviewer); `generateReviewerPlanExport(periodId)` exports the saved reviewer plan draft as XLSX (same format, reads from `SuggestionDraft`). New endpoints: `GET /thesis-grades/export/reviewer-assignments?periodId=` [ADMIN], `GET /thesis-grades/export/reviewer-plan?periodId=` [ADMIN]. Shared `buildReviewerListWorkbook()` private helper for consistent formatting. `generateReviewerPlan()` now includes `studentUserId` in plan output (added `student` relation to thesis query).

**Last Updated (previous)**: May 6, 2026 — Instructor grading page upgrade. `GET /thesis-grades/my-pending` renamed to `GET /thesis-grades/my-grades`. Now returns ALL grading theses across all statuses (not just PHASE1_GRADING / DEFENSE_SCHEDULED). Supervisor/reviewer theses: statuses PHASE1_GRADING, ELIGIBLE_FOR_DEFENSE, NOT_ELIGIBLE, DEFENSE_SCHEDULED, COMPLETED, FAILED. Council theses: statuses DEFENSE_SCHEDULED, COMPLETED, FAILED. Each thesis now includes `isEditable: boolean` — false for supervisor/reviewer once thesis reaches DEFENSE_SCHEDULED or beyond (grade correction blocked by business rule). New private helper: `isSupervisorReviewerEditable(status)`.

**Last Updated (previous)**: May 3, 2026 — Grade export feature. New `GradeExportService` in `thesis-grades` module with 5 export methods: `generatePhase1GradeSummary` (XLSX), `generateSupervisorForm`/`generateReviewerForm` (DOCX via docxtemplater), `generateCommitteeGradeSummary` (XLSX), `generateMemberGradeSheet` (multi-sheet XLSX). New endpoints: `GET /thesis-grades/export/phase1-summary?periodId=` [ADMIN], `GET /thesis-grades/export/supervisor-form/:thesisId` [INSTRUCTOR], `GET /thesis-grades/export/reviewer-form/:thesisId` [INSTRUCTOR], `GET /defense-councils/:id/export/grade-summary` [ADMIN/INSTRUCTOR], `GET /defense-councils/:id/export/member-grade` [INSTRUCTOR]. `DefenseCouncilsModule` now imports `ThesisGradesModule` for `GradeExportService` access. Templates loaded from `templates/export/`.

**Last Updated (previous)**: May 3, 2026 — Save Draft feature for reviewer plans and committee suggestions. New `SuggestionDraft` model (`@@unique([periodId, type])`): 1 draft per type per period, upsert on save. New endpoints: `POST/GET/DELETE /thesis-reviewers/draft` and `POST/GET/DELETE /defense-councils/draft`. GET includes staleness warnings (thesis status checks) and `canApply` flag for committees. Draft marked APPLIED on `applyReviewerPlan` / `bulkCreate`. `getGenerationOverview` now returns `phase1GradingCount` and `canApply`; `generateDraftCouncils` includes PHASE1_GRADING theses and returns `{ councils, canApply }` instead of a plain array.

**Last Updated (previous)**: May 3, 2026 — `GET /thesis/my-thesis` now accepts `?periodId=` (renamed from `?semesterId=`). Service defaults to the current period (`isCurrent=true`) when no `periodId` is supplied; returns `null` if no current period exists.

**Last Updated (previous)**: April 25, 2026 — Reviewer & committee generation upgrades: `GenerateReviewerPlanDto` now accepts optional `availableReviewerIds` to restrict which instructors can be reviewers. `GenerateCouncilsDto` now accepts optional `chairCandidates` (array of `{ userId, maxCouncils? }`). Council algorithm: chair candidates are balanced (fewest-assigned-first for uncapped chairs), chair cannot be on a council where they supervise a student, external chair candidates can replace weakest non-supervisor filler if no eligible chair among existing members.

**Last Updated (previous)**: April 25, 2026 — AI domain auto-classification: added `ai` module (Gemini API wrapper, domain classifier service, cron scheduler). New `Domain.needsGroupClassification` field. Cron runs every 30 min to classify new domains into groups via AI. Admin notified via `DOMAIN_AUTO_CLASSIFIED` event. `DomainGroupsService` clears flag on manual assignment.

_Full API documentation: `API_DOC.md` | Full schema: `prisma/schema.prisma` | Business rules: `DOCUMENT.md`_
