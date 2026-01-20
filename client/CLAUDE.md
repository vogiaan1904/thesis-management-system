# Client CLAUDE.md - Thesis Registration System Frontend

> **🚨 CRITICAL RULE: ALWAYS UPDATE THIS FILE WHEN MAKING CHANGES 🚨**
>
> **You MUST update this CLAUDE.md file whenever you:**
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
5. [Recent Updates](#recent-updates)
6. [UI/UX Guidelines](#uiux-guidelines)
7. [Development Workflow](#development-workflow)

---

## System Overview

A React-based frontend for the CSE-HCMIU specific thesis registration management system with three main user roles and phases:

### User Roles

- **Student**: Browse topics, apply, track applications, submit thesis deliverables ✨
- **Instructor**: Create topics/templates, review applications, view student thesis progress ✨
- **Admin**: Manage semesters, verify registrations, oversee system

### Application Phases

1. **Registration Phase**: Topic browsing and application
2. **Review Phase**: Instructor evaluation
3. **Verification Phase**: Admin EDUSoft validation
4. **Execution Phase**: Thesis work and submission tracking ✨

### Tech Stack

- **Framework**: React 18 with TypeScript
- **Routing**: React Router v6
- **State Management**: React Context API + React Query
- **Styling**: Tailwind CSS
- **Icons**: Lucide React (strokeWidth={1.5})
- **Build Tool**: Vite

---

## Recent Architectural Improvements (Jan 2026)

### Production-Ready Login Page Design

**Problem**: Login page contained demo/quick-login elements and generic branding, making it unsuitable for production use.

**Solution**: Redesigned login page following modern, professional UI patterns:

- **Clean Single-Card Layout**: Centered login card on simple gray background (inspired by Google, Microsoft, university portals)
- **University Branding**: Prominent IU logo at top with university name
- **Removed Demo Elements**: Eliminated all quick-login buttons and demo user lists
- **Simplified Form**: Clean User ID and Password fields with proper spacing
- **Professional Styling**: White card with subtle shadow, proper typography hierarchy
- **Removed BookOpen Icon**: No generic icons - only university branding
- **Helpful Footer**: Contact information for users needing assistance
- **Maintained OAuth Support**: Microsoft SSO option when enabled

**Design Principles Applied**:

1. **Simplicity**: Single focused card, no distractions
2. **Professional Appearance**: Clean, modern, suitable for production
3. **University Identity**: CSE-HCMIU branding - School of Computer Science and Engineering - HCMIU
4. **Clear Hierarchy**: Logo → Title → Form → Footer
5. **Consistent Styling**: Follows system design patterns (text-sm, font-normal, proper spacing)

**Files Modified**:

- `Login.tsx`: Complete redesign from two-column demo layout to single professional login card
- Removed imports: `Card`, `CardBody`, `BookOpen`, `Users`, mock data imports
- Removed functions: `handleQuickLogin`, `switchUser` usage

### Cross-Context Communication via Custom Events

**Problem**: SemesterContext wasn't aware when users logged in, causing semesters to not load after authentication.

**Solution**: Implemented event-driven communication between AuthContext and SemesterContext:

- AuthContext dispatches `auth-login` event when user logs in (both regular and OAuth)
- AuthContext dispatches `auth-logout` event when user logs out
- SemesterContext listens to these events and refetches/clears semesters accordingly
- This decouples the contexts while maintaining reactive behavior

**Files Modified**:

- `AuthContext.tsx`: Dispatches `auth-login` in `login()` and `setUserFromOAuth()`
- `SemesterContext.tsx`: Listens for `auth-login` and `auth-logout` events, refetches semesters on login

### UI Optimization: Conditional Table Columns

**Problem**: Empty "Actions" column in instructor applications table when viewing already-reviewed applications.

**Solution**: Removed Actions column from "All Applications" table since reviewed applications don't require actions. Actions are only shown in the "Pending Review" tab where they're relevant.

### UI Consistency: Card-Based Topic Design

**Problem**: Inconsistent design patterns between student and instructor topic lists, with instructor topics using a simpler, less scannable layout.

**Solution**: Applied the same modern card-based design from `TopicBrowser` to `InstructorTopics`:

- **Card Layout**: Left accent border (`border-l-4 border-l-[#7C2946]`) with hover effects
- **Visual Hierarchy**: Large topic code badge, type badge, status badges with icons
- **Information Grid**: Organized meta information (instructor, department, programs) with icons
- **Compact Slots Display**: Centered box showing available slots with visual emphasis
- **Explicit Action Buttons**: Replaced dropdown menu with clear "Edit" and "Delete" buttons matching student UI pattern
- **Semester-Aware Status**: Topics show "Closed" badge when semester is completed, preventing confusion
- **Consistent Styling**: Same colors, spacing, border radius, and icon sizes (`strokeWidth={1.5}`)

**Key Improvements**:

- Removed three-dot dropdown in favor of explicit "Edit" and "Delete" buttons
- Buttons are disabled with helpful tooltips during non-PLANNING phases
- Status badge logic considers semester status (shows "Closed" for completed semesters)
- Slots display matches student UI with larger numbers and clearer labels
- Consistent user experience across student and instructor views
- Improved scannability and visual hierarchy
- Better responsive design on mobile devices
- Professional, modern appearance

### Statistics Card Display Design

**Problem**: Need a clean, professional way to display key metrics across all dashboard pages.

**Solution**: Simple card-based design inspired by modern analytics dashboards (Dribbble, Behance patterns):

**Design Philosophy**:

> "Clarity through simplicity" - Clean cards with number-first hierarchy, no unnecessary decorations.

**Design Principles Applied**:

1. **Number-First Hierarchy**: Large number on top, label below
2. **Visual Balance**:
   - Extra large numbers (`text-3xl font-semibold text-gray-900`) - consistent gray for all numbers
   - Small colored labels (`text-sm`) below for context and meaning
   - Centered alignment for clean, professional look
3. **Color as Meaning** (Applied to Labels, NOT Numbers):
   - Gray (`text-gray-600`) for neutral totals
   - Green (`text-green-600`) for active/accepted/verified states
   - Yellow (`text-yellow-600`) for pending/waiting states
   - Red (`text-red-600`) for full/invalid/denied states
   - Theme color (`text-[#7C2946]`) for brand-specific metrics
4. **Consistency**: All numbers are gray - color is used ONLY on labels for clarity
5. **Clean Cards**: White background, subtle border, no shadows (except on hover in some contexts)
6. **Grid Layout**: Even distribution using CSS Grid
7. **Tabular Numbers**: Ensures numbers align properly when values change
8. **No Icons**: Focus on data, not decorations
9. **No Emoji**: If needed, use the icon instead of emoji

**Implementation Pattern**:

```tsx
<div className="grid grid-cols-3 gap-4">
  {/* Total - Gray label for neutral */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">
      {value}
    </div>
    <div className="text-sm text-gray-600">Total</div>
  </div>

  {/* Active/Accepted - Green label for positive */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">
      {value}
    </div>
    <div className="text-sm text-green-600">Active</div>
  </div>

  {/* Pending - Yellow label for waiting */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">
      {value}
    </div>
    <div className="text-sm text-yellow-600">Pending</div>
  </div>

  {/* Full/Invalid - Red label for attention */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">
      {value}
    </div>
    <div className="text-sm text-red-600">Full</div>
  </div>

  {/* Theme-specific - Brand color for special metrics */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">
      {value}
    </div>
    <div className="text-sm text-[#7C2946]">Topics Created</div>
  </div>
</div>
```

**Key Rule**: Numbers are ALWAYS gray (`text-gray-900`). Color is applied ONLY to labels.

**Pages Using This Pattern**:

- ✅ `InstructorTopics.tsx`: Total Topics, Active Topics, Full Topics (3 cards)
- ✅ `MyTopics.tsx`: Total Templates, Active Templates, Topics Created (3 cards)
- ✅ `InstructorApplications.tsx`: Pending, Accepted, Denied, Total (4 cards)
- ✅ `AdminDashboard.tsx`: Total, Accepted, Verified, Invalid (4 cards)
- ✅ `InstructorDashboard.tsx`: Topics, Pending, Accepted, Denied (4 cards)
- ✅ `StudentDashboard.tsx`: Total, Pending, Accepted (3 cards)

**Grid Configurations**:

- 3 metrics: `grid-cols-3 gap-4`
- 4 metrics: `grid-cols-4 gap-4`

**Benefits**:

- **Consistent**: Same pattern across all dashboard pages
- **Scannable**: Numbers are large and immediately visible
- **Professional**: Clean, modern analytics dashboard aesthetic
- **Flexible**: Easy to add/remove metrics
- **Responsive**: Grid adapts to screen size
- **Accessible**: High contrast, clear hierarchy
- **Familiar**: Matches user expectations from other analytics tools

**Inspired By**:

- **Dribbble Dashboard Patterns**: Number-first card designs
- **Google Analytics**: Clean metric cards
- **Stripe Dashboard**: Simple, effective stat displays
- **Modern SaaS Dashboards**: Consistent card-based metrics

# Architecture Patterns

## Event-Driven Context Communication

Contexts communicate through custom DOM events to maintain loose coupling:

```typescript
// Dispatching events (AuthContext)
window.dispatchEvent(new CustomEvent("auth-login"));
window.dispatchEvent(new CustomEvent("auth-logout"));

// Listening to events (SemesterContext, other contexts)
useEffect(() => {
  const handleAuthChange = () => {
    // React to authentication changes
  };

  window.addEventListener("auth-login", handleAuthChange);
  window.addEventListener("auth-logout", handleAuthChange);

  return () => {
    window.removeEventListener("auth-login", handleAuthChange);
    window.removeEventListener("auth-logout", handleAuthChange);
  };
}, [dependencies]);
```

**Benefits**: Decoupled architecture, contexts don't need direct references to each other, easy to add new listeners.

# Theme and Branding

- **Branding**: School of Computer Science and Engineering - HCMIU
- **System Scope**: CSE-HCMIU specific system for CSE majors only (IT, CS, DS)
- The theme color should be plum red #7C2946 (all the buttons, ... will be this color, maybe the status of the application can be red, blue, green, yellow,...). and the main background is still white
- **Focus States**: All focus effects (outlines, rings, shadows) are DISABLED globally via `index.css`. Do not add any focus-related Tailwind classes (`focus:`, `focus-visible:`, etc.) to form elements.
- Secondary colors should be red-based: use `bg-[#7C2946]/5` or `bg-[#7C2946]/10` for light backgrounds, `text-[#7C2946]` for text, and `border-[#7C2946]/10` for borders. Avoid blue, green, orange, teal for decorative elements - keep them red/plum themed

## Icon Styling Guidelines

All icons use Lucide React with refined, thinner stroke widths for a more professional appearance:

- **Stroke Width**: Always use `strokeWidth={1.5}` (default is 2, which looks too bold)
- **Common Sizes**:
  - `h-3 w-3`: For very small inline icons (email links, small badges)
  - `h-3.5 w-3.5`: For status badge icons, small UI elements
  - `h-4 w-4`: For navigation icons, form icons, general UI (most common)
  - `h-12 w-12`: For large empty state icons
- **Pattern**: `<IconName className="h-4 w-4 text-gray-500" strokeWidth={1.5} />`
- **Consistency**: All icons across the app should have strokeWidth={1.5} for visual harmony.

## Button Styling Guidelines

All buttons must follow consistent typography and sizing rules for a clean, professional, unified appearance:

### Universal Button Rules

**ALL buttons across the entire application must follow these rules:**

- **Font Weight**: Always use `font-normal` (NOT `font-medium` or `font-bold`)
- **Font Size**: Always use `text-sm` for ALL buttons (primary, secondary, inline, custom)
- **Consistency**: ALL buttons in any context must have the same size and weight

### Button Component

The base `Button` component in `components/common/Button.tsx`:

- Uses `font-normal` by default
- All size variants (`sm`, `md`, `lg`) use `text-sm` for consistency
- No exceptions - all sizes render with small, clean text

### Custom Inline Buttons

For custom buttons not using the Button component:

- **Must explicitly include**: `text-sm font-normal`
- Example: `className="px-4 py-2 text-sm font-normal text-[#7C2946] border rounded-md"`

**Examples**:

```tsx
// Using Button component (already has font-normal and text-sm)
<Button onClick={handleClick}>Apply Now</Button>

// Custom inline button (must specify text-sm font-normal)
<button className="px-4 py-2 text-sm font-normal text-[#7C2946] border rounded-md">
  View Details
</button>

// Another custom button example
<button className="px-4 py-2 text-sm font-normal text-red-600 border border-red-300 rounded-md">
  Delete
</button>
```

### Critical Consistency Rules

- **ALL action buttons** (e.g., "Apply Now" and "View Details", "Edit" and "Delete") **MUST have the same font size and weight**
- **NO mixing** of `text-base`, `text-sm`, or different font weights
- **NO bold buttons** - all buttons should look clean and lightweight with `font-normal`
- Dropdown menu items also follow the same `text-sm font-normal` pattern

# Architecture: Topic Availability System

## Critical Architectural Decision

### Problem

Topic availability depends on TWO independent statuses:

1. **Topic Status** (`topic.status`): ACTIVE/INACTIVE/FULL - stored in database
2. **Semester Status** (`semester.status`): PLANNING/REGISTRATION/REVIEW/VERIFICATION/COMPLETED

A topic can be "ACTIVE" in the database but should NOT be available if:

- Semester is COMPLETED
- Semester is not in REGISTRATION phase
- Registration period dates have passed

### Solution: Centralized Availability Logic

**File**: `src/utils/topicAvailability.ts`

This utility module is the **single source of truth** for determining topic availability across the entire application. It prevents the "active topic in completed semester" bug by combining both statuses.

**Key Functions**:

- `getTopicAvailability(topic, semester, isRegistrationOpen)` - Returns comprehensive availability status
- `isSemesterActive(semester)` - Checks if semester is not COMPLETED
- `isSemesterOpenForRegistration(semester)` - Checks REGISTRATION status + date range

**Effective Status Types**:

- `AVAILABLE` - Can apply (green badge)
- `FULL` - No slots left (red badge)
- `INACTIVE` - Topic disabled (gray badge)
- `SEMESTER_CLOSED` - Semester completed or not in registration phase (orange badge)

**Usage**:

```tsx
import { getTopicAvailability } from "../../utils/topicAvailability";

const availability = getTopicAvailability(
  topic,
  currentSemester,
  isRegistrationOpen,
);
// Use availability.canApply, availability.effectiveStatus, availability.unavailabilityReason
```

**Future Enhancement**: Consider moving this logic to backend to compute `effectiveStatus` field and include it in API responses. This would eliminate frontend calculations and ensure consistency.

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
- **Topic Availability Bug** (Jan 2026): Fixed critical bug where topics showed as "ACTIVE" even in COMPLETED semesters
  - Root Cause: `topic.status` is independent of `semester.status`
  - Solution: Created centralized `topicAvailability.ts` utility to compute effective availability
  - Now checks: semester active, topic active, slots available, registration open
  - Status badges now show: Available (green), Full (red), Closed (orange), Inactive (gray)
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

- **TopicBrowser**: Modern card-based layout optimized for readability and scannability
  - Card layout with left accent border in theme color (#7C2946)
  - Clear visual hierarchy with topic code, type, and availability status at top
  - **No description preview** - removed for cleaner list view (details available in modal)
  - Organized meta information (instructor, department, programs) with icons
  - **Centered slots display** with theme-consistent colors (#7C2946 for available, gray for unavailable)
  - Dual action buttons: "Apply Now" (primary) and "View Details" (secondary)
  - Responsive design: stacks vertically on mobile, horizontal on desktop with centered alignment
  - Hover effects for better interactivity feedback
  - **Uses centralized availability logic** from `topicAvailability.ts`
  - **Navigation**: Access via sidebar "Browse Topics" link (no redundant header button)
- **TopicDetailModal**: Provides full detailed view with optimized text sizes and minimal visual clutter
  - All headings use consistent small caps (`text-xs uppercase tracking-wide`)
  - Body text at readable `text-sm` size
  - **Compact metadata badges**: Department and slots integrated into header badge row instead of separate large boxes
  - Status badges show effective availability (considers both topic and semester status)
  - **Minimal icons**: Only functional icons retained (email link icon), all decorative icons removed for professional appearance
  - **No description display** - removed from modal for focused view on key information
  - Requirements and references sections with proper information architecture
  - Optimized space usage: removed redundant department card (already in instructor info), slots now shown as inline badge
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

## Navigation & Layout

- **Sidebar**: Always visible, fixed position on the left side (no toggle functionality)
  - Width: 56 (224px)
  - Main content has `ml-56` margin when user is logged in
  - Clean, simple design without collapse/expand functionality
- **Sidebar Logout Button**:
  - Centered with `justify-center` for better visual balance
  - Darker default background: `bg-gray-100` with `hover:bg-gray-200` (no more transparent default)
  - Text color: `text-gray-700` for better contrast
- **Page Header**: Simplified - removed redundant "Browse Topics" button from StudentDashboard (use sidebar navigation instead)
- **Empty State**: StudentDashboard shows "Browse available topics" link when no applications exist
- **Navigation Icons**: Reduced from `h-5 w-5` to `h-4 w-4` with `strokeWidth={1.5}` for refined appearance

## Page Layout

- **No Page Titles**: All pages have their titles removed since the active sidebar tab already indicates the current page
- **Clean Header**: Pages now start directly with the SemesterSelector (where applicable) and action buttons
- **Reduced Redundancy**:
  - Users don't need to see "My Applications" when they clicked "My Applications" in the sidebar
  - Registration/semester status banners no longer show semester code (e.g., "HK261 - Completed") since it's already shown in the SemesterSelector dropdown above
  - Only the status message is displayed (e.g., "This semester has been completed.")

## Stats Display Pattern

All dashboards use compact horizontal stats bars instead of large card grids:

```tsx
<div className="bg-white rounded-lg shadow-sm border border-gray-200 px-6 py-3">
  <div className="flex items-center space-x-6 text-sm">
    <span className="text-gray-500">
      Label:{" "}
      <span className="font-semibold text-gray-900 tabular-nums inline-block min-w-[1.5rem] text-right">
        {value}
      </span>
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
import Dropdown from "../../components/common/Dropdown";

<Dropdown
  options={[
    { value: "", label: "All Items" },
    { value: "option1", label: "Option 1" },
  ]}
  value={selectedValue}
  onChange={setSelectedValue}
  placeholder="Select..."
  minWidth="200px"
/>;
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

---

## Architecture & Patterns

### React Query for Data Management

All API interactions use React Query (`@tanstack/react-query`) for efficient data fetching, caching, and state management.

**Pattern**:

```typescript
const { data, isLoading, error, refetch } = useQuery({
  queryKey: ["resource", id, filters],
  queryFn: () => apiService.getResource(id, filters),
  enabled: !!prerequisite, // Conditional fetching
});
```

**Benefits**:

- Automatic caching and background refetching
- Loading and error state management
- Optimistic updates
- Request deduplication

**Common Query Keys**:

- `['semester', 'active']` - Active semester
- `['topics', semesterId]` - Topics for semester
- `['applications', semesterId]` - Student applications
- `['thesis', registrationId]` - Thesis by registration
- `['thesis-submissions', thesisId]` - Submissions for thesis
- `['instructor-students']` - Students under instructor

### Context API Architecture

Global state managed through React Context with specialized contexts:

**AuthContext** (`contexts/AuthContext.tsx`):

- User authentication state
- Login/logout functions
- JWT token management
- Dispatches `auth-login` and `auth-logout` events

**SemesterContext** (`contexts/SemesterContext.tsx`):

- Current semester management
- Semester switching
- Listens to auth events and refetches data on login

**NotificationContext** (`contexts/NotificationContext.tsx`):

- Toast notifications
- Success/error/warning messages

### Event-Driven Communication

Contexts use custom DOM events to communicate without tight coupling:

```typescript
// AuthContext dispatches events
window.dispatchEvent(new CustomEvent("auth-login"));
window.dispatchEvent(new CustomEvent("auth-logout"));

// SemesterContext listens
useEffect(() => {
  const handleLogin = () => refetchSemesters();
  window.addEventListener("auth-login", handleLogin);
  return () => window.removeEventListener("auth-login", handleLogin);
}, []);
```

**Benefits**: Decoupled contexts, easy to add new listeners, maintainable architecture.

### Custom Hooks Pattern

Reusable logic extracted into custom hooks:

**useAuth()**: Access authentication state and functions
**useSemester()**: Access current semester and switching logic
**useNotifications()**: Show toast messages
**useInstructorStudents()**: Fetch students under instructor's topics
**useThesis(registrationId)**: Fetch thesis by registration
**useThesisSubmissions(thesisId)**: Fetch submissions for thesis

---

## Data Models & Types

All TypeScript types are defined in `client/src/types/` and match the server Prisma schema.

### Core Models

#### User (`User`)

```typescript
{
  id: string;
  email: string;
  name: string;
  role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
  studentId?: string;
  instructorId?: string;
}
```

#### Semester (`Semester`)

```typescript
{
  id: string;
  code: string;                    // e.g., "HK251"
  name: string;
  academicYear: string;
  status: 'PLANNING' | 'REGISTRATION' | 'REVIEW' | 'VERIFICATION' | 'EXECUTION';
  isActive: boolean;

  // Period dates
  planningStartDate?: Date;
  planningEndDate?: Date;
  registrationStartDate?: Date;
  registrationEndDate?: Date;
  reviewDeadline?: Date;
  verificationDate?: Date;

  // Thesis execution deadlines ✨
  phase1Deadline?: Date;           // Preliminary report deadline
  phase2Deadline?: Date;           // Final report deadline

  maxApplicationsPerStudent: number;
  _count?: { topics: number; verificationBatches: number; };
}
```

#### ThesisTopic (`ThesisTopic`)

```typescript
{
  id: string;
  topicCode: string;               // e.g., "HK251-DCLV-010"
  topicType: 'GD1-DCLV' | 'GD1-ĐACN' | 'GD1-ĐAMHKTMT' | 'LVTN' | 'ĐATN';
  titleVn: string;
  titleEn?: string;
  description: string;

  // Instructor info
  instructorId: string;
  instructorName: string;
  instructorEmail: string;
  instructorTitle?: string;        // ThS., TS., PGS.
  instructorEmployeeId?: string;

  // Configuration
  status: 'ACTIVE' | 'INACTIVE' | 'FULL';
  programTypes: ('CQ' | 'CN' | 'B2' | 'SN' | 'VLVH' | 'TX')[];
  maxStudents: number;
  currentStudents: number;

  // Content
  phase1Requirements?: string;
  phase2Requirements?: string;
  prerequisites?: string;
  references?: TopicReference[];
  extraInstructors?: ExtraInstructor[];  // ✨ Co-advisors, external advisors

  semesterId: string;
  semester?: Semester;
  isTemplate: boolean;             // Template vs actual topic
}
```

#### ExtraInstructor (`ExtraInstructor`) ✨ NEW

```typescript
{
  name: string;                    // Required
  title?: string;                  // ThS., TS., PGS., Dr., etc.
  email?: string;
  phone?: string;

  // Industry advisor fields
  company?: string;                // Company/organization name
  position?: string;               // Job title

  // External university advisor fields
  university?: string;             // University name
  department?: string;             // Faculty/department
  specialization?: string;         // Research area

  // Internal co-advisor has none of the above
}
```

**Usage**: Used in Topic and TopicTemplate to store optional co-advisors or external instructors. Type is determined by fields present:
- Has `company` → Industry Advisor
- Has `university` → External University Advisor
- Neither → Internal Co-Advisor

#### Registration (`ThesisApplication`)

```typescript
{
  id: string;
  studentId: string;
  topicId: string;
  status: 'PENDING_INSTRUCTOR_REVIEW' | 'INSTRUCTOR_ACCEPTED' | 'INSTRUCTOR_DENIED'
        | 'VERIFIED' | 'INVALID_CREDITS' | 'NOT_ENROLLED_EDUSOFT' | 'ADMIN_REVOKED';

  // Credits
  creditsClaimed?: number;         // Self-reported
  creditsVerified?: number;        // From EDUSoft

  // Comments
  motivationLetter?: string;
  instructorComment?: string;
  adminComment?: string;

  // Relations
  student?: User;
  topic?: ThesisTopic;

  createdAt: Date;
  updatedAt: Date;
  verifiedAt?: Date;
}
```

#### Thesis (`Thesis`) ✨

```typescript
{
  id: string;
  registrationId: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

  registration?: ThesisApplication;
  submissions?: ThesisSubmission[];

  createdAt: Date;
  updatedAt: Date;
}
```

#### ThesisSubmission (`ThesisSubmission`) ✨

```typescript
{
  id: string;
  thesisId: string;
  phase: 'PHASE_1' | 'PHASE_2';
  fileUrl: string;                 // Path to uploaded file
  fileName: string;                // Original filename
  submittedAt: Date;

  thesis?: Thesis;
}
```

### Effective Availability (Computed)

```typescript
{
  canApply: boolean;
  effectiveStatus: 'AVAILABLE' | 'FULL' | 'INACTIVE' | 'SEMESTER_CLOSED';
  unavailabilityReason?: string;
}
```

Computed by `topicAvailability.ts` utility, considering both topic status and semester status.

---

## Key Features

### 1. Authentication & Authorization

**Files**: `contexts/AuthContext.tsx`, `components/ProtectedRoute.tsx`

**Features**:

- JWT-based authentication
- Role-based access control (STUDENT, INSTRUCTOR, ADMIN)
- Protected routes with automatic redirect
- OAuth support (Google)
- Persistent sessions via localStorage
- Auto-refresh on page load
- Student ID validation for CSE majors only (IT, CS, DS)

**Flow**:

1. User logs in → JWT token stored in localStorage
2. API requests include token in Authorization header
3. Backend validates token and returns user data
4. `auth-login` event dispatched → other contexts refetch data
5. On logout → `auth-logout` event dispatched → data cleared

### 2. Semester Management (Admin)

**File**: `pages/admin/SemesterManagement.tsx`

**Features**:

- Create/edit/delete semesters
- Set semester dates (planning, registration, review, verification)
- **Set thesis execution deadlines** (phase1Deadline, phase2Deadline) ✨
- Transition between phases (PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION)
- Activate/deactivate semesters
- View semester statistics (topics, registrations)

**Semester Lifecycle**:

1. **PLANNING**: Admin creates semester, instructors create topics
2. **REGISTRATION**: Students browse and apply to topics
3. **REVIEW**: Instructors review and accept/deny applications
4. **VERIFICATION**: Department verifies credits via EDUSoft upload
5. **EXECUTION**: Students work on thesis and submit deliverables ✨

### 3. Topic Management

#### a. Topic Browser (Student)

**File**: `pages/student/TopicBrowser.tsx`

**Features**:

- Browse available topics for current semester
- Filter by topic type, department, program
- Search by title, code, instructor name
- View topic details in modal
- Apply to topics (if slots available and semester open)
- **Effective availability** based on both topic and semester status

**UI Pattern**: Card-based layout with left accent border, status badges, centered slots display.

#### b. Instructor Topics

**File**: `pages/instructor/InstructorTopics.tsx`

**Features**:

- View all topics created for current semester
- Create new topics from scratch or from templates
- Edit/delete topics (only in PLANNING phase)
- View applications per topic
- Statistics: Total Topics, Active Topics, Full Topics

**UI Pattern**: Same card-based design as student view for consistency.

#### c. Topic Templates

**File**: `pages/instructor/MyTopics.tsx`

**Features**:

- Create reusable topic templates
- Templates don't have semester-specific data (topicCode, semesterId)
- Use templates when creating topics for new semesters
- View template usage statistics
- Edit/delete templates

**Workflow**: Create template once → Reuse across multiple semesters → Customize per semester.

### 4. Application/Registration Flow

#### a. Student Applications

**File**: `pages/student/StudentApplications.tsx`

**Features**:

- View all applications for current semester
- Track application status with color-coded badges
- Read instructor comments
- Filter by status
- Statistics: Total, Pending, Accepted

**Status Flow**:

1. PENDING_INSTRUCTOR_REVIEW (yellow) → Waiting for instructor
2. INSTRUCTOR_ACCEPTED (green) → Approved by instructor
3. INSTRUCTOR_DENIED (red) → Rejected by instructor
4. VERIFIED (green) → Confirmed by admin, thesis auto-created ✨
5. INVALID_CREDITS / NOT_ENROLLED_EDUSOFT (orange) → Verification failed

#### b. Instructor Application Review

**File**: `pages/instructor/InstructorApplications.tsx`

**Features**:

- Review applications for instructor's topics
- Accept/deny applications with comments
- View student information (name, ID, email, credits)
- Read motivation letters
- Tabs: Pending Review, All Applications
- Statistics: Pending, Accepted, Denied, Total

**Actions**:

- Accept application → Status: INSTRUCTOR_ACCEPTED
- Deny application → Status: INSTRUCTOR_DENIED, provide reason

#### c. Admin Registration Management

**File**: `pages/admin/AdminDashboard.tsx`

**Features**:

- View all registrations for current semester
- Search across student name, ID, email, topic, instructor
- Filter by status
- Upload EDUSoft data for batch verification
- Export registrations to Excel
- Revoke verified registrations
- Statistics: Total, Accepted, Verified, Invalid

**Note**: This is a CSE-HCMIU specific system, handling CSE majors only (IT, CS, DS).

**Verification Flow**:

1. Upload EDUSoft Excel file with student IDs and credits
2. System matches students and updates creditsVerified
3. If credits match → VERIFIED
4. If credits mismatch → INVALID_CREDITS
5. If student not in file → NOT_ENROLLED_EDUSOFT

### 5. Thesis Execution Module ✨

#### a. Student Thesis Page

**File**: `pages/student/MyThesis.tsx`

**Features**:

- View thesis details (topic, instructor, status)
- See semester deadlines (phase 1 and phase 2)
- Upload preliminary report (Phase 1) before phase1Deadline
- Upload final report (Phase 2) before phase2Deadline
- View submission history with download links
- **Deadline enforcement**: Cannot submit after deadline passes
- Warning banners when deadlines are approaching

**Submission Rules**:

- PDF or DOCX files only
- Max file size: 50MB
- Must submit Phase 1 before Phase 2
- Cannot submit after deadline

**UI Components**:

- Thesis status card (IN_PROGRESS, COMPLETED, FAILED)
- Deadline cards with countdown and status indicators
- Upload zones for each phase
- Submission history table with file links

**Navigation**: Accessible via "My Thesis" link in student sidebar.

#### b. Instructor Thesis View (Future)

**File**: TBD (`pages/instructor/InstructorTheses.tsx`)

**Planned Features**:

- View theses for students under instructor's supervision
- Filter by semester and status
- Download student submissions
- Track submission progress

### 6. Dashboard Pages

#### a. Student Dashboard

**File**: `pages/student/StudentDashboard.tsx`

**Features**:

- Registration status overview
- Quick link to browse topics
- Application statistics (Total, Pending, Accepted)
- **Thesis progress card** if registration is verified ✨
- Semester selector

#### b. Instructor Dashboard

**File**: `pages/instructor/InstructorDashboard.tsx`

**Features**:

- Topic statistics (Topics, Pending, Accepted, Denied)
- Quick actions: Create Topic, Review Applications
- View topics and applications for current semester
- Semester selector

#### c. Admin Dashboard

**File**: `pages/admin/AdminDashboard.tsx`

**Features**: Registration management (see section 4c above)

### 7. UI Components

#### SemesterSelector

**File**: `components/common/SemesterSelector.tsx`

Dropdown to switch between semesters, shows active semester with badge.

#### Dropdown

**File**: `components/common/Dropdown.tsx`

Custom dropdown component with consistent styling (replaces native `<select>`).

#### Button

**File**: `components/common/Button.tsx`

Standard button component with variants (primary, secondary, danger).

- Always uses `font-normal text-sm`

#### Sidebar

**File**: `components/common/Sidebar.tsx`

Fixed-position navigation sidebar with role-based menu items.

#### TopicDetailModal

**File**: `components/topics/TopicDetailModal.tsx`

Modal showing full topic information with apply button.

#### ThesisStatusCard ✨

**File**: `components/thesis/ThesisStatusCard.tsx`

Displays thesis status, topic info, and progress indicators.

#### DeadlineCard ✨

**File**: `components/thesis/DeadlineCard.tsx`

Shows deadline date with countdown and status (upcoming, near, passed).

#### SubmissionUpload ✨

**File**: `components/thesis/SubmissionUpload.tsx`

File upload zone for thesis submissions with validation.

#### SubmissionHistory ✨

**File**: `components/thesis/SubmissionHistory.tsx`

Table showing all submissions with download links.

---

## Recent Updates (January 2026) ✨

### Thesis Project Model - Business Process Upgrade 🚀✨

**Date**: January 2026
**Status**: Fully implemented

**CRITICAL ARCHITECTURAL CHANGE**: Topics vs Thesis Projects

**Problem Solved**:
- Previously, application form only collected credits + motivation letter
- No record of the specific thesis project student agreed to work on
- Topic title (broad) was used as thesis title

**New Application Flow**:
1. Student discusses with instructor OUTSIDE system to determine specific thesis project
2. Application modal now requires:
   - **Thesis Project Title** (required) - Specific project, not broad topic
   - **Goals & Objectives** (required) - What student aims to achieve
   - **Requirements** (optional) - Agreed deliverables/milestones
   - **Team Member** (optional) - Partner's ID and name for group work
   - Credits + Motivation Letter (existing, now optional)

**Files Modified**:
- `types/index.ts`:
  - Updated `ApplicationFormData`: Added thesisTitle, thesisGoals, thesisRequirements, teamMember2Id, teamMember2Name
  - Updated `ThesisApplication`: Added thesis project fields
  - Updated `Thesis`: Added thesisTitle, goals, agreedRequirements, teamMemberId, teamMemberName
- `components/student/ApplicationModal.tsx`:
  - Added state for 5 new thesis project fields
  - New blue-highlighted section for thesis project details
  - Client-side validation for required fields
  - Submits project details with application
- `components/instructor/ApplicationReviewModal.tsx`:
  - Added "Thesis Project Details" section displaying project title, goals, requirements, team member
  - Instructor can now see actual agreed-upon project when reviewing
- `pages/student/MyThesis.tsx`:
  - Displays thesis project title (fallback to customTitle or topic title)
  - Shows thesis goals, requirements, and team member in blue-highlighted card
  - Student can see their specific thesis project details

**UI Pattern (ApplicationModal)**:
```tsx
{/* Thesis Project Details Section */}
<div className="bg-blue-50 border border-blue-200 rounded-md p-4">
  <h3 className="text-sm font-semibold text-blue-900 mb-3">
    Thesis Project Details (Discussed with Instructor)
  </h3>

  {/* Thesis Title - REQUIRED */}
  <input
    type="text"
    value={thesisTitle}
    onChange={(e) => setThesisTitle(e.target.value)}
    required
    placeholder="e.g., Smart Agriculture IoT Monitoring System"
  />

  {/* Goals & Objectives - REQUIRED */}
  <textarea
    value={thesisGoals}
    onChange={(e) => setThesisGoals(e.target.value)}
    required
    rows={4}
  />

  {/* Requirements, Team Member fields... */}
</div>
```

**Benefits**:
- Thesis records now contain meaningful project-specific information
- Instructors review actual agreed-upon projects, not just motivation letters
- Clear separation: Topic = broad area, Thesis = specific project
- Support for group/team projects
- Better tracking and documentation

### Extra Instructors & Document Generation Features

**Date**: January 2026
**Status**: Fully implemented

#### Feature 1: Extra Instructors Support

**What Changed**:
- Topics and templates can now have optional co-advisors/external instructors
- Three types supported: Internal Co-Advisor, Industry Advisor, External University Advisor
- Created reusable `ExtraInstructorsForm` component with dynamic field rendering
- Integrated into both TopicFormModal and TemplateFormModal
- Updated TopicDetailModal to display extra instructors with type-specific fields

**Files Created**:
- `components/instructor/ExtraInstructorsForm.tsx` - Reusable form component

**Files Modified**:
- `types/index.ts`: Added ExtraInstructor interface, updated ThesisTopic, TopicTemplate, TopicFormData, TopicTemplateFormData
- `components/instructor/TopicFormModal.tsx`: Added ExtraInstructorsForm integration
- `components/instructor/TemplateFormModal.tsx`: Added ExtraInstructorsForm integration
- `components/student/TopicDetailModal.tsx`: Added extra instructors display section

**UI Pattern**:
```tsx
<ExtraInstructorsForm
  value={formData.extraInstructors || []}
  onChange={(instructors) =>
    setFormData((prev) => ({ ...prev, extraInstructors: instructors }))
  }
/>
```

**Display Pattern** (TopicDetailModal):
- Automatically determines advisor type based on fields (company → Industry, university → External, neither → Internal)
- Shows type-specific fields conditionally (company/position for industry, university/department for external)
- Clean card layout with Mail icon for email links
- Consistent styling with rest of modal

#### Feature 2: Document Generation

**What Changed**:
- Added document download functionality for verified registrations
- Students can download their topic registration form as DOCX
- Download button added to MyThesis page header
- Backend generates documents from templates with auto-populated data

**Files Modified**:
- `services/api.ts`: Added documentService with downloadTopicRegistrationForm() and listTemplates()
- `pages/student/MyThesis.tsx`: Added download button with loading state

**Implementation Pattern**:
```tsx
const [isDownloading, setIsDownloading] = useState(false);

const handleDownloadRegistrationForm = async () => {
  if (!thesis?.registration?.id) return;

  setIsDownloading(true);
  try {
    await documentService.downloadTopicRegistrationForm(thesis.registration.id);
  } catch (error) {
    console.error('Failed to download registration form:', error);
  } finally {
    setIsDownloading(false);
  }
};

<button
  onClick={handleDownloadRegistrationForm}
  disabled={isDownloading}
  className="flex items-center space-x-2 px-4 py-2 bg-[#7C2946] text-white text-sm rounded-lg hover:bg-[#6a2039] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
>
  <Download className="w-4 h-4" strokeWidth={1.5} />
  <span>{isDownloading ? 'Downloading...' : 'Download Form'}</span>
</button>
```

**API Integration**:
- `documentService.downloadTopicRegistrationForm(registrationId)`: Downloads DOCX file
- Automatically extracts filename from Content-Disposition header
- Creates temporary download link and triggers browser download
- Shows success/error toast notifications

### Thesis Execution Module Implementation

**Date**: January 2026
**Status**: Fully implemented

#### Backend Changes

- Added `Thesis` and `ThesisSubmission` models to Prisma schema
- Created thesis module with controller, service, DTOs
- Implemented file upload with Multer (PDF/DOCX, max 50MB)
- Auto-create thesis when registration status becomes VERIFIED
- Added `phase1Deadline` and `phase2Deadline` to Semester model
- Updated semester service to persist deadline fields

#### Frontend Changes

- Created 5 thesis components (StatusCard, DeadlineCard, SubmissionUpload, SubmissionHistory, PhaseIndicator)
- Implemented MyThesis page for students
- Added thesis API service and React Query hooks
- Created TypeScript types for Thesis and ThesisSubmission
- Added "My Thesis" link to student sidebar
- Added thesis progress card to StudentDashboard
- Updated SemesterManagement form to include deadline inputs

#### Data Migration

- Created `seed-thesis.ts` script to generate Thesis records for existing VERIFIED registrations
- Run with: `npx ts-node prisma/seed-thesis.ts`

#### Remaining Tasks

- Instructor view for student theses (optional)
- Email notifications for approaching deadlines (optional)

---

## UI/UX Guidelines

### Theme Colors

- **Primary**: #7C2946 (plum red)
- **Secondary**: Red-based shades (avoid blue, green, orange for decorative elements)
- **Light backgrounds**: `bg-[#7C2946]/5` or `bg-[#7C2946]/10`
- **Borders**: `border-[#7C2946]/10`

### Icon Styling

All icons use Lucide React with:

- **Stroke Width**: Always `strokeWidth={1.5}` (thinner than default)
- **Common Sizes**: `h-3 w-3`, `h-3.5 w-3.5`, `h-4 w-4`, `h-12 w-12`

```tsx
<IconName className="h-4 w-4 text-gray-500" strokeWidth={1.5} />
```

### Button Styling

- **Font**: Always `text-sm font-normal` (no bold buttons)
- **Consistency**: ALL buttons use the same size and weight

```tsx
// Using Button component (already has correct styles)
<Button onClick={handleClick}>Submit</Button>

// Custom inline button
<button className="px-4 py-2 text-sm font-normal text-[#7C2946] border rounded-md">
  Custom Action
</button>
```

### Statistics Display

Use centered card layout with large numbers and colored labels:

```tsx
<div className="grid grid-cols-3 gap-4">
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">
      {value}
    </div>
    <div className="text-sm text-gray-600">Total</div>
  </div>
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">
      {value}
    </div>
    <div className="text-sm text-green-600">Active</div>
  </div>
</div>
```

**Key Rule**: Numbers are ALWAYS gray. Color is applied ONLY to labels.

### Layout Patterns

#### Page Structure

```tsx
<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
  {/* NO PAGE TITLE - sidebar already indicates current page */}

  {/* Semester Selector + Actions */}
  <div className="flex items-center justify-between mb-6">
    <SemesterSelector />
    <div className="flex space-x-3">
      <Button>Action 1</Button>
      <Button>Action 2</Button>
    </div>
  </div>

  {/* Statistics */}
  <div className="grid grid-cols-3 gap-4 mb-6">{/* Stat cards */}</div>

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
    <div
      key={item.id}
      className="bg-white rounded-lg border border-gray-200 border-l-4 border-l-[#7C2946] p-6 hover:shadow-md transition-shadow"
    >
      {/* Card content */}
    </div>
  ))}
</div>
```

### Focus States

**DISABLED GLOBALLY** - Do not add `focus:` classes to form elements. Focus styles are removed via `index.css`.

### Dropdown Components

**Always use custom Dropdown component** - Never use native `<select>` elements (inconsistent styling).

---

## Development Workflow

### Commands

```bash
# Development server
npm run dev

# Build for production
npm run build

# Type checking
npx tsc --noEmit

# Linting
npm run lint
```

### File Structure

```
src/
├── components/
│   ├── common/          # Reusable UI components
│   ├── topics/          # Topic-related components
│   ├── thesis/          # Thesis execution components ✨
│   └── ...
├── contexts/            # React Context providers
├── pages/               # Page components (routes)
│   ├── admin/
│   ├── instructor/
│   └── student/
├── services/            # API services
├── types/               # TypeScript type definitions
├── utils/               # Utility functions
└── App.tsx              # Main app component
```

### Adding New Features

1. **Define Types**: Add TypeScript interfaces in `src/types/`
2. **Create API Service**: Add methods in `src/services/`
3. **Create Components**: Build UI components in `src/components/`
4. **Create Page**: Build page component in `src/pages/`
5. **Add Route**: Register route in `App.tsx`
6. **Update Sidebar**: Add navigation link if needed
7. **Update CLAUDE.md**: Document the new feature ✨

### Testing After Changes

1. Run `npx tsc --noEmit` to check for type errors
2. Test all user flows (student, instructor, admin)
3. Verify semester switching works correctly
4. Check responsive design on mobile
5. Ensure consistent styling with existing pages

---

## Critical Development Rules

> **ALWAYS UPDATE THIS FILE**: When making changes to frontend logic, UI patterns, data models, or adding new features, update this CLAUDE.md file to reflect the changes.

### Before Making Changes

1. Read this CLAUDE.md file to understand current architecture
2. Check existing patterns and components
3. Follow established UI/UX guidelines
4. Ensure TypeScript types match backend

### After Making Changes

1. Update this CLAUDE.md file with new features/changes
2. Run type checking: `npx tsc --noEmit`
3. Test across all user roles
4. Verify semester switching behavior
5. Check mobile responsiveness

---

## Known Issues & Limitations

### Current Limitations

- Instructor thesis view not yet implemented
- No email notifications for deadlines
- No bulk operations for topic creation
- No advanced search/filtering on some pages

### Browser Compatibility

- Tested on Chrome, Firefox, Safari
- Uses modern JavaScript features (ES6+)
- Requires JavaScript enabled

### Performance Considerations

- React Query caches API responses (5 minutes default)
- Large file uploads may be slow on poor connections
- Pagination not implemented on all list views

---

**Last Updated**: January 2026
**Version**: Thesis Execution Module v1.0
