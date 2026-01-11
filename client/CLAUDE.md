# Always update this CLAUDE.md file to be up-to-date with the context


# Problem-Solving Approach
- **NO TEMPORARY FIXES**: Do not provide temporary or quick fixes just to make something work. Always understand the root cause of the problem first.
- Before implementing a solution, explain the problem and proposed solution, then ask for confirmation.
- Provide robust, production-ready solutions that follow best practices.
- If multiple approaches exist, present them with pros/cons and let the user choose.

## Recent Architectural Improvements (Jan 2026)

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

**Implementation Pattern**:
```tsx
<div className="grid grid-cols-3 gap-4">
  {/* Total - Gray label for neutral */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{value}</div>
    <div className="text-sm text-gray-600">Total</div>
  </div>
  
  {/* Active/Accepted - Green label for positive */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{value}</div>
    <div className="text-sm text-green-600">Active</div>
  </div>
  
  {/* Pending - Yellow label for waiting */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{value}</div>
    <div className="text-sm text-yellow-600">Pending</div>
  </div>
  
  {/* Full/Invalid - Red label for attention */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{value}</div>
    <div className="text-sm text-red-600">Full</div>
  </div>
  
  {/* Theme-specific - Brand color for special metrics */}
  <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
    <div className="text-3xl font-semibold text-gray-900 mb-2 tabular-nums">{value}</div>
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
window.dispatchEvent(new CustomEvent('auth-login'));
window.dispatchEvent(new CustomEvent('auth-logout'));

// Listening to events (SemesterContext, other contexts)
useEffect(() => {
  const handleAuthChange = () => {
    // React to authentication changes
  };
  
  window.addEventListener('auth-login', handleAuthChange);
  window.addEventListener('auth-logout', handleAuthChange);
  
  return () => {
    window.removeEventListener('auth-login', handleAuthChange);
    window.removeEventListener('auth-logout', handleAuthChange);
  };
}, [dependencies]);
```

**Benefits**: Decoupled architecture, contexts don't need direct references to each other, easy to add new listeners.


# Theme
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
- **Consistency**: All icons across the app should have strokeWidth={1.5} for visual harmony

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
import { getTopicAvailability } from '../../utils/topicAvailability';

const availability = getTopicAvailability(topic, currentSemester, isRegistrationOpen);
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

