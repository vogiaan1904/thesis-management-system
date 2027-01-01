---
name: backend-dev
description: Use when working on NestJS backend code in the server/ directory — controllers, services, modules, DTOs, guards, Prisma queries, or API endpoints.
user-invocable: true
---

# Backend Development — Thesis Management System

Before writing any backend code, read `server/CLAUDE.md` for conventions and gotchas, `server/prisma/schema.prisma` for the data model, and `server/API_DOC.md` for endpoints.

## Verify before trusting

Before using any field name, service method, or module path mentioned in docs:
1. **Verify schema fields exist**: grep `server/prisma/schema.prisma` for the field/model name
2. **Verify service methods exist**: grep the actual module directory for the method name
3. **Verify module structure**: glob `server/src/modules/<name>/` to confirm file layout

## Architecture

NestJS v10 + TypeScript + PostgreSQL (Prisma ORM) + Garage (S3-compatible file storage) + Bull Queue (batch ops).

### Module Structure

> **This is a reference hint.** If unsure about a module, glob `server/src/modules/` to confirm.

| Module | Purpose |
|--------|---------|
| `auth/` | JWT auth + RolesGuard |
| `periods/` | Period lifecycle (PLANNING → ARCHIVED) + daily cron auto-transition |
| `pre-thesis-topics/` | Topic CRUD |
| `pre-thesis-topic-templates/` | Reusable topic templates |
| `pre-thesis-applications/` | Applications, reviews, bulk-review |
| `pre-thesis/` | Work tracking & submissions |
| `thesis/` | Creation, execution, admin enrollment verification (inline) |
| `thesis-registration-forms/` | Digital signatures & DOCX forms |
| `course-enrollments/` | EDUSoft verification (both workflows) + WebSocket gateway |
| `batch-requirements/` | Credit requirements per batch/major |
| `domains/` | Research domain catalog |
| `domain-groups/` | Domain grouping for tiered matching |
| `instructors/` | Instructor profile, pre-registration, saved signature |
| `thesis-reviewers/` | Reviewer assignment, suggestions, batch plan |
| `thesis-grades/` | Criteria-based grading, auto-calculation, exports |
| `defense-councils/` | Council management, generation, grade export |
| `ai/` | Gemini: domain auto-classification cron |
| `notifications/` | Persistent notifications (DB + Socket.io; email is not sent) |

**Notification sub-files**: `notification-events.ts` (constants + payloads), `notification.listener.ts` (@OnEvent handlers), `notifications.gateway.ts` (Socket.io), `notifications.controller.ts` (REST), `notifications.service.ts` (createAndSend)

## Key Rules

1. **Pre-thesis vs Thesis are INDEPENDENT workflows** — no automatic thesis creation from pre-thesis
2. **Thesis creation is instructor-initiated ONLY** via `POST /thesis`
3. **Never skip status transitions** — follow defined flows
4. **Guards**: `ThrottlerGuard`, `JwtAuthGuard` and `RolesGuard` are global. Add `@Roles(...)` to restrict a route and `@Public()` to open one; `@UseGuards` is not needed
5. **Error handling**: Use NestJS exceptions (`BadRequestException`, `NotFoundException`, `ForbiddenException`)
6. **Route ordering**: Bulk/export/stats routes BEFORE `:id` parameterized routes — NestJS matches top-down
7. **Heuristic-first validation**: Use simple checks (null, length, regex) before expensive DB lookups. Reserve complex logic for genuinely complex decisions.

## Pagination Pattern

Always use the shared pagination utilities:

```typescript
import { createPaginationMeta, getPaginationParams } from '../../common/utils/pagination.util';

const { skip, take } = getPaginationParams(filterDto);
const [data, total] = await Promise.all([
  this.prisma.model.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
  this.prisma.model.count({ where }),
]);
return { data, meta: createPaginationMeta(total, filterDto) };
```

## Credit Verification Formula

```
minimumCredits = Math.ceil((totalRequiredCredits - thesisCourseCredits) * minimumPercentage)
```

## Optional Credits Handling

`CourseEnrollment.credits` is nullable. Missing credits → `PENDING_CREDIT_UPDATE` status for both PreThesisApplication and ThesisEnrollment. Admin fixes via `PATCH /course-enrollments/:id/credits`.

## Event-Driven Notifications Pattern

Business logic services emit events; `NotificationListener` handles them. **Never call `NotificationsService` directly from business services.**

```typescript
// 1. Inject EventEmitter2 (globally available — no module import needed)
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NOTIFICATION_EVENTS } from '../notifications/notification-events';

constructor(private readonly eventEmitter: EventEmitter2) {}

// 2. Emit after business logic succeeds
this.eventEmitter.emit(NOTIFICATION_EVENTS.APPLICATION_SUBMITTED, {
  applicationId: application.id,
  studentId: student.id,
  studentName: student.fullName,
  topicTitle: topic.title,
  instructorId: topic.instructorId,
});
```

```typescript
// 3. Handle in notification.listener.ts
@OnEvent(NOTIFICATION_EVENTS.APPLICATION_SUBMITTED)
async handleApplicationSubmitted(payload: ApplicationSubmittedPayload) {
  await this.notificationsService.createAndSend({
    userId: payload.instructorId,
    type: NotificationType.NEW_APPLICATION,
    priority: NotificationPriority.HIGH,
    title: 'New Application Received',
    message: `${payload.studentName} applied for "${payload.topicTitle}"`,
    entityId: payload.applicationId,
    entityType: 'application',
  });
}
```

Socket.io gateway (`/notifications` namespace) uses JWT from handshake auth:
```typescript
// Client connects with: { auth: { token: "<jwt>" }   // raw token, no "Bearer " prefix }
// Gateway emits: socket.emit('notification', notificationObject)
// Gateway emits: socket.emit('unread-count', number)
```

## Anti-Pattern Detection

Before considering implementation done, grep for these violations:
- `notificationsService.createAndSend` in any file outside `notification.listener.ts` → BUG (must use EventEmitter)
- Service method without `assertPeriodStatus()` that mutates data → likely missing period guard
- Restricted controller endpoint without `@Roles(...)` → any logged-in user can call it

## After Making Changes

1. Run `npx tsc --noEmit` and fix errors before moving on
2. Add to `server/CLAUDE.md` only if you found a trap or made a decision the code does not show
3. Update `server/API_DOC.md` if endpoints changed
4. Verify schema: `server/prisma/schema.prisma`
