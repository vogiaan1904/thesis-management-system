# Always update this CLAUDE.md file to be up-to-date with the context


# Problem-Solving Approach
- **NO TEMPORARY FIXES**: Do not provide temporary or quick fixes just to make something work. Always understand the root cause of the problem first.
- Before implementing a solution, explain the problem and proposed solution, then ask for confirmation.
- Provide robust, production-ready solutions that follow best practices.
- If multiple approaches exist, present them with pros/cons and let the user choose.


# Theme
- The theme color should be plum red #7C2946 (all the buttons, ... will be this color, maybe the status of the application can be red, blue, green, yellow,...). and the main background is still white
- **Focus States**: All focus effects (outlines, rings, shadows) are DISABLED globally via `index.css`. Do not add any focus-related Tailwind classes (`focus:`, `focus-visible:`, etc.) to form elements.
- Secondary colors should be red-based: use `bg-[#7C2946]/5` or `bg-[#7C2946]/10` for light backgrounds, `text-[#7C2946]` for text, and `border-[#7C2946]/10` for borders. Avoid blue, green, orange, teal for decorative elements - keep them red/plum themed


# Recent Fixes (2024)

## Authentication & Navigation
- Fixed login persistence issue where users were logged out on navigation
- Updated ProtectedRoute to check loading state before redirecting
- Modified AuthContext to immediately load stored user from localStorage
- Updated API interceptors to dispatch custom events instead of hard redirects
- Fixed ErrorBoundary to use `import.meta.env.DEV` for Vite compatibility

## TypeScript Type Safety
- Completely refactored all components to match server API response structure
- Updated field names across all dashboards and modals:
  - `topic.title` → `topic.titleVn`
  - `topic.availableSlots/totalSlots` → Calculate from `maxStudents - currentStudents`
  - `application.selfReportedCredits` → `application.creditsClaimed`
  - `application.actualCredits` → `application.creditsVerified`
  - `application.reviewerNotes` → `application.instructorComment`
  - Status values: `'Active'` → `'ACTIVE'`, `'Full'` → `'FULL'`
- Added optional chaining for nested objects (e.g., `topic.instructor?.department`)
- Fixed mockData.ts to match TypeScript types

## Critical Fixes
- **InstructorDashboard**: Added optional chaining for `topic.instructor?.department` to prevent crashes when instructor object is not populated in API response
- **AdminDashboard**: Fixed `applications.filter is not a function` error by updating `applicationService.getAll()` to return paginated response (`PaginatedResponse<ThesisApplication>`) and extracting data array with `appsData.data`
- **API Service**: Updated `applicationService.getAll()` to match the pattern of `topicService.getAll()` with proper pagination support
- **Application Review**: Fixed validation error on review endpoint - changed `notes` to `comment` in `applicationService.updateStatus()` to match server DTO field name
- All builds now complete successfully with no TypeScript errors


# Topic Model (Updated)
The ThesisTopic model has been enhanced with comprehensive fields:

## Topic Identification
- `topicCode`: Format like HK251-DCLV-010 (Semester-Type-Number)
- `topicType`: One of GD1-DCLV, GD1-ĐACN, GD1-ĐAMHKTMT, LVTN, ĐATN
- `title`: Vietnamese title
- `titleEn`: English title (optional)

## Instructor Information
- `instructorTitle`: Academic title (ThS., TS., PGS., etc.)
- `instructorEmployeeId`: Employee ID (e.g., 003282)
- `instructorDepartment`: Department/Faculty
- Standard fields: `instructorId`, `instructorName`, `instructorEmail`

## Topic Configuration
- `status`: Active, Inactive, or Full
- `programTypes`: Array of allowed programs (CQ, CN, B2, SN, VLVH, TX)
- `department`: Academic department
- `totalSlots`, `availableSlots`, `pendingApplications`

## Topic Content
- `description`: Detailed description in Vietnamese
- `phase1Requirements`: Preliminary research requirements
- `phase2Requirements`: Thesis implementation requirements
- `references`: Array of academic papers/resources
- `requiredSkills`: Prerequisites and skills needed

