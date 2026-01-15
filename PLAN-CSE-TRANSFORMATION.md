# Plan: Transform to CSE-HCMIU Only System

## Executive Summary

Transform the thesis management system from a university-wide multi-department system to a CSE (Computer Science & Engineering) department-specific system for HCMIU.

### Key Changes Overview
1. **Remove multi-department infrastructure** - No department selection/filtering
2. **Simplify branding** - "CSE-HCMIU Thesis Management System"
3. **Hardcode department to "Computer Science & Engineering"** - Single department
4. **Remove department role** - Merge into admin role
5. **Update all references** - Emails, text, seed data, documentation

---

## Phase 1: Database Schema Changes

### 1.1 Prisma Schema Updates
**File**: `server/prisma/schema.prisma`

**Changes**:
- [ ] Remove `department` field from `User` model (or make it default to 'CSE')
- [ ] Remove `department` field from `TopicTemplate` model
- [ ] Remove `department` field from `Topic` model
- [ ] Keep `departmentComment` in `Registration` (rename to `adminComment` for clarity)
- [ ] Remove `UserRole.DEPARTMENT` from enum (merge into ADMIN)

**Decision Point**: Should we physically remove the fields or just hide them in UI?
- **Recommendation**: Remove them entirely for cleaner codebase since this is CSE-only

### 1.2 Migration Strategy
```bash
# After schema changes
npx prisma migrate dev --name remove-multi-department-support
```

---

## Phase 2: Backend Changes

### 2.1 Remove Department Role
**Files to modify**:
- [ ] `server/src/modules/auth/auth.service.ts` - Remove department role handling
- [ ] `server/src/modules/auth/strategies/jwt.strategy.ts` - Remove department from payload
- [ ] `server/src/modules/auth/dto/register.dto.ts` - Remove department field
- [ ] Remove all `@Roles(UserRole.DEPARTMENT)` decorators - Replace with `@Roles(UserRole.ADMIN)`

**Controllers with DEPARTMENT role**:
- [ ] `semesters.controller.ts` - Change to ADMIN only
- [ ] `registrations.controller.ts` - Change to ADMIN only
- [ ] `verification.controller.ts` - Change to ADMIN only
- [ ] `reports.controller.ts` - Change to ADMIN only
- [ ] `thesis.controller.ts` - Change to ADMIN only

### 2.2 Remove Department Filtering
**Files to modify**:
- [ ] `server/src/modules/topics/dto/topic-filter.dto.ts` - Remove department filter
- [ ] `server/src/modules/topics/dto/create-topic.dto.ts` - Remove department field
- [ ] `server/src/modules/topics/topics.service.ts` - Remove department filtering logic
- [ ] `server/src/modules/topic-templates/dto/create-template.dto.ts` - Remove department field
- [ ] `server/src/modules/topic-templates/topic-templates.service.ts` - Remove department handling
- [ ] `server/src/modules/reports/reports.service.ts` - Remove getDepartmentStats or simplify
- [ ] `server/src/modules/reports/reports.controller.ts` - Remove department-stats endpoint

### 2.3 Rename departmentComment to adminComment
**Files to modify**:
- [ ] `server/prisma/schema.prisma` - Rename field
- [ ] `server/src/modules/registrations/registrations.service.ts` - Update references
- [ ] `server/src/modules/registrations/dto/*.ts` - Update DTOs

### 2.4 Update Student ID Parser
**File**: `server/src/shared/utils/student-id-parser.ts`
- [ ] Remove/simplify multi-department mapping
- [ ] Keep only CSE-related majors (IT, CS, DS)
- [ ] Update comments to reflect CSE-only scope

### 2.5 Update Config Service
**File**: `server/src/shared/services/config.service.ts`
- [ ] Update default email domain references

---

## Phase 3: Frontend Changes

### 3.1 Remove Department Role Handling
**Files to modify**:
- [ ] `client/src/types/index.ts` - Remove 'department' from UserRole type
- [ ] `client/src/pages/Login.tsx` - Remove department case in routing
- [ ] `client/src/pages/AuthCallback.tsx` - Remove department case
- [ ] `client/src/components/common/Navbar.tsx` - Remove department case
- [ ] `client/src/components/common/Sidebar.tsx` - Remove department case, simplify
- [ ] `client/src/components/common/Layout.tsx` - Simplify admin check
- [ ] `client/src/App.tsx` - Remove department from allowed roles

