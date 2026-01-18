# Semester Renaming Plan

## Overview

This plan covers two related changes:
1. **Entity Rename**: `Semester` → `Period` (to match Vietnamese "Đợt đồ án")
2. **Flag Rename**: `isActive` → `isCurrent` (to clarify meaning)

---

## Part 1: Entity Rename (Semester → Period)

### Rationale

- Vietnamese: "Đợt đồ án" = Thesis Period/Round
- Current "Semester" implies fixed academic calendar
- "Period" is more flexible and accurate
- The `name` field can still contain semester names like "Học kỳ 2 2026"

### Database Changes

#### 1.1 Prisma Schema (`server/prisma/schema.prisma`)

```prisma
// BEFORE
model Semester { ... }
enum SemesterStatus { ... }

// AFTER
model Period { ... }
enum PeriodStatus { ... }
```

**Tables to rename:**
- `Semester` → `Period`
- All foreign keys: `semesterId` → `periodId`

**Enums to rename:**
- `SemesterStatus` → `PeriodStatus`

**Fields affected in other models:**
- `Topic.semesterId` → `Topic.periodId`
- `Topic.semester` → `Topic.period`
- `VerificationBatch.semesterId` → `VerificationBatch.periodId`
- `VerificationBatch.semester` → `VerificationBatch.period`

#### 1.2 Migration Strategy

```bash
# Create migration with explicit rename
npx prisma migrate dev --name rename_semester_to_period
```

Migration SQL:
```sql
-- Rename table
ALTER TABLE "Semester" RENAME TO "Period";

-- Rename enum
ALTER TYPE "SemesterStatus" RENAME TO "PeriodStatus";

-- Rename foreign key columns
ALTER TABLE "Topic" RENAME COLUMN "semesterId" TO "periodId";
ALTER TABLE "VerificationBatch" RENAME COLUMN "semesterId" TO "periodId";

-- Update constraints and indexes
-- (Prisma will handle these in migration)
```

### Backend Changes

#### 1.3 Module Rename (`server/src/modules/`)

```
semesters/ → periods/
├── periods.module.ts
├── periods.controller.ts
├── periods.service.ts
└── dto/
    ├── create-period.dto.ts
    ├── update-period.dto.ts
    └── transition-period.dto.ts
```

#### 1.4 Service Changes

| Before | After |
|--------|-------|
| `SemestersService` | `PeriodsService` |
| `SemestersController` | `PeriodsController` |
| `SemestersModule` | `PeriodsModule` |
| `CreateSemesterDto` | `CreatePeriodDto` |
| `UpdateSemesterDto` | `UpdatePeriodDto` |
| `TransitionSemesterDto` | `TransitionPeriodDto` |
| `SemesterStatus` enum | `PeriodStatus` enum |

#### 1.5 API Endpoints

| Before | After |
|--------|-------|
| `GET /semesters` | `GET /periods` |
| `GET /semesters/active` | `GET /periods/current` |
| `GET /semesters/:id` | `GET /periods/:id` |
| `GET /semesters/code/:code` | `GET /periods/code/:code` |
| `GET /semesters/:id/stats` | `GET /periods/:id/stats` |
| `POST /semesters` | `POST /periods` |
| `PATCH /semesters/:id` | `PATCH /periods/:id` |
| `PATCH /semesters/:id/transition` | `PATCH /periods/:id/transition` |
| `POST /semesters/:id/activate` | `POST /periods/:id/set-current` |
| `POST /semesters/:id/archive` | `POST /periods/:id/archive` |
| `DELETE /semesters/:id` | `DELETE /periods/:id` |

#### 1.6 Other Backend Files

**Files to update:**
- `server/src/app.module.ts` - Import PeriodsModule
- `server/src/modules/topics/topics.service.ts` - Update semesterId references
- `server/src/modules/registrations/registrations.service.ts` - Update semester references
- `server/src/modules/verification/verification.service.ts` - Update semester references
- `server/src/modules/thesis/thesis.service.ts` - Update semester references
- `server/prisma/seed.ts` - Update variable names and references
- `server/CLAUDE.md` - Update documentation

