# Client CLAUDE.md - Thesis Registration System Frontend

> **🚨 CRITICAL RULE: ALWAYS UPDATE THIS FILE WHEN MAKING CHANGES 🚨**
>
> **You MUST update this CLAUDE.md file whenever you:**
>
> - Add, modify, or remove features or UI components
> - Change data models, types, or interfaces
> - Update API integration or service methods
> - Modify routing, navigation, or page structure
> - Change state management patterns or context logic
> - Update styling patterns or design system
> - Add new hooks, utilities, or helper functions
>
> **Failure to update this file makes it harder for future AI agents (including yourself in future sessions) to understand the system architecture.**

## Problem-Solving Approach

- **NO TEMPORARY FIXES**: Do not provide temporary or quick fixes just to make something work. Always understand the root cause of the problem first.
- Before implementing a solution, explain the problem and proposed solution, then ask for confirmation.
- Provide robust, production-ready solutions that follow best practices.
- If multiple approaches exist, present them with pros/cons and let the user choose.

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture & Patterns](#architecture--patterns)
3. [Data Models & Types](#data-models--types)
4. [Key Features](#key-features)
5. [UI/UX Guidelines](#uiux-guidelines)
6. [Development Workflow](#development-workflow)

---

## System Overview

A React-based frontend for the CSE-HCMIU specific thesis registration management system with three main user roles and phases:

### User Roles & Application Phases

- **Student**: Browse topics, apply with thesis project details, track applications, submit thesis deliverables
- **Instructor**: Create topics/templates with co-advisors support, review applications, manage student supervision
- **Admin**: Manage semesters with thesis deadlines, verify registrations, oversee system

**Lifecycle**: Registration → Review → Verification → Execution (thesis work with Phase 1/2 deadlines)

### Tech Stack

- **Framework**: React 18 with TypeScript
- **Data Management**: React Query for API caching and state management
- **Styling**: Tailwind CSS with custom theme (#7C2946)
- **Icons**: Lucide React (strokeWidth={1.5})
- **Routing**: React Router v6
- **Build Tool**: Vite

---

## Architecture & Patterns

### Event-Driven Context Communication

Contexts communicate through custom DOM events to maintain loose coupling:

```typescript
// AuthContext dispatches events
window.dispatchEvent(new CustomEvent("auth-login"));
window.dispatchEvent(new CustomEvent("auth-logout"));

// SemesterContext listens to events
useEffect(() => {
  const handleAuthChange = () => refetchSemesters();
  window.addEventListener("auth-login", handleAuthChange);
  return () => window.removeEventListener("auth-login", handleAuthChange);
}, []);
```

**Benefits**: Decoupled architecture, contexts don't need direct references to each other.

### React Query for Data Management

All API interactions use React Query for efficient caching:

```typescript
const { data, isLoading, error } = useQuery({
  queryKey: ["resource", id, filters],
  queryFn: () => apiService.getResource(id, filters),
  enabled: !!prerequisite,
});
```

**Cache Keys Structure**:

- `['topics', { semesterId }]` - Topics for semester
- `['applications', semesterId]` - Student applications
- `['thesis', registrationId]` - Thesis by registration
- `['instructor-students']` - Students under instructor
- `['batch-requirements', filters]` - Batch requirements with optional filters
- `['batch-requirement', id]` - Single batch requirement by ID
- `['batch-requirement-lookup', params]` - Lookup batch requirement by year/major

### Topic Availability System

**Critical Architecture**: Topic availability depends on TWO independent statuses:

1. **Topic Status** (`ACTIVE/INACTIVE/FULL`) - stored in database
2. **Semester Status** (`PLANNING/REGISTRATION/REVIEW/VERIFICATION/COMPLETED`)

**File**: `src/utils/topicAvailability.ts` - Single source of truth for availability logic

```typescript
const availability = getTopicAvailability(topic, semester, isRegistrationOpen);
// Returns: { canApply, effectiveStatus, unavailabilityReason }
```

**Effective Status Types**:

- `AVAILABLE` (green) - Can apply
- `FULL` (red) - No slots left
- `INACTIVE` (gray) - Topic disabled
- `SEMESTER_CLOSED` (orange) - Semester completed or not in registration

### Context Architecture

**AuthContext**: User authentication, JWT management, dispatches auth events  
**SemesterContext**: Current semester management, listens to auth events  
**Notifications**: Handled directly in API service layer using `react-hot-toast`

**Note**: The system does NOT use a NotificationContext. All notifications are handled in the API service layer with `toast.success()` and `toast.error()` calls. This pattern keeps notification logic centralized and reduces complexity in React components.

---

## Data Models & Types

All TypeScript types in `client/src/types/` match server Prisma schema.

### Core Models

#### ThesisTopic

```typescript
{
  id: string;
  topicCode: string;               // e.g., "HK251-DCLV-010"
  topicType: 'GD1-DCLV' | 'GD1-ĐACN' | 'GD1-ĐAMHKTMT' | 'LVTN' | 'ĐATN';
  titleVn: string;
  titleEn?: string;

  // Instructor + Co-advisors
  instructorId: string;
  instructorName: string;
  instructorEmail: string;
  extraInstructors?: ExtraInstructor[];  // Co-advisors, external advisors

  // Configuration
  status: 'ACTIVE' | 'INACTIVE' | 'FULL';
  programTypes: ('CQ' | 'CN' | 'B2' | 'SN' | 'VLVH' | 'TX')[];
  maxStudents: number;
  currentStudents: number;

  // Content
  description: string;
  phase1Requirements?: string;
  phase2Requirements?: string;
  prerequisites?: string;
  references?: TopicReference[];
}
```

#### ExtraInstructor (Co-advisors)

```typescript
{
  name: string;                    // Required
  title?: string;                  // ThS., TS., PGS., Dr.
  email?: string;

  // Type determined by fields present:
  company?: string;                // → Industry Advisor
  position?: string;
  university?: string;             // → External University Advisor
  department?: string;
  // Neither → Internal Co-Advisor
}
```

#### ThesisApplication (Enhanced with Project Details)

```typescript
{
  id: string;
  studentId: string;
  topicId: string;
  status: 'PENDING_INSTRUCTOR_REVIEW' | 'INSTRUCTOR_ACCEPTED' | 'INSTRUCTOR_DENIED'
        | 'VERIFIED' | 'INVALID_CREDITS' | 'NOT_ENROLLED_EDUSOFT' | 'ADMIN_REVOKED';

  // Thesis Project Details (NEW)
  thesisTitle?: string;            // Specific project title
  thesisGoals?: string;            // Goals & objectives
  thesisRequirements?: string;     // Agreed deliverables
  teamMember2Id?: string;          // Partner for group work
  teamMember2Name?: string;

  // Traditional fields
  creditsClaimed?: number;
  creditsVerified?: number;
  motivationLetter?: string;
  instructorComment?: string;
  adminComment?: string;
}
```

#### Thesis & Execution

```typescript
Thesis {
  id: string;
  registrationId: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

  // Project details (from application)
  thesisTitle?: string;
  goals?: string;
  agreedRequirements?: string;
  teamMemberId?: string;
  teamMemberName?: string;

  submissions?: ThesisSubmission[];
}

ThesisSubmission {
  id: string;
  thesisId: string;
  phase: 'PHASE_1' | 'PHASE_2';
  fileUrl: string;
  fileName: string;
  submittedAt: Date;
}

Semester {
  // ...existing fields...
  phase1Deadline?: Date;           // Preliminary report deadline
  phase2Deadline?: Date;           // Final report deadline
}

BatchRequirement {
  id: string;
  batchYear: number;               // Academic year (e.g., 2022, 2023)
  major: string;                   // IT, CS, DS
  program: string;                 // CQ, CN, B2, SN, VLVH, TX
  totalRequiredCredits: number;    // Total credits needed for graduation
  thesisCourseCredits?: number;    // Credits from thesis-related courses
  minimumPercentage?: number;      // Minimum percentage of non-thesis credits
  curriculumVersion?: string;      // Curriculum version identifier
  notes?: string;                  // Additional notes
  createdBy: string;               // Admin who created the requirement
  createdAt: Date;
  updatedAt: Date;
}
```

---

## Key Features

### 1. Authentication & Authorization

- JWT-based with role-based access (STUDENT/INSTRUCTOR/ADMIN)
- OAuth support (Google), persistent sessions
- Student ID validation for CSE majors only (IT, CS, DS)
- Protected routes with automatic redirect

### 2. Topic Management

#### Topic Browser (Student)

- **Card-based layout** with left accent border (#7C2946), status badges
- Filter by type, department, program; search by title/instructor
- **Effective availability** based on both topic and semester status
- Apply with thesis project details (title, goals, requirements, team member)

#### Instructor Topics

- Same card design as student view for consistency
- Create topics from templates or scratch
- **Extra instructors support** (internal co-advisors, industry advisors, external university advisors)
- Edit/delete only in PLANNING phase

#### Topic Templates

- Reusable templates without semester-specific data
- Use templates across multiple semesters
- Template usage statistics

### 3. Enhanced Application Flow

#### Student Application Process

- Discusses specific thesis project with instructor OUTSIDE system
- Application form requires:
  - **Thesis Project Title** (required) - Specific project, not broad topic
  - **Goals & Objectives** (required)
  - **Requirements** (optional) - Agreed deliverables
  - **Team Member** (optional) - For group work
  - Credits + Motivation (optional)

#### Instructor Review

- Reviews actual agreed-upon projects, not just motivation
- See thesis project details, team members
- Accept/deny with comments

#### Admin Verification

- Upload EDUSoft data for batch verification
- Export to Excel, search/filter registrations
- Auto-creates Thesis when status becomes VERIFIED

### 4. Thesis Execution Module

#### Student Thesis Page (`MyThesis.tsx`)

- View thesis details (project title, goals, requirements, team member)
- See semester deadlines with countdown timers
- Upload Phase 1 (preliminary) and Phase 2 (final) reports
- **Deadline enforcement**: Cannot submit after deadline
- **Digital signature support** for registration forms
- Download registration forms with/without signatures
- Submission history with download links

#### File Upload Rules

- PDF or DOCX files only, max 50MB
- Must submit Phase 1 before Phase 2
- Cannot submit after deadline passes

#### Components

- `ThesisStatusCard` - Status and project overview
- `DeadlineCard` - Deadline with countdown and status
- `SubmissionUpload` - File upload zones
- `SubmissionHistory` - Past submissions table

### 5. Dashboard Pages

#### Student Dashboard

- Application statistics, registration status
- **Thesis progress card** if registration verified
- Quick links to browse topics, view thesis

#### Instructor Dashboard

- Topic statistics, quick actions
- Create topics, review applications
- (Future: View student theses)

#### Admin Dashboard

- Registration management interface
- Search, filter, export functionality
- Upload EDUSoft verification data
- **Batch requirements management** - Configure credit requirements by batch year and major

### 6. Digital Signature for Registration Forms ✨

#### Overview

Students and instructors can digitally sign thesis registration forms using a canvas-based signature drawing tool. Signatures are stored securely and embedded into downloadable DOCX documents.

#### Features

- **Canvas-based signature drawing** using `react-signature-canvas` library
- Mouse and touchpad support for signature input
- **PNG signature storage** in MinIO object storage
- **Separate workflows** for student and instructor signatures
- **Download options**: Unsigned form or signed form with available signatures
- **Re-signing capability**: Delete and re-upload signatures
- **Signature status tracking**: Visual indicators for signed/unsigned state

#### Components

- `SignatureCanvas.tsx` - Reusable canvas component with clear/undo functionality
  - Exposes `isEmpty()`, `clear()`, `toDataURL()`, `toBlob()` methods via ref
  - 600x200px default canvas size
  - Clear button with rotation icon
  - Helper text for user guidance

- `RegistrationFormSignatures.tsx` - Main signature management UI
  - Displays signature status (student signed, instructor signed, both signed)
  - Signature upload/delete/re-sign actions
  - Download buttons (unsigned form, signed form)
  - Permission-based UI (students can only sign their own forms)
  - Integration with React Query for caching

#### API Integration

Service: `registrationFormService` in `src/services/api.ts`

```typescript
// Upload signatures
registrationFormService.uploadStudentSignature(registrationId, signatureBlob)
registrationFormService.uploadInstructorSignature(registrationId, signatureBlob)

// Get signature status
registrationFormService.getSignatureStatus(registrationId)

// Download forms
registrationFormService.downloadFormWithoutSignatures(registrationId)
registrationFormService.downloadFormWithSignatures(registrationId)

// Delete signatures
registrationFormService.deleteStudentSignature(registrationId)
registrationFormService.deleteInstructorSignature(registrationId)
```

#### User Flow

1. **Student**: Once application is INSTRUCTOR_ACCEPTED or VERIFIED
   - Navigate to MyThesis page
   - See "Registration Form & Signatures" card
   - Click "Add Your Signature" button
   - Draw signature using mouse/touchpad
   - Save signature (uploads PNG to server)
   - Download signed form when ready

2. **Instructor**: (Future implementation - similar flow for instructor signatures)

3. **Download Options**:
   - **Unsigned Form**: Base DOCX without any signatures (for hard copy submission)
   - **Signed Form**: DOCX with embedded PNG signatures (generated on-demand)

#### Technical Details

- **Library**: `react-signature-canvas` v3.0.6+ with TypeScript types
- **Image Format**: PNG (2MB max size)
- **Storage**: MinIO bucket `registration-forms/{registrationId}/signatures/`
- **Document Generation**: Server-side DOCX generation with embedded signatures
- **Caching**: React Query cache invalidation on signature upload/delete

#### Signature Status States

```typescript
interface RegistrationFormSignatureStatus {
  studentSigned: boolean;
  instructorSigned: boolean;
  studentSignedAt?: Date;
  instructorSignedAt?: Date;
  bothSigned: boolean;
}
```

### 7. Batch Requirements Module

#### Overview

Manages credit requirements for different student batches based on their academic year, major (IT/CS/DS). Used during application verification to validate student eligibility.

#### Features

- **CRUD Operations**: Create, read, update, delete batch requirements
- **Lookup System**: Find requirements by batch year and major
- **Filtering**: Filter requirements by various criteria
- **Validation**: Ensure students meet minimum credit requirements for thesis registration
- **Table View**: Clean table interface without statistics dashboard

#### API Integration

- `batchRequirementService.getAll(filters?)` - Fetch all batch requirements with optional filtering
- `batchRequirementService.getById(id)` - Get single batch requirement
- `batchRequirementService.lookup(params)` - Lookup by year/major
- `batchRequirementService.create(data)` - Create new requirement
- `batchRequirementService.update(id, data)` - Update existing requirement
- `batchRequirementService.delete(id)` - Delete requirement

#### Hooks

- `useBatchRequirements(filters?)` - Fetch filtered batch requirements
- `useBatchRequirement(id)` - Fetch single batch requirement
- `useBatchRequirementLookup(params)` - Lookup requirement by criteria
- `useCreateBatchRequirement()` - Create mutation hook
- `useUpdateBatchRequirement()` - Update mutation hook
- `useDeleteBatchRequirement()` - Delete mutation hook

---

## UI/UX Guidelines

### Theme & Branding

- **Primary Color**: #7C2946 (plum red)
- **Branding**: School of Computer Science and Engineering - HCMIU
- **System Scope**: CSE-HCMIU specific for CSE majors only
- **Focus States**: DISABLED globally via `index.css`

### Icon Standards

All icons use `strokeWidth={1.5}` for professional appearance:

```tsx
<IconName className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
```

**Common Sizes**: `h-3 w-3`, `h-3.5 w-3.5`, `h-4 w-4`, `h-12 w-12`

### Button Standards

**ALL buttons must follow**: `text-sm font-normal` (no exceptions)

```tsx
// Using Button component (already has correct styles)
<Button>Submit</Button>

// Custom inline button (must specify)
<button className="px-4 py-2 text-sm font-normal text-[#7C2946] border rounded-md">
  Custom Action
</button>
```

### Statistics Display Pattern

Centered cards with large gray numbers and colored labels:

```tsx
<div className="grid grid-cols-3 gap-4">
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">
      {value}
    </div>
    <div className="text-sm text-green-600">Active</div>
  </div>
</div>
```

**Key Rule**: Numbers are ALWAYS gray. Color only on labels.

### Layout Patterns

#### Page Structure

```tsx
<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
  {/* NO PAGE TITLE - sidebar indicates current page */}

  <div className="flex items-center justify-between mb-6">
    <SemesterSelector />
    <div className="flex space-x-3">
      <Button>Action</Button>
    </div>
  </div>

  {/* Statistics cards */}
  <div className="grid grid-cols-3 gap-4 mb-6">...</div>

  {/* Main Content */}
  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
    {/* Content */}
  </div>
</div>
```

#### Card Layout for Lists

```tsx
<div className="space-y-4">
  {items.map((item) => (
    <div className="bg-white rounded-lg border border-gray-200 border-l-4 border-l-[#7C2946] p-6 hover:shadow-md transition-shadow">
      {/* Card content */}
    </div>
  ))}
</div>
```

### Component Standards

#### Navigation

- **Sidebar**: Fixed position, always visible (width: 224px, `ml-56` on content)
- **No page titles**: Sidebar already indicates current page
- **Clean logout button**: Centered with proper contrast (`bg-gray-100 hover:bg-gray-200`)

#### Dropdowns

**Always use custom Dropdown component** - Never native `<select>` (inconsistent styling)

#### Forms

- **Application Modal**: Blue-highlighted section for thesis project details
- **Extra Instructors Form**: Reusable component with dynamic field rendering
- **Template Selection**: Dropdown to pre-fill forms from existing templates

---

## Development Workflow

### File Structure

```
src/
├── components/
│   ├── common/          # Reusable UI (Button, Dropdown, Sidebar, SignatureCanvas)
│   ├── topics/          # Topic components (DetailModal, FormModal)
│   ├── thesis/          # Thesis components (StatusCard, SubmissionUpload)
│   ├── student/         # Student-specific (ApplicationModal, RegistrationFormSignatures)
│   └── instructor/      # Instructor-specific (ExtraInstructorsForm)
├── contexts/            # Auth, Semester, Notification contexts
├── pages/               # Page components (admin/, instructor/, student/)
├── services/            # API services (auth, topics, applications, thesis)
├── types/               # TypeScript definitions
├── utils/               # Utilities (topicAvailability.ts)
└── hooks/               # React Query hooks
    ├── useApplications.ts   # Application management hooks
    ├── useBatchRequirements.ts  # Batch requirements hooks
    ├── usePeriods.ts        # Period/semester management
    ├── useTemplates.ts      # Topic template hooks
    ├── useThesis.ts         # Thesis execution hooks
    └── useTopics.ts         # Topic management hooks
```

### Adding New Features

1. **Define Types**: Add interfaces in `src/types/`
2. **Create API Service**: Add methods in `src/services/`
3. **Build Components**: Create in appropriate `src/components/` folder
4. **Create Page**: Add to `src/pages/`
5. **Add Route**: Register in `App.tsx`
6. **Update Navigation**: Add to sidebar if needed
7. **Update CLAUDE.md**: Document the feature

### Critical Development Rules

**Before Changes**:

1. Read this CLAUDE.md to understand current architecture
2. Check existing patterns and components
3. Follow established UI/UX guidelines
4. Ensure TypeScript types match backend

**After Changes**:

1. **Update this CLAUDE.md file** with changes
2. Run `npx tsc --noEmit` for type checking
3. Test across all user roles
4. Verify semester switching behavior
5. Check mobile responsiveness

### Commands

```bash
npm run dev          # Development server
npm run build        # Production build
npx tsc --noEmit     # Type checking
npm run lint         # Linting
```

---

**System Status**: Production-ready with thesis execution, batch requirements management, and digital signature support
**Last Updated**: January 22, 2026
