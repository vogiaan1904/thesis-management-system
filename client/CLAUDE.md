# Client CLAUDE.md - CSE Thesis Management System Frontend

> **CRITICAL: ALWAYS UPDATE THIS FILE WHEN MAKING CHANGES**
>
> Update when you: add/modify features, change types, update API, modify routes, change styling, or add hooks/utilities.

---

## Quick Reference

| Item | Details |
|------|---------|
| **Framework** | React 18 + TypeScript + Vite |
| **Styling** | Tailwind CSS (utility-first, no CSS modules) |
| **Icons** | Lucide React, always `strokeWidth={1.5}` |
| **Data Fetching** | React Query (TanStack Query) |
| **Notifications** | `react-hot-toast` (global, in API service layer) |
| **Routing** | React Router v6, role-guarded via `ProtectedRoute` |
| **State** | React Query (server), Context (auth/period), useState (local) |

### Commands

```bash
npm run dev          # Dev server (Vite)
npm run build        # Production build
npx tsc --noEmit     # Type check
npm run lint         # Lint
```

---

## 1. Design System

### 1.1 Color Palette

| Token | Value | Usage |
|-------|-------|-------|
| **Primary** | `#7C2946` | Buttons, links, active states, navbar bg, accent borders |
| **Primary Hover** | `#631d38` | Standard hover for primary buttons (use this ONE shade) |
| **Primary Light** | `bg-[#7C2946]/10` | Sidebar active item bg, light accent backgrounds |
| **Green** | `bg-green-100 text-green-800` | Success, verified, completed, registration open |
| **Yellow** | `bg-yellow-100 text-yellow-800` | Pending review, warnings, in-progress |
| **Red** | `bg-red-100 text-red-800` | Errors, denied, invalid (status badges/text only — NOT for buttons) |
| **Blue** | `bg-blue-100 text-blue-800` | Pre-thesis type, informational, planning status |
| **Purple** | `bg-purple-100 text-purple-800` | Thesis type, verification status, phase 2 |
| **Indigo** | `bg-indigo-100 text-indigo-800` | Execution period status only |
| **Amber** | `bg-amber-100 text-amber-800` | EDUSoft discrepancies, info notices |
| **Orange** | `bg-orange-100 text-orange-800` | Not-enrolled alerts |
| **Gray** | `bg-gray-100 text-gray-800` | Neutral/revoked, archived, disabled |

### 1.2 Text Colors

| Level | Class | Usage |
|-------|-------|-------|
| Heading | `text-gray-900` | Page titles, card titles, primary content |
| Body | `text-gray-700` | Labels, secondary content |
| Caption | `text-gray-600` | Descriptions, tertiary info |
| Muted | `text-gray-500` | Placeholders, icons default |
| Disabled | `text-gray-400` | Disabled text, inactive icons |
| Link | `text-[#7C2946]` | Clickable text links |

### 1.3 Buttons (`src/components/common/Button.tsx`)

| Variant | Classes | Hover |
|---------|---------|-------|
| **primary** | `bg-[#7C2946] text-white` | `hover:bg-[#631d38]` |
| **secondary** | `bg-white text-gray-700 border border-gray-300` | `hover:bg-gray-50 hover:border-gray-400` |
| **danger** | `bg-[#7C2946] text-white` | `hover:bg-[#631d38]` |
| **success** | `bg-green-600 text-white` | `hover:bg-green-700` |
| **outline** | `bg-transparent text-gray-700 border border-gray-300` | `hover:bg-gray-50` |

Sizes: `sm` / `md` (default) / `lg`. Disabled: 50% opacity variant. Loading: inline SVG spinner.

**Inline link buttons**: `text-[#7C2946] hover:text-[#631d38]` (no background).

### 1.4 Cards

```tsx
// Standard card (most common)
<div className="bg-white rounded-lg shadow-sm p-6">

// Accent card (left border)
<div className="bg-white rounded-lg shadow-sm border-l-4 border-l-[#7C2946] p-6">

// Interactive card
<div className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow p-6">
```

**Rules**:
- Cards on `bg-gray-50` pages use `shadow-sm` (NOT `border border-gray-200`)
- Internal dividers: `border-gray-100`
- Form inputs keep borders: `border border-gray-300`
- Shadow scale: `shadow-sm` (cards) < `shadow-md` (hover) < `shadow-lg` (modals) < `shadow-xl` (elevated)