## Features Implemented
- TopicBrowser displays comprehensive topic information with code, type, status badges
- TopicDetailModal provides full detailed view including requirements and references
- InstructorDashboard shows extended topic information for instructors
- Theme color (#7C2946) applied to buttons, badges, and UI elements
- Support for Vietnamese and English titles


# Admin Dashboard (Registration Management)

The AdminDashboard has been redesigned from a dashboard view to a focused registration management interface.

## Features
- **Search**: Full-text search across student name, ID, email, topic title, and instructor name
- **Status Filter**: Dropdown to filter by registration status (Accepted, Verified, Invalid Credits, Not Enrolled, Revoked)
- **Stats Bar**: Quick summary showing total, accepted, verified, and invalid counts
- **Data Table**: Comprehensive table with all registration details

## Row Actions (Dropdown Menu)
Each registration row has a 3-dot menu with the following actions:
- **View Details**: Opens a modal with complete registration information
- **Send Email**: Opens email client to contact the student
- **Revoke**: Available for accepted/verified registrations - opens revoke modal with reason input
- **Delete**: Permanently removes the registration (with confirmation)

## Header Actions
- **Export**: Download registrations as Excel file
- **Upload EDUSoft**: Upload EDUSoft data for batch verification
- **Refresh**: Reload registration data

## Detail Modal
Shows comprehensive registration information:
- Student details (name, ID, email)
- Topic and instructor information
- Credits (claimed vs verified)
- Motivation letter
- Instructor and department comments
- Timestamps (created/updated)

## Layout Improvements
- **Search Bar and Filter**: The admin dashboard search bar now has a max-width constraint (`max-w-2xl`) to prevent it from expanding too much, while the status filter dropdown has a fixed minimum width (`min-w-[240px]`) to ensure consistent sizing regardless of the selected option
- This prevents layout shifting when switching between different status filters


# Instructor Features

## My Topics Page (Topic Templates)
A new dedicated page for instructors to manage reusable topic templates at `/instructor/my-topics`.

### Features
- **Template Management**: Create, edit, and delete topic templates that can be reused across multiple semesters
- **Template Library**: View all topic templates with statistics showing how many times each template has been used
- **Template Statistics**: Dashboard shows total templates, active templates, and total topics created from templates
- **Template Details**: Each template includes all topic information except semester-specific data (topicCode, semesterId)

### Template Benefits
- **Reusability**: Create a template once, reuse it across multiple semesters
- **Consistency**: Maintain consistent topic information across semesters
- **Efficiency**: Save time by not re-entering topic details for recurring topics
- **Version Control**: Templates track how many topics have been derived from them

### Navigation
- Accessible via navbar "My Topics" link for instructors
- Separate from semester-specific topic management on the main dashboard

## Topic Creation with Templates
The topic creation modal (TopicFormModal) now supports selecting from existing templates:

### Template Selection
- When creating a new topic, instructors can choose from their existing templates
- A blue-highlighted dropdown appears at the top of the form (after semester selection)
- Selecting a template pre-fills all form fields except:
  - Topic Code (semester-specific, must be entered manually)
  - Max Students (can be adjusted per semester)

### Workflow
1. Select semester (automatically set from current semester context)
2. (Optional) Choose a template from dropdown
3. If template selected, all fields are pre-filled
4. Customize any fields as needed for the current semester
5. Add semester-specific topic code
6. Submit to create the topic

### Fields Populated from Template
- Topic Type
- Vietnamese Title
- English Title
- Description
- Phase 1 Requirements
- Phase 2 Requirements
- Prerequisites
- References
- Program Types
- Department
- Default Max Students (can be adjusted)

### Manual Creation
- Instructors can still create topics from scratch by selecting "Create from scratch" in the template dropdown
- All fields start empty and must be filled manually


# UI Consistency Updates

## Page Titles
- StudentDashboard: "My Applications" (not "Student Dashboard")
- InstructorDashboard: "Dashboard" (not "Instructor Dashboard")
- AdminDashboard: "Registration Management" (unchanged)

## Stats Display Pattern
All dashboards use compact horizontal stats bars instead of large card grids:
```tsx
<div className="bg-white rounded-lg shadow-sm border border-gray-200 px-6 py-3">
  <div className="flex items-center space-x-6 text-sm">
    <span className="text-gray-500">
      Label: <span className="font-semibold text-gray-900 tabular-nums inline-block min-w-[1.5rem] text-right">{value}</span>
    </span>
    <span className="text-gray-300">|</span>
    ...
  </div>
</div>
```

**Number Alignment**: Use `tabular-nums inline-block min-w-[1.5rem] text-right` on numeric values to prevent layout shifting when numbers change.

## Dropdown Component
All filter dropdowns use the custom `Dropdown` component (`components/common/Dropdown.tsx`) instead of native `<select>` elements. This ensures:
- Consistent white background styling across all browsers
- Styled dropdown menu matching the SemesterSelector pattern
- Check mark indicator for selected option
- Proper hover states and transitions

Usage:
```tsx
import Dropdown from '../../components/common/Dropdown';

<Dropdown
  options={[
    { value: '', label: 'All Items' },
    { value: 'option1', label: 'Option 1' },
  ]}
  value={selectedValue}
  onChange={setSelectedValue}
  placeholder="Select..."
  minWidth="200px"
/>
```

**Do NOT use native `<select>` elements** - they show browser-styled dropdown menus that look inconsistent (grey background on some systems).

## Semester Card Layout (SemesterManagement)
Semester cards use a compact two-row layout:
- **Row 1**: Settings (Year, Max Apps) on left | Statistics (Topics, Registrations) on right
- **Row 2**: Timeline-style dates with icons (Registration → Review → Verify)

```tsx
{/* Row 1: Settings & Statistics */}
<div className="flex items-center justify-between text-sm">
  <div className="flex items-center space-x-4">
    <span className="text-gray-500">Year:</span>
    <span className="font-medium text-gray-900">{value}</span>
    <span className="text-gray-300">|</span>
    ...
  </div>
  <div className="flex items-center space-x-4">
    <span className="text-gray-500">Topics:</span>
    <span className="font-semibold text-[#7C2946]">{count}</span>
    ...
  </div>
</div>

{/* Row 2: Timeline Dates */}
<div className="flex items-center bg-gray-50 rounded-lg px-4 py-2.5 text-sm">
  <Icon /> <label> <value>
  <div className="h-4 w-px bg-gray-300 mx-3" /> {/* vertical separator */}
  ...
</div>
```


# Semester-Based Data Filtering

All dashboards now properly filter data by the currently selected semester.

## Student Dashboard
- Applications are filtered by `currentSemester?.id`
- When semester changes, data automatically re-fetches via `useEffect` dependency
- API: `applicationService.getByStudent(semesterId)` sends `?semesterId=...` parameter

## Admin Dashboard (Registrations)
- Registrations are filtered by `currentSemester?.id`
- When semester changes, data automatically re-fetches via `useEffect` dependency
- API: `applicationService.getAll({ semesterId })` sends `semesterId` as query parameter

## Backend Support
- `RegistrationFilterDto` has `semesterId?: string` field
- `getMyApplications()` filters by `topic.semesterId` when provided
- `getAllRegistrations()` filters by `topic.semesterId` when provided

