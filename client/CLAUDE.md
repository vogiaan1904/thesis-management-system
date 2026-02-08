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
  title: string;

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

#### PreThesisApplication (Simplified)

```typescript
{
  id: string;
  studentId: string;
  topicId: string;
  periodId: string;
  status: 'PENDING_INSTRUCTOR_REVIEW' | 'INSTRUCTOR_ACCEPTED' | 'INSTRUCTOR_DENIED'
        | 'VERIFIED' | 'INVALID_CREDITS' | 'NOT_ENROLLED_EDUSOFT' | 'ADMIN_REVOKED';

  // Supporting documents
  motivationLetter?: string;       // Optional motivation letter

  // Review tracking
  instructorComment?: string;
  adminComment?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  verifiedBy?: string;
  verifiedAt?: Date;

  // Credit tracking
  creditsClaimed?: number;
  creditsVerified?: number;
}
```

**Note**: Pre-thesis applications are simplified - thesis project details (title, goals, requirements, team members) are now only defined when the instructor creates the actual Thesis record.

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

### 3. Pre-Thesis Application Flow (Simplified)

#### Student Application Process

- Student browses available pre-thesis topics
- Applies by selecting a topic with optional motivation letter
- Application form is simple:
  - **Topic selection** (required)
  - **Motivation Letter** (optional)

#### Pre-Thesis Detail Page (`PreThesisDetail.tsx`)

- View full application details (topic, instructor, status)
- See semester deadlines with countdown timers
- Upload Phase 1 (preliminary) and Phase 2 (final) deliverables
- **Submission Types**:
  - **REPORT**: Upload PDF or DOCX file (max 50MB)
  - **REPOSITORY**: Link to GitHub or other code repository
- **Deadline enforcement**: Cannot submit after deadline
- Submission history with download links
- Delete submissions before deadline

#### Instructor Review

- Reviews student applications based on motivation and student profile
- Accept/deny with comments
- Thesis project details are defined later when instructor creates the actual Thesis

#### Admin Verification

- Upload EDUSoft data for batch verification of pre-thesis course enrollment
- Export to Excel, search/filter applications
- Applications transition to VERIFIED status after verification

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
- View student theses (see Student Theses page)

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

2. **Instructor**: Via Student Theses page
   - Navigate to Student Theses page
   - See list of all students with their thesis progress
   - Click "Sign Form" button for students needing signature
   - Draw signature using mouse/touchpad
   - Save signature (uploads PNG to server)
   - Download signed form when both signatures completed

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

### 8. Instructor Student Theses Module ✨

#### Overview

Instructors can view all their students' thesis progress, track submissions, manage digital signatures for registration forms, and monitor deadline compliance.

#### Features

- **Comprehensive Student List** - View all students under supervision with thesis status
- **Progress Tracking** - Monitor Phase 1/2 submission status with deadline countdown
- **Digital Signature Management** - Sign registration forms directly from the interface
- **Submission History** - View all student submissions with download capability
- **Filter & Search** - Filter by signature status, submission phase, completion
- **Statistics Dashboard** - Overview of total students, signatures needed, phase completions

#### Page: `InstructorStudentTheses.tsx`

**Location**: `client/src/pages/instructor/InstructorStudentTheses.tsx`

**Features**:
- List all students with verified registrations
- Real-time signature status tracking
- Phase submission monitoring with deadline alerts
- Direct signature workflow integration
- Thesis detail viewing with full submission history

**Filter Tabs**:
- **All Students** - Complete list of supervised students
- **Needs Signature** - Students with pending instructor signature
- **In Progress** - Theses currently being worked on
- **Phase 1 Submitted** - Preliminary reports submitted
- **Phase 2 Submitted** - Final reports submitted
- **Completed** - All phases completed

**Statistics Cards**:
1. Total Students - Count of all supervised theses
2. Needs Signature - Count of forms awaiting instructor signature
3. Phase 1 Done - Count of Phase 1 completed submissions
4. Phase 2 Done - Count of Phase 2 completed submissions
5. Completed - Count of fully completed theses

#### Components

**InstructorThesisCard** (`client/src/components/instructor/InstructorThesisCard.tsx`)
- Compact card showing student info, project title, deadlines, signature status
- Visual indicators for submission status (checkmarks, alerts, countdowns)
- Quick actions: View Details, Sign Form, Download Form
- Color-coded deadline warnings (green: submitted, amber: urgent, red: overdue)
- Team member display for group projects

**InstructorSignatureModal** (`client/src/components/instructor/InstructorSignatureModal.tsx`)
- Modal for instructor signature workflow
- Reuses `SignatureCanvas` component from student workflow
- Shows thesis and student information
- Displays current signature status (student/instructor)
- Options: Add Signature, Delete & Re-sign, Download
- Download unsigned form for hard copy submission

**ThesisDetailModal** (`client/src/components/instructor/ThesisDetailModal.tsx`)
- Full thesis details modal
- Student information (including team member if applicable)
- Project details (title, goals, requirements)
- Deadline information with formatted dates
- Complete submission history grouped by phase
- Download buttons for each submission
- External repository links