### 1.5 Statistics Cards (Clickable Filters)

```tsx
<button
  onClick={() => setFilter('all')}
  className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
    filter === 'all' ? 'bg-gray-200' : 'bg-white hover:bg-gray-50'
  }`}
>
  <div className="text-2xl font-semibold text-gray-900 tabular-nums">{count}</div>
  <div className="text-xs text-gray-600 mt-1">Label</div>
</button>
```

- Numbers: `text-2xl font-semibold text-gray-900 tabular-nums`
- Labels: `text-xs mt-1` with semantic colors
- Selected: colored bg (no borders/rings), padding `p-4`

### 1.6 Status Badges

**Pre-Thesis Application Status** (`src/components/common/StatusBadge.tsx`):

| Status | Colors | Icon |
|--------|--------|------|
| `PENDING_INSTRUCTOR_REVIEW` | `bg-yellow-100 text-yellow-800 border-yellow-200` | Clock |
| `INSTRUCTOR_ACCEPTED` | `bg-blue-100 text-blue-800 border-blue-200` | CheckCircle |
| `INSTRUCTOR_DENIED` | `bg-red-100 text-red-800 border-red-200` | XCircle |
| `VERIFIED` | `bg-green-100 text-green-800 border-green-200` | Shield |
| `INVALID_CREDITS` | `bg-red-100 text-red-800 border-red-200` | AlertTriangle |
| `NOT_ENROLLED_EDUSOFT` | `bg-orange-100 text-orange-800 border-orange-200` | AlertTriangle |
| `ADMIN_REVOKED` | `bg-gray-100 text-gray-800 border-gray-200` | XCircle |

**Thesis Status** (`src/components/thesis/ThesisStatusBadge.tsx`):

| Status | Colors |
|--------|--------|
| `IN_PROGRESS` | `bg-blue-100 text-blue-800` |
| `PHASE1_SUBMITTED` | `bg-yellow-100 text-yellow-800` |
| `PHASE2_SUBMITTED` | `bg-purple-100 text-purple-800` |
| `COMPLETED` | `bg-green-100 text-green-800` |

**Period Status** (`src/contexts/PeriodContext.tsx`):

| Status | Colors |
|--------|--------|
| `PLANNING` | `bg-blue-100 text-blue-800` |
| `REGISTRATION` | `bg-green-100 text-green-800` |
| `REVIEW` | `bg-yellow-100 text-yellow-800` |
| `VERIFICATION` | `bg-purple-100 text-purple-800` |
| `EXECUTION` | `bg-indigo-100 text-indigo-800` |
| `ARCHIVED` | `bg-gray-100 text-gray-800` |

**Course Type Badges** (`src/utils/badges.tsx`): PRE_THESIS = blue, THESIS = purple.

### 1.7 Icons

```tsx
// Standard icon
<IconName className="h-4 w-4 text-gray-500" strokeWidth={1.5} />

// Size scale: h-3 (tiny), h-3.5 (small), h-4 (standard), h-5 (medium), h-10/h-12 (empty states)
```

All icons from `lucide-react`. Always use `strokeWidth={1.5}`.

**NEVER use the `Eye` icon.** For "view detail" actions, use a `View` button with bg hover:
```tsx
<button className="text-sm text-[#7C2946] hover:bg-[#7C2946]/10 font-medium px-3 py-1 rounded-md transition-colors">
  View
</button>
```
In dropdown menus, use `FileText` icon + "View Details" text instead of Eye.

### 1.8 Form Inputs

```tsx
// Standard input
className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md
  focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"

