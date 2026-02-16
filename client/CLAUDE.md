# Client CLAUDE.md - Thesis Registration System Frontend

> **CRITICAL: ALWAYS UPDATE THIS FILE WHEN MAKING CHANGES**
>
> Update this file when you: add/modify features, change types/interfaces, update API integration, modify routing/navigation, change styling patterns, or add hooks/utilities.

---

## Quick Reference

| Item | Details |
|------|---------|
| **Primary Color** | `#7C2946` (plum red) |
| **Framework** | React 18 + TypeScript + Vite |
| **Styling** | Tailwind CSS, icons: Lucide React (`strokeWidth={1.5}`) |
| **Data** | React Query for caching, `react-hot-toast` for notifications |
| **Routing** | React Router v6 |

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture & Patterns](#architecture--patterns)
3. [Routes & Navigation](#routes--navigation)
4. [Key Features by Module](#key-features-by-module)
5. [UI/UX Guidelines](#uiux-guidelines)
6. [File Structure](#file-structure)
7. [API Services & Hooks](#api-services--hooks)
8. [Development Workflow](#development-workflow)

---

## System Overview

A React-based frontend for CSE-HCMIU thesis registration management with **two separate workflows**:

### Pre-Thesis Workflow (Student-Initiated)
```
Student browses topics → Applies with motivation letter → Instructor reviews →
Admin verifies → Student submits Phase 1/2 deliverables
```

### Thesis Workflow (Instructor-Initiated)
```
Instructor creates thesis → Assigns students → Admin verifies enrollment →
Students submit deliverables → Digital signatures → Completion
```

### User Roles

| Role | Key Actions |
|------|-------------|
| **Student** | Browse topics, apply, submit deliverables, sign forms |
| **Instructor** | Create topics/templates, review applications, manage students, sign forms |
| **Admin** | Manage periods, verify enrollments, configure batch requirements |

---

## Architecture & Patterns

### Context Architecture

| Context | Purpose |
|---------|---------|
| `AuthContext` | JWT auth, role management, dispatches `auth-login`/`auth-logout` events |
| `PeriodContext` | Current period management, listens to auth events |

**Note**: Notifications use `react-hot-toast` directly in API service layer (no NotificationContext).

### React Query Cache Keys

```typescript
// Core keys
['topics', { periodId }]              // Topics for period
['my-applications', periodId]         // Student's applications
['instructor-applications', filters]  // Instructor's pending reviews
['instructor-pre-thesis-students', periodId]  // Pre-thesis students
['thesis', thesisId]                  // Single thesis
['batch-requirements', filters]       // Batch requirements
```

### Topic Availability Logic

**File**: `src/utils/topicAvailability.ts`

```typescript
const { canApply, effectiveStatus, unavailabilityReason } = getTopicAvailability(topic, period);
// effectiveStatus: 'AVAILABLE' | 'FULL' | 'INACTIVE' | 'SEMESTER_CLOSED'
```

---

## Routes & Navigation

### Student Routes
| Path | Component | Description |
|------|-----------|-------------|
| `/student` | `MyPreThesis` | Pre-thesis applications dashboard |
| `/student/topics` | `BrowsePreThesisTopics` | Browse available topics |
| `/student/pre-thesis/:id` | `PreThesisDetail` | Application detail with submissions |
| `/student/my-thesis` | `MyThesis` | Thesis execution page |

### Instructor Routes
| Path | Component | Description |
|------|-----------|-------------|
| `/instructor/applications` | `InstructorApplications` | Review pending applications |
| `/instructor/pre-thesis-students` | `InstructorPreThesisStudents` | Pre-thesis student tracking |
| `/instructor/student-theses` | `InstructorStudentTheses` | Thesis student tracking |
| `/instructor/topics` | `InstructorTopics` | Manage period topics |
| `/instructor/templates` | `MyTopics` | Manage topic templates |
| `/instructor/create-thesis` | `CreateThesis` | Create new thesis |

### Admin Routes
| Path | Component | Description |
|------|-----------|-------------|
| `/admin` | `AdminDashboard` | Pre-thesis applications management |
| `/admin/thesis-enrollments` | `ThesisEnrollments` | Thesis enrollment verification |
| `/admin/semesters` | `SemesterManagement` | Period lifecycle management |
| `/admin/batch-requirements` | `BatchRequirements` | Credit requirements config |
| `/admin/course-enrollments` | `CourseEnrollments` | EDUSoft data upload |
| `/admin/verification-discrepancies` | `VerificationDiscrepancies` | View verification issues |

### Shared Routes
| Path | Component | Description |
|------|-----------|-------------|
| `/thesis/:id/edit` | `EditThesisInfo` | Edit thesis info (students & instructors) |

---

## Key Features by Module

### 1. Pre-Thesis Applications

**Student Flow**:
- Browse topics → Apply with optional motivation letter
- View application status on `MyPreThesis` page
- Once accepted/verified: Submit Phase 1/2 deliverables on `PreThesisDetail` page

**Instructor Flow**:
- Review applications on `InstructorApplications` page
- Accept/deny with comments
- Track pre-thesis students on `InstructorPreThesisStudents` page

**Submission Types**: `REPORT` (PDF/DOCX, max 50MB) or `REPOSITORY` (GitHub link)

### 2. Thesis Execution

**Features**:
- Instructor creates thesis with student assignments
- Students/instructors edit thesis info on shared `EditThesisInfo` page
- Phase 1/2 submission tracking with deadline enforcement
- Digital signature workflow for registration forms

**Signature Flow**:
1. Student 1 signs → Student 2 signs (if team) → Instructor signs
2. Download unsigned or signed DOCX form

### 3. Instructor Student Tracking

**Two Pages**:

| Page | Purpose | Route |
|------|---------|-------|
| `InstructorPreThesisStudents` | Pre-thesis progress (no signatures) | `/instructor/pre-thesis-students` |
| `InstructorStudentTheses` | Thesis progress + signatures | `/instructor/student-theses` |

**Common Features**:
- Statistics cards for filtering (Total, Accepted/Verified, Phase 1/2 Done)
- Deadline warning system (green=submitted, amber=urgent, red=overdue)
- Download submissions, view details

### 4. Admin Verification

- Upload EDUSoft Excel files for batch verification
- Separate verification for PRE_THESIS and THESIS courses
- Configure batch credit requirements by year/major

---

## UI/UX Guidelines

### Color Semantics

| Color | Usage | Classes |
|-------|-------|---------|
| **Primary (#7C2946)** | Buttons, links, accents | `bg-[#7C2946]`, `text-[#7C2946]` |
| **Amber** | Informational sections | `bg-amber-50 border-amber-200` |
| **Blue** | Status badges only | `bg-blue-100 text-blue-800` |
| **Green** | Success, completed | `bg-green-100 text-green-800` |
| **Red** | Errors, warnings | `bg-red-50 text-red-600` |

### Icon Standards
```tsx
<IconName className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
// Common sizes: h-3, h-3.5, h-4, h-12
```

### Card Styling (Shadow-First)

```tsx
// Standard card
<div className="bg-white rounded-lg shadow-sm p-6">...</div>

// Card with accent
<div className="bg-white rounded-lg shadow-sm border-l-4 border-l-[#7C2946] p-6">...</div>

// Interactive card
<div className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow p-6">...</div>
```

**Key Rules**:
- Use `shadow-sm` instead of `border border-gray-200` for cards on gray-50 background
- Use `border-gray-100` for internal dividers
- Keep borders for form inputs

### Statistics Cards Pattern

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

**Rules**:
- Numbers: `text-2xl font-semibold text-gray-900 tabular-nums`
- Labels: `text-xs mt-1` with semantic colors
- Selected: Colored background (no borders/rings)
- Padding: `p-4` (not p-6)

### Focus States

```tsx
// Correct
focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]

// NEVER use focus:border-transparent
```

### Global Period Selector

The `SemesterSelector` is rendered **once** in the `Navbar` (top bar, right side) for all logged-in users. It uses the `variant="navbar"` and `dropdownAlign="right"` props for dark-theme styling. **Do NOT add SemesterSelector to individual pages** — all pages read from `PeriodContext` which is updated globally by the navbar selector.

### Page Layout Template

```tsx
<div className="space-y-4">
  {/* Header (no SemesterSelector — it's in the Navbar) */}
  <div className="flex justify-end items-center">
    <Button>Action</Button>
  </div>

  {/* Statistics cards */}
  <div className="grid grid-cols-5 gap-4">...</div>

  {/* Content */}
  <div className="bg-white rounded-lg shadow-sm p-4">...</div>
</div>
```

---

## File Structure

```
src/
├── components/
│   ├── common/           # Button, Dropdown, Modal, Sidebar, SignatureCanvas, CollapsibleText
│   ├── topics/           # TopicDetailModal, TopicCard
│   ├── student/          # ApplicationModal, RegistrationFormSignatures
│   └── instructor/
│       ├── InstructorPreThesisCard.tsx    # Pre-thesis student card
│       ├── PreThesisDetailModal.tsx       # Pre-thesis detail modal
│       ├── InstructorThesisCard.tsx       # Thesis student card
│       ├── ThesisDetailModal.tsx          # Thesis detail modal
│       ├── InstructorSignatureModal.tsx   # Signature workflow
│       ├── ApplicationReviewModal.tsx     # Review applications
│       ├── TopicFormModal.tsx             # Create/edit topics
│       └── TemplateFormModal.tsx          # Create/edit templates
├── contexts/             # AuthContext, PeriodContext
├── pages/
│   ├── admin/            # AdminDashboard, ThesisEnrollments, BatchRequirements, etc.
│   ├── instructor/       # InstructorApplications, InstructorPreThesisStudents, etc.
│   ├── student/          # MyPreThesis, PreThesisDetail, MyThesis, BrowsePreThesisTopics
│   └── common/           # EditThesisInfo
├── services/api.ts       # All API service methods
├── hooks/                # React Query hooks
│   ├── useApplications.ts
│   ├── useThesis.ts
│   ├── useTopics.ts
│   ├── useTemplates.ts
│   ├── useBatchRequirements.ts
│   └── usePeriods.ts
├── types/index.ts        # TypeScript interfaces
└── utils/                # topicAvailability.ts, studentIdParser.ts
```

---

## API Services & Hooks

### Application Service (`applicationService`)

```typescript
// Student
getByStudent(periodId?): PreThesisApplication[]
create(data): PreThesisApplication
withdraw(id): void
getDetail(id): PreThesisApplication  // with submissions
submitDeliverable(applicationId, data): PreThesisSubmission
deleteSubmission(applicationId, submissionId): void
downloadSubmissionFile(submissionId): Blob

// Instructor
getInstructorApplications(filters?): PaginatedResponse
getPendingReviews(periodId?): PreThesisApplication[]
getInstructorPreThesisStudents(periodId?): PreThesisApplication[]
updateStatus(applicationId, status, comment?): PreThesisApplication

// Admin
getAll(filters?): PaginatedResponse
revoke(id, comment?): PreThesisApplication
delete(id): void
```

### Thesis Service (`thesisService`)

```typescript
create(data): Thesis
getByStudent(periodId?): Thesis
getById(id): Thesis
getInstructorStudents(periodId?): Thesis[]
updateThesisInfo(id, data): Thesis
submitPhase(thesisId, phase, file): ThesisSubmission
```

### Registration Form Service (`registrationFormService`)

```typescript
getSignatureStatus(thesisId): SignatureStatus
uploadStudentSignature(thesisId, blob): void
uploadInstructorSignature(thesisId, blob): void
deleteStudentSignature(thesisId): void
deleteInstructorSignature(thesisId): void
downloadFormWithoutSignatures(thesisId): Blob
downloadFormWithSignatures(thesisId): Blob
```

### Key Hooks

| Hook | Purpose |
|------|---------|
| `useMyApplications(periodId?)` | Student's applications |
| `useInstructorPreThesisStudents(periodId?)` | Pre-thesis students for instructor |
| `usePendingReviews(periodId?)` | Applications pending review |
| `useUpdateApplicationStatus()` | Accept/deny application |
| `useThesisByStudent(periodId?)` | Student's thesis |
| `useInstructorStudents(periodId?)` | Instructor's thesis students |

---

## Development Workflow

### Before Making Changes

1. Read this CLAUDE.md
2. Check existing patterns in similar components
3. Follow UI/UX guidelines above
4. Ensure types match backend Prisma schema

### After Making Changes

1. **Update this CLAUDE.md**
2. Run `npx tsc --noEmit` for type checking
3. Test across all user roles
4. Verify period switching works correctly

### Commands

```bash
npm run dev          # Development server
npm run build        # Production build
npx tsc --noEmit     # Type checking
npm run lint         # Linting
```

### Adding New Features

1. Define types in `src/types/index.ts`
2. Add API methods in `src/services/api.ts`
3. Create hooks in `src/hooks/`
4. Build components in appropriate folder
5. Create page component
6. Add route in `App.tsx`
7. Update sidebar navigation if needed
8. **Update this CLAUDE.md**

---

## Data Models (Key Types)

### PreThesisApplication

```typescript
{
  id: string;
  studentId: string;
  topicId: string;
  periodId: string;
  status: 'PENDING_INSTRUCTOR_REVIEW' | 'INSTRUCTOR_ACCEPTED' | 'INSTRUCTOR_DENIED'
        | 'VERIFIED' | 'INVALID_CREDITS' | 'NOT_ENROLLED_EDUSOFT' | 'ADMIN_REVOKED';
  motivationLetter?: string;
  instructorComment?: string;
  adminComment?: string;
  submissions?: PreThesisSubmission[];
  student?: User;
  topic?: PreThesisTopic;
}
```

### Thesis

```typescript
{
  id: string;
  periodId: string;
  instructorId: string;
  thesisTitle?: string;
  goals?: string;
  agreedRequirements?: string;
  status: 'IN_PROGRESS' | 'PHASE1_SUBMITTED' | 'PHASE2_SUBMITTED' | 'COMPLETED' | 'DROPPED';

  // Student 1 (required)
  student1Id: string;
  student1UserId: string;  // Display ID like ITCSIU22999
  student1Name: string;
  student1PersonalEmail?: string;
  student1Phone?: string;

  // Student 2 (optional)
  student2Id?: string;
  student2UserId?: string;
  student2Name?: string;
  student2PersonalEmail?: string;
  student2Phone?: string;

  submissions?: ThesisSubmission[];
  instructor?: User;
}
```

### PreThesisSubmission / ThesisSubmission

```typescript
{
  id: string;
  type: 'REPORT' | 'REPOSITORY';
  phase: number;  // 1 or 2
  fileName?: string;
  fileSize?: number;
  repositoryUrl?: string;
  repositoryName?: string;
  submittedAt: Date;
}
```

---

**System Status**: Production-ready
**Last Updated**: February 16, 2026