#### API Integration

Service methods used:
```typescript
// Get all students under instructor supervision
thesisService.getInstructorStudents(periodId?, status?)

// Get signature status for each thesis
registrationFormService.getSignatureStatus(registrationId)

// Upload instructor signature
registrationFormService.uploadInstructorSignature(registrationId, signatureBlob)

// Delete instructor signature (for re-signing)
registrationFormService.deleteInstructorSignature(registrationId)

// Download forms
registrationFormService.downloadFormWithoutSignatures(registrationId)
registrationFormService.downloadFormWithSignatures(registrationId)
```

#### Navigation

Added to instructor sidebar navigation:
- **Route**: `/instructor/student-theses`
- **Icon**: GraduationCap
- **Label**: "Student Theses"
- **Position**: Between "Applications" and "Semester Topics"

#### User Flow

1. **Instructor logs in** → Navigates to "Student Theses" tab
2. **Views student list** → Sees all students with thesis progress
3. **Filters by status** → Focuses on students needing attention (e.g., "Needs Signature")
4. **Reviews thesis details** → Clicks "View Details" to see full information
5. **Signs registration form**:
   - Clicks "Sign Form" button
   - Draws signature on canvas
   - Saves signature (uploads to server)
   - System updates status and enables form download
6. **Downloads signed form** → Downloads DOCX with both signatures embedded
7. **Monitors submissions** → Tracks Phase 1/2 submissions against deadlines
8. **Reviews student work** → Views submission history and downloads reports

#### Technical Details

- **Dependencies**: `date-fns` for date formatting and relative time display
- **Real-time Status**: Fetches signature status for all theses on page load
- **Caching**: No React Query caching (direct API calls for real-time data)
- **Performance**: Parallel signature status fetching for all theses
- **Error Handling**: Graceful fallback if signature status fetch fails
- **Authorization**: Backend enforces instructor can only view their own students' theses

#### Deadline Warning System

Visual indicators based on deadline proximity:
- **Submitted** (green checkmark) - Submission completed before deadline
- **Urgent** (amber clock) - Deadline within 3 days, not yet submitted
- **Overdue** (red alert) - Deadline passed, not yet submitted
- **Pending** (gray clock) - Deadline more than 3 days away

---

## UI/UX Guidelines

### Theme & Branding

- **Primary Color**: #7C2946 (plum red)
- **Branding**: School of Computer Science and Engineering - HCMIU
- **System Scope**: CSE-HCMIU specific for CSE majors only
- **Focus States**: DISABLED globally via `index.css`

### Color Usage Guidelines

**Focus States (ALL inputs/textareas/selects)**:
```tsx
focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]
```

**NEVER use `focus:border-transparent`** - this causes borders to disappear on focus.