// NEVER use focus:border-transparent
```

**File upload drop zone**: `border-2 border-dashed border-gray-300` (idle) / `border-[#7C2946] bg-purple-50` (dragging).

### 1.9 Page Layout Template

```tsx
<div className="space-y-4">
  {/* Header actions — NO SemesterSelector (it's in the Navbar) */}
  <div className="flex justify-end items-center">
    <Button>Action</Button>
  </div>

  {/* Statistics filter cards */}
  <div className="grid grid-cols-5 gap-4">...</div>

  {/* Content */}
  <div className="bg-white rounded-lg shadow-sm p-4">...</div>
</div>
```

**Layout dimensions** (`src/components/common/Layout.tsx`):
- Navbar: fixed `h-14`, `bg-[#7C2946]`, `z-50`
- Sidebar: fixed `w-56`, starts at `top-14`
- Main content: `ml-56 pt-14`, `bg-gray-50`
- Container: `max-w-5xl px-4` (student/instructor) or `max-w-full px-6` (admin)

### 1.10 Common UI Patterns

**Loading state**:
```tsx
<div className="flex items-center justify-center py-20">
  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
</div>
```

**Empty state**:
```tsx
<div className="bg-white rounded-lg shadow-sm p-8 text-center">
  <Icon className="h-12 w-12 text-gray-400 mx-auto mb-3" strokeWidth={1.5} />
  <p className="text-gray-600 text-sm">No records found.</p>
  <p className="text-gray-500 text-xs mt-1">Additional context.</p>
</div>
```

**Warning banner**:
```tsx
<div className="bg-yellow-50 border border-yellow-200 rounded-md p-4 flex items-start space-x-3">
  <Clock className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
  <div>
    <p className="text-yellow-800 text-sm font-medium">Title</p>
    <p className="text-yellow-700 text-xs mt-1">Details</p>
  </div>
</div>
```

**Table**:
```tsx
<table className="min-w-full divide-y divide-gray-200">
  <thead className="bg-gray-50">...</thead>
  <tbody className="divide-y divide-gray-200">
    <tr className="hover:bg-gray-50">...</tr>
  </tbody>
</table>
// Last column for "View" button: empty <th> header (no "Actions" label), left-aligned <td>
// Use "View" button with bg hover, NOT icon buttons or dropdown menus
// Move action buttons (Edit, Delete, Revoke, etc.) into the detail modal footer
```

**Detail modal pattern**:
- Always use the common `Modal` component (never inline custom modal markup)
- X close button in top-right (handled by Modal) is the ONLY close mechanism for read-only detail modals — do NOT add a redundant "Close"/"Cancel" button at the bottom
- For form/action modals (revoke, resolve, confirm), Cancel button at bottom is appropriate
- Two-column layout (`grid grid-cols-1 lg:grid-cols-2 gap-6`) for rich detail modals
- Action buttons (Edit, Delete, Revoke) go in the modal footer with `justify-end space-x-3`
- All destructive buttons (Revoke, Delete) use `variant="danger"` (same `#7C2946` as primary) — NEVER use `red-600` for buttons
- Inline destructive icon buttons (trash icons, remove links) use `text-gray-500 hover:text-[#7C2946]` — NEVER `text-red-*`
- Show accept/deny actions conditionally based on status (e.g., only for `PENDING_INSTRUCTOR_REVIEW`)

---

## 2. Architecture

### 2.1 System Overview

CSE-HCMIU thesis registration system with **two workflows**:

```
Pre-Thesis (Student-Initiated):
  Student browses topics → Applies → Instructor reviews → Admin verifies → Phase 1/2 submissions

Thesis (Instructor-Initiated):
  Instructor creates thesis → Assigns students → Admin verifies → Phase 1/2 submissions → Signatures
```

Period lifecycle: `PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED`

### 2.2 Context Architecture

| Context | Purpose | Key Exports |
|---------|---------|-------------|
| `AuthContext` | JWT auth, user role management | `useAuth()` → `{ user, login, logout }` |
| `PeriodContext` | Global period selection, registration flags | `usePeriod()` → `{ currentPeriod, canApply, canReview, canVerify }` |

**Cross-context communication**: AuthContext dispatches `auth-login`/`auth-logout` custom events. PeriodContext listens and refetches.

**SemesterSelector**: Rendered **once** in Navbar (`variant="navbar"`, `dropdownAlign="right"`). **Never** add it to individual pages. All pages read from `PeriodContext`. Navbar variant uses solid `bg-white` with `text-[#7C2946]` for high contrast against the dark navbar, plus the standard `getPeriodStatusColor()` badge.

### 2.3 Auth Flow

```
Login → POST /auth/login → { access_token, user }
  → Store token + user in localStorage
  → Normalize role to lowercase
  → Dispatch 'auth-login' event
  → PeriodContext refetches periods
  → Redirect to role-based home

Logout → Clear localStorage → Dispatch 'auth-logout' → Redirect to /login

401 Response → API interceptor clears auth → Dispatches 'auth-logout'
```

OAuth: `/auth/microsoft` → backend OAuth → `/auth/callback?token=...&user=...` → `setUserFromOAuth()`.

### 2.4 API Client (`src/services/api.ts`)

- Axios instance with `baseURL` from `VITE_API_BASE_URL`
- **Request interceptor**: Adds `Authorization: Bearer {token}` from localStorage
- **Response interceptor**: Handles 401 (auto-logout), 403, 404, 409, 500, network errors with toast
- **File downloads**: Use `responseType: "blob"` with manual auth header
- **File uploads**: Use `FormData` with `Content-Type: multipart/form-data`
- **Toast placement**: Success toasts in service methods, error toasts in interceptor

### 2.5 React Query Patterns

**Cache key conventions**:
```typescript
// Applications
['my-applications', periodId]                    // Student's applications
['all-applications', filters]                    // Admin view
['instructor-applications', filters]             // Instructor view
['pending-reviews', periodId]                    // Pending reviews
['instructor-pre-thesis-students', periodId]     // Pre-thesis students
['pre-thesis-application-detail', id]            // Single application

// Thesis
['thesis', 'my-thesis', periodId]                // Student's thesis
['thesis', 'detail', id]                         // Single thesis
['thesis', 'submissions', thesisId, phase]       // Submissions
['thesis', 'instructor-students', periodId]      // Instructor's students
['thesis', 'stats', periodId]                    // Stats

// Topics & Templates
['topics', filters]                              // All topics
['instructor-topics', periodId]                  // Instructor's topics
['templates', includeInactive]                   // Templates

// Periods & Admin
['periods', 'withStats', page, limit]            // Periods with stats
['batch-requirements', filters]                  // Batch requirements
['thesis-enrollments', filters]                  // Enrollments
['enrollment-batches', periodId, courseType]      // Upload batches
['verification-discrepancies', filters]          // Discrepancies
```

**Mutation pattern**: Invalidate related caches on success.
```typescript
useMutation({
  mutationFn: (data) => service.create(data),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['topics'] });
    queryClient.invalidateQueries({ queryKey: ['instructor-topics'] });
  },
});
```

**StaleTime defaults**: 0 (always refetch) except `useMyThesis` (2min), `useInstructorStudents` (2min), `useThesisStats` (5min), `useAllPeriods` (5min).

---

## 3. Routes & Navigation

### 3.1 Route Map

**Student** (role: `"student"`):
| Path | Component | File |
|------|-----------|------|
| `/student` | `MyPreThesis` | `pages/student/MyPreThesis.tsx` |
| `/student/topics` | `BrowsePreThesisTopics` | `pages/student/BrowsePreThesisTopics.tsx` |
| `/student/pre-thesis/:id` | `PreThesisDetail` | `pages/student/PreThesisDetail.tsx` |
| `/student/my-thesis` | `MyThesis` | `pages/student/MyThesis.tsx` |

**Instructor** (role: `"instructor"`):
| Path | Component | File |
|------|-----------|------|
| `/instructor/applications` | `InstructorApplications` | `pages/instructor/InstructorApplications.tsx` |
| `/instructor/pre-thesis-students` | `InstructorPreThesisStudents` | `pages/instructor/InstructorPreThesisStudents.tsx` |
| `/instructor/student-theses` | `InstructorStudentTheses` | `pages/instructor/InstructorStudentTheses.tsx` |
| `/instructor/topics` | `InstructorTopics` | `pages/instructor/InstructorTopics.tsx` |
| `/instructor/templates` | `MyTopics` | `pages/instructor/MyTopics.tsx` |
| `/instructor/create-thesis` | `CreateThesis` | `pages/instructor/CreateThesis.tsx` |

**Admin** (role: `"admin"` or `"department"`):
| Path | Component | File |
|------|-----------|------|
| `/admin` | `PreThesisApplications` | `pages/admin/PreThesisApplications.tsx` |
| `/admin/thesis-enrollments` | `ThesisEnrollments` | `pages/admin/ThesisEnrollments.tsx` |
| `/admin/semesters` | `SemesterManagement` | `pages/admin/SemesterManagement.tsx` |
| `/admin/batch-requirements` | `BatchRequirements` | `pages/admin/BatchRequirements.tsx` |
| `/admin/course-enrollments` | `CourseEnrollments` | `pages/admin/CourseEnrollments.tsx` |
| `/admin/verification-discrepancies` | `VerificationDiscrepancies` | `pages/admin/VerificationDiscrepancies.tsx` |

**Shared**: `/thesis/:id/edit` → `EditThesisInfo` (students & instructors).

**Auth**: `/login` → Login, `/auth/callback` → AuthCallback (OAuth).

**Default redirect** (`/`): student→`/student`, instructor→`/instructor/applications`, admin→`/admin`.

### 3.2 Sidebar Navigation (`src/components/common/Sidebar.tsx`)

| Role | Icon | Label | Path |
|------|------|-------|------|
| Student | Search | Pre-Thesis Topics | `/student/topics` |
| Student | FileText | Pre-Thesis Applications | `/student` |
| Student | FileEdit | My Thesis | `/student/my-thesis` |
| Instructor | ClipboardList | Pre-Thesis Applications | `/instructor/applications` |
| Instructor | FileText | Student Pre-Theses | `/instructor/pre-thesis-students` |
| Instructor | Users | Student Theses | `/instructor/student-theses` |
| Instructor | FilePlus | Create Thesis | `/instructor/create-thesis` |
| Instructor | BookOpen | My Semester Topics | `/instructor/topics` |
| Instructor | BookTemplate | My Topic Templates | `/instructor/templates` |
| Admin | ClipboardList | Pre-Thesis Applications | `/admin` |
| Admin | BookCheck | Thesis Enrollments | `/admin/thesis-enrollments` |
| Admin | Calendar | Periods | `/admin/semesters` |
| Admin | Calculator | Batch Credit Req. | `/admin/batch-requirements` |
| Admin | Database | Course Enrollments | `/admin/course-enrollments` |
| Admin | AlertTriangle | Discrepancies | `/admin/verification-discrepancies` |

Active state: `bg-[#7C2946]/10 text-[#7C2946]`. Inactive: `text-gray-600 hover:bg-gray-100`.

---

## 4. File Structure

```
src/
├── App.tsx                    # Routes, ProtectedRoute, providers
├── main.tsx                   # Entry point
├── index.css                  # Tailwind directives, global focus reset
├── components/
│   ├── common/                # Button, Modal, ConfirmModal, Dropdown, Sidebar, Navbar
│   │                          # Layout, SemesterSelector, StatusBadge, SignatureCanvas
│   │                          # CollapsibleText, ErrorBoundary, CourseTypeSelector
│   ├── student/               # ApplicationModal, RegistrationFormSignatures
│   ├── instructor/            # TopicFormModal, TemplateFormModal, ApplicationReviewModal
│   │                          # InstructorPreThesisCard, PreThesisDetailModal
│   │                          # InstructorThesisCard, ThesisDetailModal
│   │                          # InstructorSignatureModal, ExtraInstructorsForm
│   ├── thesis/                # ThesisStatusBadge, SubmissionList, SubmissionForm
│   │                          # ThesisProgressCard, ThesisDeadlineBanner
│   └── admin/                 # AdminApplicationDetailModal, BatchRequirementDetailModal,
│   │                          # BatchRequirementModal, RevokeModal, ResolveDiscrepancyModal
│   │                          # ExcelUploadModal, FileUploadZone, DiscrepancyCard/Filters/Statistics
├── pages/
│   ├── student/               # MyPreThesis, BrowsePreThesisTopics, PreThesisDetail, MyThesis
│   ├── instructor/            # InstructorApplications, InstructorPreThesisStudents
│   │                          # InstructorStudentTheses, InstructorTopics, MyTopics, CreateThesis
│   ├── admin/                 # PreThesisApplications, ThesisEnrollments, SemesterManagement
│   │                          # BatchRequirements, CourseEnrollments, VerificationDiscrepancies
│   └── common/                # EditThesisInfo
├── contexts/
│   ├── AuthContext.tsx         # JWT auth, role management, auth events
│   ├── PeriodContext.tsx       # Period selection, registration flags (PRIMARY)
│   └── SemesterContext.tsx     # Backward compat alias for PeriodContext
├── services/
│   └── api.ts                 # Axios client + all service objects (~1435 lines)
├── hooks/
│   ├── useApplications.ts     # Pre-thesis application queries & mutations
│   ├── useThesis.ts           # Thesis queries & mutations
│   ├── useTopics.ts           # Topic CRUD hooks
│   ├── useTemplates.ts        # Template CRUD hooks
│   ├── usePeriods.ts          # Period queries
│   ├── useBatchRequirements.ts
│   ├── useThesisEnrollments.ts
│   ├── useCourseEnrollments.ts
│   ├── useVerificationDiscrepancies.ts
│   └── useEnrollmentSocket.ts  # WebSocket hook for batch-processing-complete events
├── types/
│   ├── index.ts               # All main types (~669 lines)
│   └── enrollment.ts          # CourseEnrollment, VerificationDiscrepancy types
└── utils/
    ├── topicAvailability.ts   # getTopicAvailability(topic, period) logic
    ├── studentIdParser.ts     # Parse CSE student IDs (major, program, year)
    └── badges.tsx             # getCourseTypeBadge, getDiscrepancyTypeBadge helpers
```

---

## 5. API Services

### 5.1 applicationService

```typescript
// Student
getByStudent(periodId?): PreThesisApplication[]
create({ topicId, motivationLetter? }): PreThesisApplication
withdraw(id): void
getDetail(id): PreThesisApplication              // includes submissions
submitDeliverable(appId, FormData): PreThesisSubmission
deleteSubmission(appId, submissionId): void
downloadSubmissionFile(submissionId): Blob

// Instructor
getInstructorApplications(filters?): PaginatedResponse<PreThesisApplication>
getPendingReviews(periodId?): PreThesisApplication[]
getInstructorPreThesisStudents(periodId?): PreThesisApplication[]
updateStatus(appId, status, comment?): PreThesisApplication

// Admin
getAll(filters?): PaginatedResponse<PreThesisApplication>
revoke(id, comment?): PreThesisApplication
delete(id): void
```

### 5.2 thesisService

```typescript
create(data): Thesis
getByStudent(periodId?): Thesis
getById(id): Thesis
getInstructorStudents(periodId?): Thesis[]
getAll(filters?): PaginatedResponse<Thesis>
getStats(periodId): ThesisStats
updateThesisInfo(id, data): Thesis
updateStudentContact(id, data): Thesis
uploadReport(thesisId, phase, file): ThesisSubmission
addRepository(thesisId, phase, data): ThesisSubmission
deleteSubmission(thesisId, submissionId): void
downloadFile(submissionId): Blob
markCompleted(thesisId): Thesis
```

### 5.3 registrationFormService

```typescript
getSignatureStatus(thesisId): RegistrationFormSignatureStatus
uploadStudentSignature(thesisId, blob): void
uploadInstructorSignature(thesisId, blob): void
deleteStudentSignature(thesisId): void
deleteInstructorSignature(thesisId): void
downloadFormWithoutSignatures(thesisId): Blob
downloadFormWithSignatures(thesisId): Blob
```

### 5.4 Other Services

```typescript
// topicService
getAll(filters?), getById(id), create(data), update(id, data), delete(id)
getByInstructor(periodId?)

// templateService
getAll(includeInactive?), getById(id), create(data), update(id, data), delete(id), clone(id, data)

// periodService
getAll(status?), getCurrent(), create(data), update(id, data)
transition(id, targetStatus), getStats(id)

// batchRequirementService
getAll(filters?), getById(id), create(data), update(id, data), delete(id), lookup(params)

// courseEnrollmentService
getBatches(periodId, courseType), getEnrollments(periodId, courseType, batchId?)
uploadExcel(periodId, courseType, file), reprocessBatch(batchId)

// thesisEnrollmentService
getAll(filters?), getByThesis(thesisId), verify(id, data), revoke(id, comment?)

// verificationDiscrepancyService
getAll(filters?), getStatistics(periodId?), resolve(id, resolution), ignore(id)
```

---

## 6. Key Types

### Core Enums
```typescript
type UserRole = "student" | "instructor" | "admin"
type PeriodStatus = "PLANNING" | "REGISTRATION" | "REVIEW" | "VERIFICATION" | "EXECUTION" | "ARCHIVED"
type RegistrationStatus = "PENDING_INSTRUCTOR_REVIEW" | "INSTRUCTOR_ACCEPTED" | "INSTRUCTOR_DENIED"
  | "VERIFIED" | "INVALID_CREDITS" | "NOT_ENROLLED_EDUSOFT" | "ADMIN_REVOKED"
type ThesisStatus = "IN_PROGRESS" | "PHASE1_SUBMITTED" | "PHASE2_SUBMITTED" | "COMPLETED"
type SubmissionType = "REPORT" | "REPOSITORY"
type TopicType = "DCLV" | "DACN" | "DAMHKTMT" | "LVTN" | "DATN"
type TopicStatus = "ACTIVE" | "INACTIVE" | "FULL"
type CourseType = "PRE_THESIS" | "THESIS"
```

### Key Interfaces (abbreviated)
```typescript
interface Period {
  id, code, name, academicYear, status: PeriodStatus, isCurrent: boolean
  planningStartDate?, registrationStartDate?, registrationEndDate?, reviewDeadline?
  verificationDate?, phase1Deadline?, phase2Deadline?, maxApplicationsPerStudent
}

interface PreThesisApplication {
  id, studentId, topicId, periodId, status: RegistrationStatus
  motivationLetter?, instructorComment?, adminComment?
  student?: User, topic?: PreThesisTopic, submissions?: PreThesisSubmission[]
}

interface Thesis {
  id, periodId, instructorId, thesisTitle, goals?, agreedRequirements?, status: ThesisStatus
  student1Id, student1UserId, student1Name, student1PersonalEmail?, student1Phone?
  student2Id?, student2UserId?, student2Name?, student2PersonalEmail?, student2Phone?
  submissions?: ThesisSubmission[], instructor?: User, period?: Period
}

interface PreThesisSubmission | ThesisSubmission {
  id, type: SubmissionType, phase: 1 | 2
  fileName?, filePath?, fileSize?, mimeType?           // REPORT
  repositoryUrl?, repositoryName?, description?        // REPOSITORY
  submittedAt: Date
}

interface PreThesisTopic {
  id, topicCode, title, description, topicType: TopicType, status: TopicStatus
  maxStudents, currentStudents, programTypes: string[], prerequisites?
  references?: TopicReference[], extraInstructors?: ExtraInstructor[]
  instructorId, instructor: TopicInstructor, periodId?, periodRef?
}
```

Full types in `src/types/index.ts` (~669 lines) and `src/types/enrollment.ts`.

---

## 7. Development Workflow

### Adding New Features

1. Define types in `src/types/index.ts`
2. Add API methods in `src/services/api.ts`
3. Create React Query hooks in `src/hooks/`
4. Build components in appropriate `src/components/` subfolder
5. Create page in `src/pages/`
6. Add route in `App.tsx` with `ProtectedRoute`
7. Add sidebar nav item in `Sidebar.tsx` if needed
8. **Update this CLAUDE.md**

### Key Conventions

- **Period selector**: Global in Navbar only. Pages read `usePeriod().currentPeriod`
- **Role normalization**: All roles lowercase (`"student"`, `"instructor"`, `"admin"`)
- **Pagination**: Default `limit: 100` in API, client-side pagination (10 rows/page) for tables
- **File downloads**: `responseType: "blob"` → create blob URL → anchor click → revoke
- **Modals**: All forms in modals (not separate pages). Use `<Modal>` from common/
- **Toasts**: Success in service methods, errors in axios interceptor. No duplicate toasts
- **Query invalidation**: Broad key matching. Updating one entity busts all related caches
- **Focus states**: `focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]`
- **Global focus override**: `index.css` disables all focus outlines globally (custom ring-based approach)

### Topic Availability Logic

```typescript
// src/utils/topicAvailability.ts
const { canApply, effectiveStatus, unavailabilityReason } = getTopicAvailability(topic, period);
// effectiveStatus: 'AVAILABLE' | 'FULL' | 'INACTIVE' | 'SEMESTER_CLOSED'
```

### Student ID Parser

```typescript
// src/utils/studentIdParser.ts
parseStudentId("ITCSIU22001") → { major: "Computer Science", program: "Regular", year: "22" }
```

---

**Last Updated**: March 4, 2026
