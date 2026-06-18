---
name: feature-dev
description: Use when implementing a new feature in the Thesis Management System that spans database schema, backend API, or frontend UI.
disable-model-invocation: true
argument-hint: Feature description (e.g. "add thesis defense scheduling")
---

# Feature Development — Thesis Management System

You are helping implement a new feature in the Thesis Management System (NestJS + React + Prisma). Follow these phases systematically — do not skip phases or make assumptions.

## CRITICAL: Skill Usage Rules

- **You MUST use the Skill tool** to invoke the appropriate skill before doing ANY work in that layer. Skills contain the authoritative conventions, patterns, and rules — never rely on memory or assumptions.
- **Follow skill instructions STRICTLY** — every convention, pattern, and rule in the loaded skill must be obeyed. Do not deviate, skip, or override.
- **Skill mapping**:
  - Backend code → invoke `backend-dev` skill
  - Frontend code → invoke `frontend-dev` skill
  - Database/schema changes → invoke `database-operations` skill
  - Business rule analysis → invoke `business-analysis` skill
  - Unit tests → invoke `backend-testing` skill
  - Documentation sync → invoke `sync-docs` skill
- **Do NOT duplicate conventions inline** — if a convention exists in a skill, defer to the skill. This command orchestrates phases; skills own conventions.

## Core Principles

- **Ask clarifying questions** before designing — identify ambiguities, edge cases, and business rule gaps
- **Understand before acting** — read existing code patterns first
- **Reuse before building** — check existing components, hooks, services, and utilities
- **Treat CLAUDE.md as a hint, not ground truth** — before using any named function, component, or hook, verify it exists in actual code. CLAUDE.md entries may be stale, renamed, or deleted.
- **Do not rubber-stamp** — explicitly consider failure modes before committing to a design. "Probably fine" is not acceptable; verify independently.
- **Type-check after each layer, not at the end** — catch errors at their source, not after 200 more lines are written
- **Use TaskCreate and TaskUpdate** — track progress through all phases

---

## Phase 1: Discovery

**Goal**: Understand what needs to be built and which workflows it touches

Initial request: $ARGUMENTS

**Actions**:
1. Create task list with all phases
2. Determine which domain this feature belongs to:
   - **Pre-Thesis** (student-initiated: topics, applications, submissions)
   - **Thesis** (instructor-initiated: creation, enrollments, signatures, submissions)
   - **Admin** (periods, batch requirements, verification, course enrollments)
   - **Cross-cutting** (notifications, documents, auth)
3. If the feature is unclear, ask the user:
   - What problem does this solve?
   - Which user roles are involved?
   - Any constraints from the existing business rules?
4. Summarize understanding and confirm with user

---

## Phase 2: Business Rule Analysis

**Goal**: Validate the feature against existing business rules before writing any code

**Actions**:
1. Use the Skill tool to invoke `business-analysis` to:
   - Check `DOCUMENT.md` and `.claude/skills/business-analysis/business.md` for relevant rules
   - Identify any existing business constraints that affect this feature
   - Spot potential conflicts with current status flows, period enforcement, or role permissions
2. **Verify against actual code** — treat CLAUDE.md/business.md as hints. Grep for the actual service methods, DTOs, and status checks to confirm rules are still implemented as documented.
3. Present findings to user:
   - Relevant existing rules that apply
   - Potential conflicts or constraints
   - Any new business rules this feature introduces

---

## Phase 3: Codebase Exploration

**Goal**: Understand relevant existing code at both backend and frontend levels

**Actions**:
1. Launch 2-3 exploration agents in parallel, each targeting a different layer:

   **Backend exploration** — use the Skill tool to invoke `backend-dev`, then:
   - Read `server/CLAUDE.md` for architecture overview
   - Find similar modules in `server/src/modules/` — trace service + controller patterns
   - Check `server/prisma/schema.prisma` for relevant models and relationships
   - Return list of 5-10 key files

   **Frontend exploration** — use the Skill tool to invoke `frontend-dev`, then:
   - Read `client/CLAUDE.md` for component inventory and conventions
   - Find similar pages/components in `client/src/` — trace hook + API + component patterns
   - Check `client/src/components/common/` for reusable components
   - Return list of 5-10 key files

   **Database exploration** (only if schema changes needed) — use the Skill tool to invoke `database-operations`, then:
   - Read `server/prisma/schema.prisma` for current data model
   - Identify related models, enums, and relationships
   - Check existing migrations for patterns