### Frontend Changes

#### 1.7 Types (`client/src/types/index.ts`)

```typescript
// BEFORE
export type SemesterStatus = 'PLANNING' | 'REGISTRATION' | ...;
export interface Semester { ... }
export interface SemesterFormData { ... }

// AFTER
export type PeriodStatus = 'PLANNING' | 'REGISTRATION' | ...;
export interface Period { ... }
export interface PeriodFormData { ... }
```

#### 1.8 Context Rename

```
contexts/SemesterContext.tsx → contexts/PeriodContext.tsx
```

**Exports to rename:**
- `SemesterContext` → `PeriodContext`
- `SemesterProvider` → `PeriodProvider`
- `useSemester()` → `usePeriod()`
- `getSemesterStatusColor()` → `getPeriodStatusColor()`
- `getSemesterStatusLabel()` → `getPeriodStatusLabel()`
- `getSemesterStatusDescription()` → `getPeriodStatusDescription()`

#### 1.9 Components Rename

| Before | After |
|--------|-------|
| `SemesterSelector.tsx` | `PeriodSelector.tsx` |
| `SemesterManagement.tsx` | `PeriodManagement.tsx` |

#### 1.10 API Service (`client/src/services/api.ts`)

```typescript
// BEFORE
export const semesterService = { ... }

// AFTER
export const periodService = { ... }
```

**Method renames:**
- All methods update endpoint from `/semesters/...` to `/periods/...`
- `getActive()` → `getCurrent()`
- `activate()` → `setCurrent()`

#### 1.11 Hooks (`client/src/hooks/`)

```
useSemesters.ts → usePeriods.ts
useSemestersWithStats.ts → usePeriodsWithStats.ts
```

#### 1.12 Pages to Update

- `client/src/pages/admin/SemesterManagement.tsx` → `PeriodManagement.tsx`
- All other pages importing semester-related items

#### 1.13 UI Labels

| Location | Before | After |
|----------|--------|-------|
| Sidebar | "Semesters" | "Periods" |
| Page titles | "Semester Management" | "Period Management" |
| Buttons | "Create Semester" | "Create Period" |
| Modals | "Edit Semester" | "Edit Period" |
| Status labels | Keep as is (PLANNING, REGISTRATION, etc.) | Keep as is |
| Banner | "Current Active Semester" | "Current Thesis Period" |

---

## Part 2: Flag Rename (isActive → isCurrent)

### Rationale

- "Active" is confusing - sounds like "operational" or "accepting registrations"
- "Current" clearly means "the current real-world period we're in"
- Aligns with UI: "Set as Current" instead of "Set as Active"

### Database Changes

#### 2.1 Prisma Schema

```prisma
// BEFORE
model Period {
  isActive Boolean @default(false)
}

// AFTER
model Period {
  isCurrent Boolean @default(false)
}
```

#### 2.2 Migration

```sql
ALTER TABLE "Period" RENAME COLUMN "isActive" TO "isCurrent";
```

### Backend Changes

#### 2.3 Service Methods

| Before | After |
|--------|-------|
| `activate(id)` | `setCurrent(id)` |
| `findActive()` | `findCurrent()` |

#### 2.4 API Endpoints

| Before | After |
|--------|-------|
| `GET /periods/active` | `GET /periods/current` |
| `POST /periods/:id/activate` | `POST /periods/:id/set-current` |

### Frontend Changes

#### 2.5 Types

```typescript
// BEFORE
interface Period {
  isActive: boolean;
}

// AFTER
interface Period {
  isCurrent: boolean;
}
```

#### 2.6 Context

```typescript
// BEFORE
const activeSemester = list.find(s => s.isActive);

// AFTER
const currentPeriod = list.find(p => p.isCurrent);
```

#### 2.7 UI Labels