### 3.2 Remove Department UI Elements
**Files to modify**:
- [ ] `client/src/pages/student/TopicBrowser.tsx` - Remove department filter dropdown
- [ ] `client/src/components/instructor/TopicFormModal.tsx` - Remove department dropdown
- [ ] `client/src/components/instructor/TemplateFormModal.tsx` - Remove department dropdown
- [ ] `client/src/components/student/TopicDetailModal.tsx` - Remove department display
- [ ] `client/src/pages/instructor/InstructorTopics.tsx` - Remove department display
- [ ] `client/src/pages/instructor/InstructorDashboard.tsx` - Remove department display
- [ ] `client/src/pages/instructor/MyTopics.tsx` - Remove department display
- [ ] `client/src/pages/admin/AdminDashboard.tsx` - Rename departmentComment to adminComment

### 3.3 Update Student ID Parser (Client)
**File**: `client/src/utils/studentIdParser.ts`
- [ ] Remove multi-department mapping
- [ ] Keep only CSE majors (IT, CS, DS)
- [ ] Simplify getShortDepartmentName() function

### 3.4 Update Type Definitions
**File**: `client/src/types/index.ts`
- [ ] Remove department from User, Instructor, Admin interfaces
- [ ] Remove department from TopicTemplate, ThesisTopic interfaces
- [ ] Rename departmentComment to adminComment in ThesisApplication

### 3.5 Update API Service
**File**: `client/src/services/api.ts`
- [ ] Remove department from AuthResponse
- [ ] Remove department from register data
- [ ] Remove getDepartmentStats method
- [ ] Remove department from type definitions

### 3.6 Update Mock Data
**File**: `client/src/services/mockData.ts`
- [ ] Remove all department fields from mock users, topics
- [ ] Rename departmentComment to adminComment

---

## Phase 4: Branding Updates

### 4.1 Login Page
**File**: `client/src/pages/Login.tsx`
- [ ] Change logo to CSE logo (use existing `cse-logo.png`)
- [ ] Update title: "CSE Thesis Management System"
- [ ] Update subtitle: "School of Computer Science & Engineering - HCMIU"
- [ ] Update alt text for logo
- [ ] Update help text

### 4.2 Navbar
**File**: `client/src/components/common/Navbar.tsx`
- [ ] Change logo to CSE logo
- [ ] Update title: "CSE Thesis Management"
- [ ] Update subtitle: "School of CSE - HCMIU"
- [ ] Update alt text

### 4.3 Footer/Help Text
- [ ] Update "Contact your department administrator" → "Contact CSE administration"

---

## Phase 5: Seed Data Updates

### 5.1 Update Seed Script
**File**: `server/prisma/seed.ts`
- [ ] Remove department field from all user creations
- [ ] Update email domains to reflect CSE
- [ ] Remove department staff user (merge into admin)
- [ ] Update console output messages

### 5.2 Update Email Patterns
- [ ] `admin@university.edu.vn` → `admin@cse.hcmiu.edu.vn`
- [ ] `instructor1@university.edu.vn` → `instructor@cse.hcmiu.edu.vn`
- [ ] Keep student emails as `@student.hcmiu.edu.vn`

---

## Phase 6: Documentation Updates

### 6.1 Client CLAUDE.md
**File**: `client/CLAUDE.md`
- [ ] Update System Overview - CSE specific
- [ ] Remove all department-related sections
- [ ] Update role descriptions (remove DEPARTMENT role)
- [ ] Update branding guidelines (CSE logo)
- [ ] Update type definitions documentation
- [ ] Add note about CSE-only scope

### 6.2 Server CLAUDE.md
**File**: `server/CLAUDE.md`
- [ ] Update System Overview - CSE specific
- [ ] Remove department from schema documentation
- [ ] Remove DEPARTMENT role from documentation
- [ ] Update seed data section
- [ ] Update API endpoint documentation