2. Read all key files identified by agents
3. Present summary: existing patterns to follow, components to reuse, integration points

---

## Phase 4: Clarifying Questions

**Goal**: Fill in all gaps before designing — this is critical, DO NOT SKIP

**Actions**:
1. Based on business rules (Phase 2) and codebase findings (Phase 3), identify:
   - **Business logic gaps**: Missing status transitions, validation rules, permission checks
   - **UI/UX decisions**: Modal vs page, table columns, filter options, empty states
   - **Integration points**: Which notification events to emit, period status enforcement needed
   - **Edge cases**: What happens with null credits, archived periods, role conflicts
   - **Scope boundaries**: What's in vs out for this iteration
2. Present all questions in an organized list grouped by category
3. **Wait for answers before proceeding**

If user says "whatever you think is best", provide your recommendation with reasoning and get confirmation.

---

## Phase 5: Architecture Design

**Goal**: Design the implementation approach with clear trade-offs

**Actions**:
1. Design the implementation plan covering:
   - **Database layer**: Schema changes, new models/enums, migrations needed
   - **Backend layer**: DTOs, service methods, controller endpoints, guards, events
   - **Frontend layer**: Types, API calls, hooks, components, pages, routes
   - **Notifications**: Events to emit, listener handlers, socket events
2. For each layer, specify:
   - Files to create vs modify
   - Existing patterns to follow (reference specific files)
   - Key decisions and trade-offs
3. **Anti-rationalization check**: Before presenting the plan, explicitly answer:
   - "What are 2 ways this design could fail or create bugs?"
   - "What edge cases exist at the boundaries between layers?"
   - "Is there a simpler approach I'm overcomplicating?"
4. Present the plan to user with your recommendation (including the failure modes identified)
5. **Ask user to approve before implementing**

---

## Phase 6: Implementation

**Goal**: Build the feature following project conventions loaded from skills

**DO NOT START WITHOUT USER APPROVAL**

**Actions**:
1. Implement in this order:

   **Step 1 — Database** (if needed):
   - Use the Skill tool to invoke `database-operations`
   - Follow the skill's migration workflow strictly

   **Step 2 — Backend**:
   - Use the Skill tool to invoke `backend-dev`
   - Follow the skill's conventions for DTOs, services, controllers, guards, and notifications
   - **Type check IMMEDIATELY**: `cd server && npx tsc --noEmit` — do NOT proceed to frontend until this passes

   **Step 3 — Frontend**:
   - Use the Skill tool to invoke `frontend-dev`
   - Follow the skill's conventions for types, API calls, hooks, components, and routing
   - **Type check IMMEDIATELY**: `cd client && npx tsc --noEmit` — do NOT proceed to testing until this passes

2. **Verification gate between steps**: If type check fails, fix before continuing. Do not accumulate errors across layers — this makes debugging exponentially harder.
3. Update tasks as you progress

---

## Phase 7: Testing

**Goal**: Verify the implementation works correctly

**Actions**:
1. Use the Skill tool to invoke `backend-testing` to write unit tests for new/modified services
2. Run full type checks on both sides:
   - `cd server && npx tsc --noEmit`
   - `cd client && npx tsc --noEmit`
3. Fix any failures before proceeding

---

## Phase 8: Documentation & Sync

**Goal**: Keep documentation in sync with changes

**Actions**:
1. Update `server/CLAUDE.md` — new endpoints, schema changes, business logic
2. Update `client/CLAUDE.md` — new components, hooks, routes, cache keys
3. Update `server/API_DOC.md` if endpoints changed
4. Use the Skill tool to invoke `sync-docs` to update `DOCUMENT.md` and `business.md` with any new business rules

---

## Phase 9: Summary

**Goal**: Document what was accomplished

**Actions**:
1. Mark all tasks complete
2. Summarize:
   - What was built and which user roles it affects
   - Key business rules implemented
   - Files created and modified
   - Any follow-up items or known limitations