**Color Semantics**:
| Color | Usage | Example Classes |
|-------|-------|-----------------|
| **Primary Red (#7C2946)** | Buttons, links, interactive elements, card accents | `bg-[#7C2946]`, `text-[#7C2946]`, `border-l-[#7C2946]` |
| **Amber (amber-50/200/700/900)** | Informational sections, tips, notices | `bg-amber-50 border-amber-200`, `text-amber-800` |
| **Blue (blue-50/100/800)** | Status indicators only (PLANNING, PROCESSING, pending states) | `bg-blue-100 text-blue-800` |
| **Green** | Success states, completed actions | `bg-green-100 text-green-800` |
| **Red (red-50/600)** | Errors, warnings, required field indicators | `bg-red-50`, `text-red-600` |
| **Yellow/Amber** | Warning banners (registration closed, deadline approaching) | `bg-yellow-50 border-yellow-200` |

**Links**: Always use primary red, not blue
```tsx
// Correct
<a className="text-[#7C2946] hover:text-[#5a1d33] hover:underline">Link</a>

// Incorrect - don't use blue for links
<a className="text-blue-600 hover:underline">Link</a>
```

**Informational Sections**: Use amber, not blue
```tsx
// Correct
<div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
  <Info className="h-5 w-5 text-amber-600" />
  <div className="text-sm text-amber-800">...</div>
</div>

// Incorrect - blue should only be for status badges
<div className="bg-blue-50 border border-blue-200 rounded-lg p-4">...</div>
```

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

### Shadow-First Card Styling (Updated Jan 2026)

**Design Principle**: Cards sitting directly on the gray-50 background use **shadow only** (no border) for a cleaner, modern look.

**Pattern Replacements**:
| Element | Old Pattern | New Pattern |
|---------|-------------|-------------|
| Cards on background | `border border-gray-200` | `shadow-sm` |
| Statistics cards | `border border-gray-200 p-6` | `shadow-sm p-6` |
| Left accent cards | `border border-gray-200 border-l-4` | `shadow-sm border-l-4` |
| Internal dividers | `border-b border-gray-200` | `border-b border-gray-100` |
| Dropdowns/floating | `border border-gray-200 shadow-lg` | `shadow-lg` |

**Examples**:
```tsx
// Card on background
<div className="bg-white rounded-lg shadow-sm p-6">...</div>

// Card with left accent
<div className="bg-white rounded-lg shadow-sm border-l-4 border-l-[#7C2946] p-6">...</div>

// Interactive card with hover
<div className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow p-6">...</div>

// Dropdown menu
<div className="absolute bg-white rounded-lg shadow-lg py-2 z-50">...</div>
```

**What to Keep as Borders**:
- **Input fields**: Keep borders for form inputs (`border border-gray-300`)
- **Internal dividers**: Use lighter `border-gray-100` for section separators inside cards
- **Table dividers**: Keep `divide-y divide-gray-200` for table rows
- **Status badges**: Keep borders for inline badge elements

### Clickable Statistics Cards Pattern (Updated Jan 2026)

Statistics cards are **clickable navigation elements** that filter content. When selected, the card background changes to match its label color. **NO BORDERS** are shown - selection is indicated by background color only.

**Design Pattern**:
- **Default state**: White background (`bg-white`)
- **Selected state**: Colored background matching label (NO ring/border)
- **Hover state**: Light tint of the label color
- **Consistent sizing**: `p-4` padding, `text-2xl` for number, `text-xs` for label, `mt-1` spacing

**Color Mapping for Selected States** (Updated Feb 2026 - darker backgrounds for better contrast):
| Label Color | Selected Background | Hover Background |
|-------------|---------------------|------------------|
| `text-gray-600` | `bg-gray-200` | `hover:bg-gray-50` |
| `text-yellow-600` | `bg-yellow-100` | `hover:bg-yellow-50/50` |
| `text-green-600` | `bg-green-100` | `hover:bg-green-50/50` |
| `text-red-600` | `bg-red-100` | `hover:bg-red-50/50` |
| `text-amber-600` | `bg-amber-100` | `hover:bg-amber-50/50` |
| `text-blue-600` | `bg-blue-100` | `hover:bg-blue-50/50` |
| `text-purple-600` | `bg-purple-100` | `hover:bg-purple-50/50` |
| `text-orange-600` | `bg-orange-100` | `hover:bg-orange-50/50` |
| `text-[#7C2946]` | `bg-[#7C2946]/20` | `hover:bg-[#7C2946]/5` |

**Implementation Example**:
```tsx
const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'full'>('all');

<div className="grid grid-cols-3 gap-4">
  <button
    onClick={() => setStatusFilter('all')}
    className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
      statusFilter === 'all'
        ? 'bg-gray-200'
        : 'bg-white hover:bg-gray-50'
    }`}
  >
    <div className="text-2xl font-semibold text-gray-900 tabular-nums">
      {totalCount}
    </div>
    <div className="text-xs text-gray-600 mt-1">Total</div>
  </button>

  <button
    onClick={() => setStatusFilter('active')}
    className={`rounded-lg shadow-sm p-4 text-center transition-all hover:shadow-md ${
      statusFilter === 'active'
        ? 'bg-green-100'
        : 'bg-white hover:bg-green-50/50'
    }`}
  >
    <div className="text-2xl font-semibold text-gray-900 tabular-nums">
      {activeCount}
    </div>
    <div className="text-xs text-green-600 mt-1">Active</div>
  </button>
</div>
```

**Key Rules**:
1. Numbers are ALWAYS `text-gray-900` (never colored)
2. Labels use semantic colors matching the status
3. **NO BORDERS/RINGS** - selection indicated by background color only
4. Always use `p-4` padding (NOT p-6)
5. Always use `text-2xl` for numbers (NOT text-3xl)
6. Always use `text-xs mt-1` for labels (NOT text-sm mb-2)
7. Always include `transition-all hover:shadow-md` for smooth interactions
8. Use `tabular-nums` for consistent number widths

**Pages Using This Pattern**:
- `AdminDashboard.tsx` - Filters registrations by status (reference implementation)
- `StudentDashboard.tsx` - Filters applications by status
- `InstructorDashboard.tsx` - Switches between topics/applications tabs
- `InstructorApplications.tsx` - Filters by pending/all (NO tab navigation below)
- `InstructorStudentTheses.tsx` - Filters by thesis phase/status (NO tab navigation below)
- `InstructorTopics.tsx` - Filters topics by active/full status
- `MyTopics.tsx` - Filters templates by active/used status
- `DiscrepancyStatistics.tsx` - Filters discrepancies by type/status

**Important**: When statistics cards serve as the primary navigation (like in InstructorApplications and InstructorStudentTheses), DO NOT include redundant tab navigation below them. The cards themselves are the tabs.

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
  <div className="bg-white rounded-lg shadow-sm p-6">
    {/* Content */}
  </div>
</div>
```

#### Card Layout for Lists