### 6.3 Other Documentation Files
- [ ] `DOCUMENT.md` - Update to reflect CSE-only scope
- [ ] `server/API_DOC.md` - Remove department endpoints and fields
- [ ] `server/DEMO_DATA.md` - Update email addresses, remove department user
- [ ] `server/README.md` - Update description and demo credentials
- [ ] `client/README.md` - Update with CSE-specific info
- [ ] `server/.env.example` - Update email examples

---

## Phase 7: Testing & Verification

### 7.1 Database Reset
```bash
cd server
npm run db:reset
```

### 7.2 Type Checking
```bash
# Server
cd server && npx tsc --noEmit

# Client
cd client && npx tsc --noEmit
```

### 7.3 Functional Testing
- [ ] Login as admin (previously department user removed)
- [ ] Create topic without department selection
- [ ] Browse topics without department filter
- [ ] Complete registration flow
- [ ] Verify all pages load without errors

---

## Implementation Order

### Batch 1: Schema & Backend Core (Do First)
1. Update Prisma schema
2. Run migration
3. Update backend services and controllers
4. Update DTOs

### Batch 2: Frontend Types & API (Do Second)
1. Update TypeScript types
2. Update API service
3. Update hooks

### Batch 3: UI Components (Do Third)
1. Remove department dropdowns/filters
2. Update role handling
3. Update branding

### Batch 4: Seed Data & Docs (Do Last)
1. Update seed.ts
2. Update all documentation
3. Update CLAUDE.md files

---

## Files Changed Summary

### Server (Estimated: 25 files)
- `prisma/schema.prisma`
- `prisma/seed.ts`
- `src/modules/auth/*`
- `src/modules/topics/*`
- `src/modules/topic-templates/*`
- `src/modules/registrations/*`
- `src/modules/reports/*`
- `src/modules/semesters/*`
- `src/modules/verification/*`
- `src/modules/thesis/*`
- `src/shared/utils/student-id-parser.ts`
- `src/shared/services/config.service.ts`
- Documentation files (5+)

### Client (Estimated: 20 files)
- `src/types/index.ts`
- `src/services/api.ts`
- `src/services/mockData.ts`
- `src/utils/studentIdParser.ts`
- `src/pages/Login.tsx`
- `src/pages/AuthCallback.tsx`
- `src/pages/student/TopicBrowser.tsx`
- `src/pages/instructor/*.tsx`
- `src/pages/admin/AdminDashboard.tsx`
- `src/components/common/*.tsx`
- `src/components/instructor/*.tsx`
- `src/components/student/TopicDetailModal.tsx`
- `src/App.tsx`
- `client/CLAUDE.md`

---

## Risk Assessment

### Low Risk
- Branding changes (text, logos)
- Documentation updates
- Mock data updates

### Medium Risk
- Removing department filter from topics
- Merging department role into admin
- Updating type definitions

### High Risk
- Schema migration (requires data migration if production data exists)
- Removing department from DTOs (may break existing API contracts)

### Mitigation
- Create database backup before migration
- Run type checking after each batch
- Test all user flows after changes

---

## Rollback Plan

If issues arise:
1. Restore database from backup
2. Revert git changes: `git checkout main -- .`
3. Run `npm run db:reset` with old schema

---

## Estimated Effort

- **Phase 1 (Schema)**: 30 min
- **Phase 2 (Backend)**: 2 hours
- **Phase 3 (Frontend)**: 2 hours
- **Phase 4 (Branding)**: 30 min
- **Phase 5 (Seed Data)**: 30 min
- **Phase 6 (Documentation)**: 1 hour
- **Phase 7 (Testing)**: 30 min

**Total**: ~7 hours

---

## Questions for User Before Implementation

1. **Logo**: Should we use the existing `cse-logo.png` or do you have a preferred CSE logo?
2. **Email Domain**: Should instructor/admin emails use `@cse.hcmiu.edu.vn` or keep `@hcmiu.edu.vn`?
3. **Admin Comment**: Rename `departmentComment` to `adminComment` or `verificationComment`?
4. **Student ID Parser**: Keep full multi-department parsing (in case students from other departments view) or remove completely?
