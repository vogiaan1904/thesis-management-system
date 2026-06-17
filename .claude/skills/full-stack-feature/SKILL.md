---
name: feature
description: Use when implementing a new full-stack feature that spans both client and server. Guides through the complete workflow from database to UI.
user-invocable: true
allowed-tools: Read, Grep, Glob, Edit, Write, Bash(cd server && npx tsc --noEmit), Bash(cd client && npx tsc --noEmit)
argument-hint: [feature description]
---

# Full-Stack Feature Implementation

When implementing a feature that touches both backend and server, follow this order.

**CRITICAL**: Before writing code in any layer, use the Skill tool to invoke the appropriate skill and follow its conventions strictly:
- Backend code → `backend-development`
- Frontend code → `frontend-development`
- Database changes → `database-operations`

## Step 1: Understand the Domain

1. Read `server/prisma/schema.prisma` for current data model (**ground truth for types**)
2. Read `server/CLAUDE.md` for backend architecture overview (**treat as hint, verify against code**)
3. Read `client/CLAUDE.md` for frontend conventions and component inventory (**treat as hint, verify against code**)
4. Identify which workflow this belongs to: **Pre-Thesis** (student-initiated) or **Thesis** (instructor-initiated)

## Step 2: Backend (server/)

Use the Skill tool to invoke `backend-development`, then follow its conventions for:

1. **Schema** — If needed, invoke `database-operations` skill and follow its migration workflow
2. **DTO** — Create/update DTOs in the module's `dto/` directory
3. **Service** — Implement business logic in the service
4. **Controller** — Add endpoints with proper guards
5. **Module** — Register new providers/controllers
6. **Type check IMMEDIATELY** — Run `cd server && npx tsc --noEmit`. Do NOT proceed to frontend until this passes.

## Step 3: Frontend (client/)

Use the Skill tool to invoke `frontend-development`, then follow its conventions for:

1. **Types** — Add TypeScript types in `client/src/types/`
2. **API calls** — Add service methods in `client/src/services/api.ts`
3. **Hook** — Create React Query hook in `client/src/hooks/`
4. **Component** — Build UI (reuse common components — verify they exist via glob first)
5. **Page** — Integrate into page component
6. **Route** — Add route if new page
7. **Sidebar** — Add navigation entry if needed
8. **Type check IMMEDIATELY** — Run `cd client && npx tsc --noEmit`. Fix before proceeding.

## Step 3b: Notification Events (if the feature affects user workflow)

If the feature creates state changes users need to know about, follow the event-driven notification pattern from the `backend-development` skill. Check `server/src/modules/notifications/notification-events.ts` for existing events. If adding a new event type:
1. Add the constant to `NotificationEvents` object in `notification-events.ts`
2. Add the payload interface
3. Add `NotificationType` enum value to `schema.prisma`
4. Add `@OnEvent` handler in `notification.listener.ts`
5. Run Prisma migration

## Step 4: Update Documentation

1. Update `server/CLAUDE.md` — New endpoints, schema changes, business logic, event emitters
2. Update `client/CLAUDE.md` — New components, hooks, routes, cache keys
3. Update `server/API_DOC.md` if endpoints changed

## Roles

| Role | Access Pattern |
|------|---------------|
| `student` | Own data only. Routes: `/student/*` |
| `instructor` | Own topics/theses + assigned students. Routes: `/instructor/*` |
| `admin` | All data + verification. Routes: `/admin/*` |