```tsx
<div className="space-y-4">
  {items.map((item) => (
    <div className="bg-white rounded-lg shadow-sm border-l-4 border-l-[#7C2946] p-6 hover:shadow-md transition-shadow">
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

#### Thesis Display Consistency

**CRITICAL RULE**: Thesis information display must be consistent across student and instructor views.

**Standard Layout Pattern** (based on `MyThesis.tsx`):

1. **Student Information**:
   ```tsx
   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
     {/* Student 1 Card */}
     <div className="bg-gray-50 rounded-lg p-4">
       <div className="flex items-center space-x-2 mb-3">
         <User className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
         <span className="text-xs font-medium text-gray-500 uppercase">Student 1 (Primary)</span>
       </div>
       <p className="text-sm font-medium text-gray-900">{student1Name}</p>
       <p className="text-xs text-gray-600 mb-2">{student1UserId}</p>
       <div className="space-y-1">
         <div className="flex items-center space-x-2 text-xs">
           <Mail className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
           <span>{email || 'No email provided'}</span>
         </div>
         <div className="flex items-center space-x-2 text-xs">
           <Phone className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
           <span>{phone || 'No phone provided'}</span>
         </div>
       </div>
     </div>
     {/* Student 2 Card (if exists) - same pattern */}
   </div>
   ```

2. **Field Usage**:
   - Always use `student1UserId` and `student2UserId` for display (NOT database UUIDs)
   - Use `student1Name`, `student2Name` for names
   - Include contact info: `student1PersonalEmail`, `student1Phone`, etc.
   - Show "No email provided" / "No phone provided" with italic gray text when missing

3. **Components that MUST follow this pattern**:
   - `pages/student/MyThesis.tsx` (reference implementation)
   - `components/instructor/ThesisDetailModal.tsx` (instructor view)
   - `components/instructor/InstructorThesisCard.tsx` (card view)
   - Any future thesis display components

4. **Visual Hierarchy**:
   - Gray background cards (`bg-gray-50`) for student info sections
   - Small icons with brand color (`text-[#7C2946]`)
   - Uppercase labels for section headers
   - Consistent spacing: `space-y-1` for contact items, `mb-3` for header spacing

**Why This Matters**: Students and instructors must see thesis information in a familiar, consistent format. This reduces cognitive load and ensures all parties have the same understanding of project details.

---

## Development Workflow

### File Structure

```
src/
├── components/
│   ├── common/          # Reusable UI (Button, Dropdown, Sidebar, SignatureCanvas, LongTextArea, CollapsibleText)
│   ├── topics/          # Topic components (DetailModal, FormModal)
│   ├── thesis/          # Thesis components (StatusCard, SubmissionUpload)
│   ├── student/         # Student-specific (ApplicationModal, RegistrationFormSignatures)
│   └── instructor/      # Instructor-specific components
│       ├── ExtraInstructorsForm.tsx        # Co-advisors form
│       ├── ApplicationReviewModal.tsx      # Review student applications
│       ├── TopicFormModal.tsx              # Create/edit topics
│       ├── TemplateFormModal.tsx           # Create/edit templates
│       ├── InstructorThesisCard.tsx        # ✨ Student thesis card
│       ├── InstructorSignatureModal.tsx    # ✨ Signature workflow modal
│       └── ThesisDetailModal.tsx           # ✨ Full thesis details
├── contexts/            # Auth, Semester, Notification contexts
├── pages/               # Page components (admin/, instructor/, student/, common/)
│   ├── admin/
│   │   ├── AdminDashboard.tsx
│   │   ├── SemesterManagement.tsx
│   │   └── BatchRequirements.tsx
│   ├── common/
│   │   └── EditThesisInfo.tsx           # ✨ Shared thesis editing page
│   ├── instructor/
│   │   ├── InstructorApplications.tsx
│   │   ├── InstructorStudentTheses.tsx  # ✨ Student thesis tracking
│   │   ├── InstructorTopics.tsx
│   │   ├── CreateThesis.tsx             # Manual thesis creation
│   │   └── MyTopics.tsx (templates)
│   └── student/
│       ├── MyPreThesis.tsx              # Renamed from StudentDashboard.tsx
│       ├── BrowsePreThesisTopics.tsx    # Renamed from TopicBrowser.tsx
│       └── MyThesis.tsx                 # ✨ Updated with Thesis Topic Overview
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

**System Status**: Production-ready with thesis execution, batch requirements management, digital signature support, and instructor thesis tracking
**Last Updated**: February 8, 2026

---

## Recent Updates (February 9, 2026)

### Pre-Thesis Submissions Module

**Overview:**
Added the ability for students to submit documents/reports (PDF/DOCX) for pre-thesis applications, similar to thesis submissions. This includes a new detail page for each pre-thesis application where students can upload deliverables.

**New Features:**
- **Pre-Thesis Detail Page**: Full application detail view with submission management
- **File Upload**: Support for PDF and DOCX files (max 50MB)
- **Repository Submissions**: Link to GitHub or other repository URLs
- **Phase-based Submissions**: Submissions organized by Phase 1 (Preliminary) and Phase 2 (Final)
- **Deadline Enforcement**: Based on period settings
- **Clickable Application Cards**: Navigate from MyPreThesis to detail page

**New Files:**
- `pages/student/PreThesisDetail.tsx` - Pre-thesis application detail page with submissions

**Updated Files:**
- `pages/student/MyPreThesis.tsx` - Made application cards clickable
- `App.tsx` - Added route for `/student/pre-thesis/:id`
- `types/index.ts` - Added `PreThesisSubmission` and `PreThesisSubmissionFormData` types
- `services/api.ts` - Added submission methods to `applicationService`

**API Endpoints Added:**
- `GET /pre-thesis-applications/:id/detail` - Get application with submissions
- `POST /pre-thesis-applications/:id/submissions` - Create submission (multipart/form-data)
- `GET /pre-thesis-applications/:id/submissions` - Get all submissions for application
- `DELETE /pre-thesis-applications/:id/submissions/:submissionId` - Delete submission
- `GET /pre-thesis-applications/files/:submissionId` - Download submission file

**New Types:**
```typescript
interface PreThesisSubmission {
  id: string;
  applicationId: string;
  type: 'REPORT' | 'REPOSITORY';
  phase: number; // 1 = Phase 1 (Preliminary), 2 = Phase 2 (Final)
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  mimeType?: string;
  repositoryUrl?: string;
  repositoryName?: string;
  description?: string;
  submittedAt: string;
}

interface PreThesisSubmissionFormData {
  type: 'REPORT' | 'REPOSITORY';
  phase: number;
  file?: File;
  repositoryUrl?: string;
  repositoryName?: string;
  description?: string;
}
```

**Service Methods Added:**
```typescript
applicationService = {
  // ...existing methods...

  // Get application detail with submissions
  getDetail(id): Promise<PreThesisApplication>

  // Submit deliverable (report or repository)
  submitDeliverable(applicationId, data): Promise<PreThesisSubmission>

  // Get all submissions for an application
  getSubmissions(applicationId, phase?): Promise<PreThesisSubmission[]>

  // Delete a submission
  deleteSubmission(applicationId, submissionId): Promise<void>

  // Download submission file
  downloadSubmissionFile(submissionId): Promise<Blob>
}
```

**Database Changes:**
- Added `PreThesisSubmission` model to Prisma schema
- Migration: `add_pre_thesis_submissions`

---

## Recent Updates (February 8, 2026)

### Application Review Modal UI/UX Redesign

**Overview:**
Redesigned the `ApplicationReviewModal` component to follow better UI/UX principles and maintain consistency with the system's color scheme (#7C2946).

**UI/UX Improvements:**
1. **Button Color Scheme**:
   - **Accept Button**: Changed from green to system primary color (#7C2946) - this is the main positive action
   - **Deny Button**: Changed from red to gray outline style - less prominent but still clear
   - **Rationale**: Follows the principle that the primary action should use the system's primary color, while destructive actions should be clear but not overly alarming

2. **Visual Hierarchy**:
   - Added icons to section headers (User, BookOpen, FileText) for better visual scanning
   - Added CheckCircle and XCircle icons to action buttons for improved recognition
   - Reorganized layout to group related information together

3. **Information Architecture**:
   - Student information now shows program type when available
   - Topic information displays topicCode for reference
   - Empty state for motivation letter when not provided
   - Changed "Notes for Student" to "Feedback for Student" for clarity

4. **Success Screen**:
   - Accept success now uses system color (#7C2946) instead of green
   - Deny success uses neutral gray instead of red
   - Maintains consistency with the overall system aesthetic

5. **Layout Improvements**:
   - Better spacing and visual separation between sections
   - Improved contrast and readability with bg-gray-50 backgrounds
   - Action buttons properly positioned at the bottom with clear visual separation

**Design Principles Applied:**
- **Consistency**: All colors match the system's theme
- **Clarity**: Clear visual hierarchy guides the user through the review process
- **Accessibility**: Sufficient contrast ratios and clear visual indicators
- **Professional**: Muted, professional color palette throughout

**File Updated:**
- `components/instructor/ApplicationReviewModal.tsx` - Complete redesign with improved UX

---

### Topic Title Field Simplification

**Overview:**
Simplified topic and template models by removing separate `titleVn` and `titleEn` fields. The server now uses a single `title` field to store the topic title, simplifying the data model and UI.

**Schema Changes:**
- `PreThesisTopic`: Replaced `titleVn` and `titleEn` with single `title` field
- `TopicTemplate`: Replaced `titleVn` and `titleEn` with single `title` field
- `TopicFormData`: Replaced `titleVn` and `titleEn` with single `title` field
- `TopicTemplateFormData`: Replaced `titleVn` and `titleEn` with single `title` field

**Files Updated (20+ files):**
- `types/index.ts` - Updated all type definitions
- `components/instructor/TemplateFormModal.tsx` - Single title field
- `components/instructor/TopicFormModal.tsx` - Single title field
- `components/instructor/ApplicationReviewModal.tsx` - Display single title
- `components/student/TopicDetailModal.tsx` - Display single title
- `pages/student/BrowsePreThesisTopics.tsx` - Single title display and search
- `pages/student/MyPreThesis.tsx` - Single title display
- `pages/student/MyThesis.tsx` - Single title reference
- `pages/instructor/InstructorDashboard.tsx` - Single title display
- `pages/instructor/InstructorTopics.tsx` - Single title display
- `pages/instructor/MyTopics.tsx` - Single title display
- `components/instructor/InstructorThesisCard.tsx` - Single title reference
- `components/instructor/ThesisDetailModal.tsx` - Single title reference
- `pages/admin/AdminDashboard.tsx` - Single title search and display
- `components/admin/RevokeModal.tsx` - Single title display
- `CLAUDE.md` - Updated documentation

**UI Changes:**
- Removed dual title input fields (Vietnamese/English) from topic and template forms
- Removed English title display from all topic cards and detail views
- Simplified search to only search by single title field
- All topic displays now show single title without language distinction

---

## Recent Updates (February 7, 2026)

### Pre-Thesis Application Simplification

**Overview:**
Simplified the `PreThesisApplication` model by removing thesis project details. These details are now only defined when the instructor creates the actual Thesis record. This separates the pre-thesis application (simple topic selection) from the thesis execution (detailed project definition).

**Schema Changes:**
Removed from `PreThesisApplication`:
- `thesisTitle` - Moved to Thesis model
- `thesisGoals` - Moved to Thesis model
- `thesisRequirements` - Moved to Thesis model
- `teamMember2Id` - Moved to Thesis model
- `teamMember2Name` - Moved to Thesis model
- `transcriptUrl` - No longer needed

**Files Updated:**
- `types/index.ts` - Updated `PreThesisApplication` and `ApplicationFormData` types
- `services/api.ts` - Simplified `applicationService.create()` payload
- `components/student/ApplicationModal.tsx` - Removed thesis project fields from form
- `components/instructor/ApplicationReviewModal.tsx` - Removed thesis project display

**Workflow Change:**
1. **Pre-thesis Application**: Student selects topic + optional motivation letter
2. **Instructor Review**: Based on student profile and motivation
3. **Thesis Creation**: Instructor creates Thesis with full project details (title, goals, requirements, students)

---

## Recent Updates (February 5, 2026)

### Pre-Thesis Applications API Update

**Overview:**
Updated the `applicationService` and related hooks to use the new Pre-Thesis Applications API endpoints as per the v2.0 API documentation.

**API Endpoint Changes:**

| Old Endpoint | New Endpoint | Notes |
|--------------|--------------|-------|
| `/pre-thesis-applications/my-applications` | `/pre-thesis-applications/student` | Student's own applications |
| `/pre-thesis-applications/pending-reviews` | `/pre-thesis-applications/instructor?status=PENDING_INSTRUCTOR_REVIEW` | Instructor pending reviews |
| `/pre-thesis-applications/my-students` | `/pre-thesis-applications/instructor` | Instructor's all applications |
| `/pre-thesis-applications/:id/review` | `/pre-thesis-applications/review` | Review with applicationId in body, decision (ACCEPT/REJECT) |
| `updateStatus` for ADMIN_REVOKED | `/pre-thesis-applications/:id/revoke` | Admin revoke endpoint |

**Updated Service Methods (`services/api.ts`):**

```typescript
applicationService = {
  // Admin - get all applications
  getAll(filters?): Promise<PaginatedResponse<ThesisApplication>>

  // Student - get own applications
  getByStudent(periodId?): Promise<ThesisApplication[]>

  // Instructor - get applications with filters
  getInstructorApplications(filters?): Promise<PaginatedResponse<ThesisApplication>>

  // Instructor - convenience methods
  getPendingReviews(periodId?): Promise<ThesisApplication[]>
  getMyStudents(periodId?): Promise<ThesisApplication[]>

  // Student - create application
  create(data): Promise<ThesisApplication>

  // Instructor - review application (POST /pre-thesis-applications/review)
  // Body: { applicationId, decision: 'ACCEPT' | 'REJECT', comment? }
  updateStatus(applicationId, status, comment?): Promise<ThesisApplication>

  // Admin - revoke application (NEW)
  revoke(id, comment?): Promise<ThesisApplication>

  // Student - withdraw application
  withdraw(id): Promise<void>

  // Admin - delete application
  delete(id): Promise<void>
}
```

**Updated Hooks (`hooks/useApplications.ts`):**

```typescript
// Student hooks
useMyApplications(periodId?) // GET /pre-thesis-applications/my
useCreateApplication() // POST /pre-thesis-applications/apply
useWithdrawApplication() // DELETE /pre-thesis-applications/:id

// Instructor hooks
useInstructorApplications(filters?) // GET /pre-thesis-applications/instructor/applications
usePendingReviews(periodId?) // Filters by PENDING_INSTRUCTOR_REVIEW status
useMyStudents(periodId?) // All instructor applications
useUpdateApplicationStatus() // POST /pre-thesis-applications/review with { applicationId, decision, comment }

// Admin hooks
useAllApplications(filters?) // GET /pre-thesis-applications
useRevokeApplication() // POST /pre-thesis-applications/:id/revoke (NEW)
useDeleteApplication() // DELETE /pre-thesis-applications/:id
```

**Files Updated:**
- `services/api.ts` - Updated applicationService endpoints
- `hooks/useApplications.ts` - Updated hooks with periodId support
- `pages/instructor/InstructorApplications.tsx` - Pass periodId to API calls
- `pages/instructor/InstructorDashboard.tsx` - Pass periodId to API calls
- `components/admin/RevokeModal.tsx` - Use new revoke endpoint
- `CLAUDE.md` - Document API changes

**Key Changes:**
1. All instructor application fetches now support optional `periodId` parameter
2. Review endpoint changed from `POST /review` with registrationId in body to `POST /:id/review`
3. Admin revoke uses dedicated endpoint instead of updateStatus
4. Hooks cache keys now include periodId for proper invalidation

---

## Recent Updates (January 26, 2026)

### UI Standardization - Statistics Cards and Navigation

**Overview:**
Standardized clickable statistics cards across all pages for consistent user experience. Removed redundant navigation tabs when statistics cards serve as the primary filter mechanism.

**Changes Made:**

1. **Statistics Card Styling Standardization**
   - All cards now use `p-4` padding (was inconsistent p-6)
   - Numbers use `text-2xl` (was text-3xl)
   - Labels use `text-xs mt-1` (was text-sm mb-2)
   - **Removed all ring/border indicators** - selection shown by background color only
   - Selected state uses colored background only (e.g., `bg-yellow-50`, `bg-gray-100`)
   - All styling now matches AdminDashboard.tsx (reference implementation)

2. **Navigation Simplification**
   - **InstructorApplications.tsx**: Removed redundant tab navigation below statistics cards
   - **InstructorStudentTheses.tsx**: Removed redundant tab navigation below statistics cards
   - Statistics cards now serve as the sole navigation/filter mechanism
   - Cleaner, less cluttered UI with single interaction pattern

3. **Files Updated**:
   - `pages/instructor/InstructorApplications.tsx`
   - `pages/instructor/InstructorStudentTheses.tsx`
   - `pages/instructor/InstructorDashboard.tsx`
   - `pages/instructor/InstructorTopics.tsx`
   - `pages/student/StudentDashboard.tsx`
   - `CLAUDE.md` - Updated UI/UX guidelines

**Design Rationale:**
- Consistent sizing creates visual hierarchy and balance
- Removing ring borders reduces visual noise
- Background-only selection is cleaner and more modern
- Single navigation pattern (cards only) reduces cognitive load
- All pages now feel cohesive as part of the same system

---

## Recent Updates (January 26, 2026)

### ✨ Long-Form Text Handling Components

**Overview:**
Added reusable components for handling long-form text fields like Goals and Requirements, which can contain multiple paragraphs of content.

**New Components:**

1. **LongTextArea** (`components/common/LongTextArea.tsx`)
   - Auto-resizing textarea for long-form content input
   - Character and word count display
   - Configurable min/max rows (default: 6-20 rows)
   - Help text and error state support
   - Used in: `CreateThesis.tsx`, `EditThesisInfo.tsx`

   ```tsx
   <LongTextArea
     id="goals"
     label="Project Goals"
     value={goals}
     onChange={setGoals}
     placeholder="Describe the main objectives..."
     minRows={6}
     maxRows={15}
     helpText="Describe the scope and objectives"
   />
   ```

2. **CollapsibleText** (`components/common/CollapsibleText.tsx`)
   - Display long text with expand/collapse functionality
   - Truncates to specified number of lines (default: 3)
   - Smooth expand/collapse animation
   - Preserves whitespace and line breaks
   - Used in: `ThesisDetailModal.tsx`

   ```tsx
   <CollapsibleText
     text={thesis.goals}
     maxLines={4}
     expandLabel="Show full goals"
     collapseLabel="Show less"
   />
   ```

3. **FormattedLongText** (exported from `CollapsibleText.tsx`)
   - Simple read-only display for long text
   - Preserves formatting (whitespace, line breaks)
   - Empty state handling

**Updated Files:**
- `pages/instructor/CreateThesis.tsx` - Uses LongTextArea for Goals and Requirements
- `pages/common/EditThesisInfo.tsx` - Uses LongTextArea for Goals and Requirements
- `components/instructor/ThesisDetailModal.tsx` - Uses CollapsibleText for displaying Goals and Requirements
- `components/instructor/InstructorThesisCard.tsx` - Added truncated Goals preview with Target icon

**Best Practices for Long Text Fields:**
- Use `LongTextArea` for input (6+ rows minimum)
- Use `CollapsibleText` for display in modals/detail views
- Use `line-clamp-2` or `line-clamp-3` for card previews
- Always preserve whitespace with `whitespace-pre-wrap`
- Show word/character count during editing

---

### ✨ Shadow-First Card Styling Update

**Overview:**
Updated all UI cards and containers to use shadow-based styling instead of borders for a cleaner, modern look similar to professional dashboard designs.

**Changes Made:**
- Replaced `border border-gray-200` with `shadow-sm` on all cards sitting on gray-50 background
- Updated internal dividers from `border-gray-200` to `border-gray-100` (lighter)
- Removed borders from dropdown menus (kept `shadow-lg` only)
- Left accent borders (`border-l-4 border-l-[#7C2946]`) preserved for visual hierarchy

**Files Updated (30+ files):**
- Core components: `Card.tsx`, `Dropdown.tsx`, `SemesterSelector.tsx`
- Dashboard pages: `StudentDashboard.tsx`, `InstructorDashboard.tsx`, `AdminDashboard.tsx`
- All page files with statistics cards, form containers, and list items
- Component files: `InstructorThesisCard.tsx`, `DiscrepancyCard.tsx`, `ThesisProgressCard.tsx`, etc.

**Design Guidelines Added:**
- New "Shadow-First Card Styling" section in UI/UX Guidelines
- Pattern replacements table for easy reference
- Examples for common card types

---

## Recent Updates (January 25, 2026)

### ✨ Thesis Information Editing Module

**New Features:**
- Unified thesis information editing page for students and instructors
- Combined "Thesis Topic Overview" card showing topic details, students, and contact info
- Edit button on instructor thesis cards for direct access to edit page
- Goals field made optional in thesis creation form
- Professional UI with consolidated student information and contact details in a single section
- Implicit field optionality (no "(Optional)" text, only required fields show red asterisk)
- Non-editable fields (student names, IDs) styled as disabled inputs with visual cues (gray background, lighter text, cursor-not-allowed)
- Professional focus states: inputs maintain border on focus with ring effect (`focus:border-[#7C2946]` instead of `focus:border-transparent`)

**New Files:**
- `pages/common/EditThesisInfo.tsx` - Shared thesis editing page (students & instructors)

**Removed Files:**
- `pages/student/EditThesisContact.tsx` - Replaced by EditThesisInfo

**Updated Files:**
- `pages/student/MyThesis.tsx` - Combined Topic Info and Contact Info into "Thesis Topic Overview" card, fixed student ID display
- `pages/instructor/CreateThesis.tsx` - Made "Project Goals" field optional, fixed focus border styles
- `pages/instructor/InstructorStudentTheses.tsx` - Added Edit Info button and navigation
- `components/instructor/InstructorThesisCard.tsx` - Added Edit button with navigation callback
- `components/instructor/InstructorSignatureModal.tsx` - Added registrationId validation
- `App.tsx` - Changed route from `/student/thesis/:id/edit-contact` to `/thesis/:id/edit`
- `types/index.ts` - Added UpdateThesisInfoData type, made goals optional in CreateManualThesisData, added student1UserId/student2UserId fields to Thesis interface
- `services/api.ts` - Added updateThesisInfo method
- `hooks/useThesis.ts` - Added useUpdateThesisInfo hook
- `pages/common/EditThesisInfo.tsx` - Fixed to display student1UserId/student2UserId instead of database UUIDs, fixed focus border styles

**API Changes:**
- New endpoint: `PATCH /thesis/:id/info` - Update thesis title, goals, requirements, and contact info

**Type Changes:**
```typescript
// New type for thesis info updates
interface UpdateThesisInfoData {
  thesisTitle?: string;
  goals?: string;
  agreedRequirements?: string;
  student1PersonalEmail?: string;
  student1Phone?: string;
  student2PersonalEmail?: string;
  student2Phone?: string;
}

// Goals is now optional in CreateManualThesisData
interface CreateManualThesisData {
  // ...
  goals?: string; // Changed from required to optional
  // ...
}

// Thesis type additions
interface Thesis {
  // ...
  registrationId?: string; // For signature operations
  registration?: ThesisRegistration; // Single registration relation

  // Student ID fields - IMPORTANT distinction
  student1Id: string; // Database UUID (internal use)
  student1UserId: string; // Actual student ID displayed to users (e.g., ITCSIU22241)
  student2Id?: string | null; // Database UUID (internal use)
  student2UserId?: string | null; // Actual student ID displayed to users

  teamMemberId?: string | null; // Legacy field
  teamMemberName?: string | null; // Legacy field
  customTitle?: string | null;
  notes?: string | null;
  // ...
}
```

---

## Recent Updates (January 22, 2026)

### ✨ Instructor Student Theses Module Added

**New Features:**
- Complete instructor thesis tracking and monitoring system
- Digital signature workflow for instructors
- Real-time thesis progress monitoring with deadline alerts
- Comprehensive submission history viewing
- Filter and search capabilities for student management

**New Files:**
- `pages/instructor/InstructorStudentTheses.tsx` - Main student theses page
- `components/instructor/InstructorThesisCard.tsx` - Student thesis card component
- `components/instructor/InstructorSignatureModal.tsx` - Signature workflow modal
- `components/instructor/ThesisDetailModal.tsx` - Full thesis details modal

**Updated Files:**
- `components/common/Sidebar.tsx` - Added "Student Theses" navigation link
- `App.tsx` - Added `/instructor/student-theses` route
- `package.json` - Added `date-fns` dependency for date formatting

**Dependencies Added:**
- `date-fns` - For date formatting and relative time calculations
