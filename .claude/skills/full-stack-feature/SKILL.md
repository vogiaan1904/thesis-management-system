---
name: feature
description: Use when implementing a new full-stack feature that spans both client and server. Guides through the complete workflow from acceptance criteria to recorded UI evidence.
user-invocable: true
allowed-tools: Read, Grep, Glob, Edit, Write, Agent(ui-verifier), Bash(cd server && npx tsc --noEmit), Bash(cd client && npx tsc --noEmit), Bash(cd server && npx jest *), Bash(cd server && npm test), Bash(cd client && npm run test:e2e *), Bash(cd client && npm run e2e:stack)
argument-hint: [feature description]
---

# Full-Stack Feature Implementation

When implementing a feature that touches both backend and frontend, follow this order.
A feature is done only when every acceptance criterion passes in the real web UI, with
evidence written by Playwright and not by you.

Before writing code in a layer, invoke its skill:
- Backend code → `backend-dev`
- Frontend code → `frontend-dev`
- Database changes → `database-operations`
- Business rules → `business-analysis`
- Unit tests → `backend-testing`
- Acceptance criteria → `system-testing`
- Documentation → `sync-docs`

Ask the user about unclear business rules before designing.

## Step 1: Understand the Domain

1. Read `server/prisma/schema.prisma` for current data model (**ground truth for types**)
2. Read `server/CLAUDE.md` for backend conventions and gotchas
3. Read `client/CLAUDE.md` for frontend conventions and gotchas
4. Identify which workflow this belongs to: **Pre-Thesis** (student-initiated) or **Thesis** (instructor-initiated)

## Step 1b: Define Done

Before writing code, write 3-8 acceptance criteria in `testing/<feature>-test-plan.md`,
using the table and ID format from `system-testing` (e.g. `FT-PTA-001`). Include at least
one forbidden or invalid case, and word each expected result as something visible in the UI.

Save them in that file before you ask: the saved plan is what the user approves, and no other
file may change until they do. Show the criteria and the design to the user, and wait for
approval of both. After that, changing or dropping a criterion needs the user's approval again.

## Step 2: Backend (server/)

Use the Skill tool to invoke `backend-dev`, then follow its conventions for:

1. **Schema** — If needed, invoke `database-operations` skill and follow its migration workflow
2. **DTO** — Create/update DTOs in the module's `dto/` directory
3. **Service** — Implement business logic in the service
4. **Controller** — Add endpoints with proper guards
5. **Module** — Register new providers/controllers
6. **Type check** — `cd server && npx tsc --noEmit` must pass before the frontend step

## Step 3: Frontend (client/)

Use the Skill tool to invoke `frontend-dev`, then follow its conventions for:

1. **Types** — Add TypeScript types in `client/src/types/`
2. **API calls** — Add service methods in `client/src/services/api.ts`
3. **Hook** — Create React Query hook in `client/src/hooks/`
4. **Component** — Build UI (reuse common components — verify they exist via glob first)
5. **Page** — Integrate into page component
6. **Route** — Add route if new page
7. **Sidebar** — Add navigation entry if needed
8. **Type check** — `cd client && npx tsc --noEmit`

## Step 3b: Notification Events (if the feature affects user workflow)

If the feature creates state changes users need to know about, follow the event-driven notification pattern from the `backend-dev` skill. Check `server/src/modules/notifications/notification-events.ts` for existing events. If adding a new event type:
1. Add the constant to `NotificationEvents` object in `notification-events.ts`
2. Add the payload interface
3. Add `NotificationType` enum value to `schema.prisma`
4. Add `@OnEvent` handler in `notification.listener.ts`
5. Run Prisma migration

## Step 4: Verify

If the change is backend-only, do part a, skip b-d, and say so in the summary.

**a. Existing checks.** Type checks and the server unit tests for the modules you touched.
Add server API e2e tests (`server/test/`) where they fit.

**b. Explore.** Run `cd client && npm run e2e:stack` in the background. It serves the app at
http://localhost:5174 on a clean, seeded, throwaway database; the accounts are in
`client/e2e/fixtures.ts` and their passwords in `client/e2e/env.js`. Use the feature in the
browser as each role, and check layout, console errors, and failed requests. Then stop the
stack: the tests start their own on the same ports.

**c. Loop.** Write one Playwright test per criterion in `client/e2e/<feature>.spec.ts`. The
title starts with the criterion's ID, and the file name matches the plan's. Use `openAs` and
`capture` from `fixtures.ts`; screenshot the state that proves the expected result. Run
`cd client && npm run test:e2e -- <feature>`, fix the cause of any failure, and rerun.
- Never skip or weaken a test, or edit anything in `testing/evidence/`.
- A run fails if a planned ID has no test, so a run filtered with `-g` never counts.
- After 3 failed rounds, stop and report `BLOCKED` with what you tried.

**d. Review.** Start a fresh `ui-verifier` agent with the paths of the plan, the spec, and the
newest evidence folder, and nothing about your own conclusions. A rejection goes back to c
and counts as a round.

Evidence is never committed. CI publishes its own copy for anyone to download, so plans,
tests, and seed data must contain only fictional people.

## Step 5: Update Documentation

1. Update `server/API_DOC.md` if endpoints changed
2. Update `DOCUMENT.md` if business rules changed (use the `sync-docs` skill)
3. Add to a `CLAUDE.md` only for a trap or decision the code does not show

## Step 6: Finish

Report the result of each criterion as it appears in the generated `summary.md`, the evidence
path, and anything that was skipped or could not be verified. Name the videos of the criteria
this change affects: the user watches those, because no agent can. A problem they spot becomes
a new or stricter criterion, then back to Step 4c.

Local evidence of uncommitted code is a draft. The final evidence is the "Browser tests" CI
job on the pull request, which records the exact commit. When the user asks for a pull
request, commit the test plan with the code, and put in the body:
- the result table from `summary.md` (ID, criterion, result) and the `ui-verifier` verdict
- a link to the pull request's `/checks` page, where `browser-evidence` is kept for 14 days

Then wait for that job. If it fails, it goes back to Step 4c.

## Roles

| Role | Access Pattern |
|------|---------------|
| `student` | Own data only. Routes: `/student/*` |
| `instructor` | Own topics/theses + assigned students. Routes: `/instructor/*` |
| `admin` | All data + verification. Routes: `/admin/*` |
