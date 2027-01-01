# Server: NestJS API

NestJS 10, Prisma on PostgreSQL, Bull on Redis, S3-compatible storage (Garage).
`prisma/schema.prisma` is the source of truth for models and enums, `API_DOC.md`
for endpoints, and `../DOCUMENT.md` for business rules.

## Commands

```bash
npm run start:dev
npx tsc --noEmit
npx jest src/modules/<module>/<name>.service.spec.ts   # one test file
npx jest -t "part of a test name"
npx eslint src/modules/<module>                        # lint without writing
```

`npm run lint` rewrites files across the whole server; `npm run lint:check` (what CI
runs) only reports.

E2E tests need Postgres and Redis running. They erase the database they use, so they
refuse any whose name doesn't end in `_test`:

```bash
docker exec tms-postgres createdb -U root tms_test   # once
DATABASE_URL=postgresql://root:root@localhost:5432/tms_test npm run test:e2e
```

## Conventions

- **Auth:** `ThrottlerGuard`, `JwtAuthGuard`, and `RolesGuard` are global. Use
  `@Roles(...)` to restrict a route and `@Public()` to open one. A route without
  `@Roles` is open to every logged-in user. Older controllers still carry
  `@UseGuards`; new ones don't need it.
- **Rate limits:** the global limit is 60 requests/min. Give new file upload
  routes a tighter `@Throttle`, as the existing ones have.
- **Notifications:** emit an event through `EventEmitter2` and handle it in
  `notification.listener.ts`. Don't call `NotificationsService` from other modules.
- **Period checks:** guard period-bound mutations with `assertPeriodStatus()`.
  `thesis-grades`, `thesis-reviewers`, and `defense-councils` don't call it today,
  so don't assume they reject writes to an archived period.
- **Lists:** use `getPaginationParams`, `getSortParams`, and `createPaginationMeta`
  from `common/utils/pagination.util.ts`.
- **Route order:** declare fixed paths (`bulk`, `export`, `stats`) before `:id`.
- **Storage:** take bucket names from `storageService.BUCKETS`.
- **CSV exports:** prefix the body with `\uFEFF` so Excel reads it as UTF-8.
- **Student IDs:** `studentId` is the database UUID on stored records;
  `studentUserId` is the ID people see (e.g. ITCSIU22001). In the `POST /thesis`
  body, `studentId` is the visible one.
- **Reviewers:** a thesis's reviewer can never be its supervisor. Enforce this on
  every assignment path, including bulk and generated plans.
- **Endpoint changes:** update `API_DOC.md` in the same change.

## Gotchas

- No email is sent. `MailerModule` is configured but nothing uses it;
  notifications go to the database and Socket.io only.
- EDUSoft uploads during `REGISTRATION` are a preview: they detect discrepancies
  but change no application or enrollment status.
- `CourseEnrollment.credits` is nullable. Missing credits mean
  `PENDING_CREDIT_UPDATE`, not `INVALID_CREDITS`.
- `course-enrollments` verifies both workflows. Thesis enrollment state lives on
  `Thesis.enrollmentStatus`; there is no enrollment model.
- `POST /thesis/admin/:id/complete` only works from `DEFENSE_SCHEDULED`.
- Seeded domains already have groups, so the AI classification cron finding
  nothing to do on a fresh database is normal.
- Vietnamese header aliases in `CourseEnrollmentsService` and the Vietnamese
  headings in `grade-export.service.ts` are intentional: they match EDUSoft
  exports and official university forms.