| Location | Before | After |
|----------|--------|-------|
| Badge | "Active" | "Current" |
| Button | "Set as Active" | "Set as Current" |
| Banner | "Current Active Semester" | "Current Thesis Period" |
| Context var | `currentSemester` | `currentPeriod` |

---

## Implementation Order

### Phase 1: Backend Database & Schema
1. Create migration for table/column renames
2. Update Prisma schema
3. Run migration
4. Update seed.ts

### Phase 2: Backend Code
1. Rename module folder `semesters/` → `periods/`
2. Rename all files in the module
3. Update all imports in other modules
4. Update app.module.ts
5. Update CLAUDE.md

### Phase 3: Frontend Types & Services
1. Update types/index.ts
2. Rename API service
3. Update endpoint URLs

### Phase 4: Frontend Context & Hooks
1. Rename SemesterContext → PeriodContext
2. Update all context consumers
3. Rename hooks

### Phase 5: Frontend Components & Pages
1. Rename components
2. Update all imports
3. Update UI labels

### Phase 6: Documentation
1. Update client/CLAUDE.md
2. Update server/CLAUDE.md
3. Update API_DOC.md

---

## Files Affected Summary

### Backend (server/)
```
prisma/
├── schema.prisma                    # Model & enum renames
├── migrations/                      # New migration
└── seed.ts                          # Variable renames

src/modules/
├── semesters/ → periods/            # Full folder rename
│   ├── periods.module.ts
│   ├── periods.controller.ts
│   ├── periods.service.ts
│   └── dto/*.ts
├── topics/topics.service.ts         # semesterId → periodId
├── registrations/registrations.service.ts
├── verification/verification.*.ts
└── thesis/thesis.service.ts

src/app.module.ts                    # Import rename
CLAUDE.md                            # Documentation
```

### Frontend (client/)
```
src/types/index.ts                   # Type renames
src/services/api.ts                  # Service rename

src/contexts/
└── SemesterContext.tsx → PeriodContext.tsx

src/hooks/
├── useSemesters.ts → usePeriods.ts
└── index.ts

src/components/common/
└── SemesterSelector.tsx → PeriodSelector.tsx

src/pages/admin/
└── SemesterManagement.tsx → PeriodManagement.tsx

src/pages/*/                         # All pages using semester
CLAUDE.md                            # Documentation
```

---

## Estimated Effort

| Phase | Files | Complexity |
|-------|-------|------------|
| Phase 1: DB Schema | 2-3 | Medium |
| Phase 2: Backend Code | 15-20 | High |
| Phase 3: Frontend Types | 2-3 | Low |
| Phase 4: Frontend Context | 3-5 | Medium |
| Phase 5: Frontend Components | 20-30 | High |
| Phase 6: Documentation | 3-4 | Low |

**Total: ~50+ files**

---

## Testing Checklist

After implementation, verify:

- [ ] Database migration runs successfully
- [ ] All API endpoints work with new paths
- [ ] Period creation/update/delete works
- [ ] Period transitions work (PLANNING → ... → ARCHIVED)
- [ ] Set as Current works (only REGISTRATION/REVIEW/VERIFICATION)
- [ ] Archive works (only EXECUTION with completed theses)
- [ ] Frontend period selector works
- [ ] Period management page works
- [ ] All dashboards show correct period data
- [ ] Student can browse topics in current period
- [ ] Instructor can create topics in period
- [ ] Admin can manage periods
- [ ] TypeScript compilation passes
- [ ] No console errors

---

## Rollback Plan

If issues occur:
1. Revert git commits
2. Run down migration: `npx prisma migrate resolve --rolled-back <migration-name>`
3. Restore database from backup (if needed)

---

## Notes

- **Keep Vietnamese support**: The `name` field can contain Vietnamese like "Học kỳ 2 năm 2026"
- **Backward compatibility**: Consider keeping old API routes temporarily with deprecation warnings
- **Search/Replace carefully**: "semester" appears in many contexts (e.g., "semesterId" in queries)
- **Test incrementally**: Commit after each phase

---

*Created: January 2026*
*Status: PENDING APPROVAL*
