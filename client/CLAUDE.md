# Client CLAUDE.md — CSE Thesis Management System Frontend

> **ALWAYS UPDATE THIS FILE** when you: add/modify features, change types, update API, modify routes, change styling, add hooks/utilities, or add reusable components.

---

## Quick Reference

| Item | Details |
|------|---------|
| **Framework** | React 18 + TypeScript + Vite |
| **Styling** | Tailwind CSS utility-first (no CSS modules) |
| **Icons** | `lucide-react` — always `strokeWidth={1.5}` |
| **Data Fetching** | TanStack React Query |
| **Notifications** | `react-hot-toast` — success toasts in service layer, errors in axios interceptor |
| **Routing** | React Router v6 via `ProtectedRoute` |
| **State** | React Query (server), Context (auth/period), `useState` (local) |

```bash
npm run dev          # Vite dev server
npm run build        # Production build
npx tsc --noEmit     # Type check only
npm run lint         # ESLint
```

---

## CRITICAL: Reuse Before You Build

**Before creating any new component, check these locations first:**

### `src/components/common/` — shared across all roles
| Component | What it does | Key props |
|-----------|-------------|-----------|
| `Button.tsx` | Styled button | `variant` (primary/secondary/danger/success/outline), `size` (sm/md/lg), `isLoading`, `disabled` |
| **`InfoBox.tsx`** | **Collapsible info banner — USE THIS for all instructional/info boxes** | `title` (displayed always), `children` (content shown when expanded), `defaultOpen?` (false), `className?` |
| `Modal.tsx` | Dialog wrapper with close button | `isOpen`, `onClose`, `title`, `size` (sm/md/lg/xl/2xl/4xl/6xl) |
| `ConfirmModal.tsx` | Confirmation dialog | `isOpen`, `onClose`, `onConfirm`, `title`, `message`, `variant` (warning/danger/info/confirm), `isLoading` |
| **`Dropdown.tsx`** | **Custom-styled dropdown — USE THIS, never raw `<select>`** | `options[]`, `value`, `onChange`, `placeholder`, `minWidth`, `disabled` |
| `StatusBadge.tsx` | Application/enrollment status badge with icon | `status` (RegistrationStatus), `size` |
| `CourseTypeSelector.tsx` | PRE_THESIS / THESIS toggle | `value`, `onChange` |
| `CollapsibleText.tsx` | Expandable text block | `text`, `maxLines`; also exports `FormattedLongText` for read-only |
| `LongTextArea.tsx` | Auto-resizing textarea with char/word count | `value`, `onChange`, `label`, `maxLength`, `showCharCount`, `minRows`, `maxRows` |
| `SignatureCanvas.tsx` | Signature drawing pad | `width`, `height`; exposes `isEmpty()`, `clear()`, `toBlob()` |
| `SemesterSelector.tsx` | Period picker (Navbar only — never on pages) | `variant` (navbar/light), `dropdownAlign` |
| `RegistrationPeriodBanner.tsx` | Registration open/closed/upcoming banner | none (reads PeriodContext) |
| `NotificationBell.tsx` | Bell icon with unread badge + dropdown panel | none (self-contained, reads `useNotifications()`) |
| `Layout.tsx` | Navbar + Sidebar wrapper | `children` |
| `Navbar.tsx` | Fixed top bar — includes `NotificationBell` | — |
| `Sidebar.tsx` | Role-based nav links + user info | — |
| `ErrorBoundary.tsx` | Catches rendering errors | `children`, `fallback` |
| **`SortableTableHeader.tsx`** | **Clickable sortable column header — USE THIS for all sortable tables** | `label`, `field`, `currentSortBy`, `currentSortOrder`, `onSort`, `className?` |
| **`TableHeader.tsx`** | **Non-sortable table header — USE THIS for all static `<th>` elements. Matches SortableTableHeader styling exactly.** | `children`, `className?`, `align?` (left/center/right), `title?` |
| **`tableStyles.ts`** | **Shared CSS class constants for table cells, rows, dividers** | `TABLE_STYLES.header`, `.cell` (`px-4 py-2`), `.row`, `.rowSelected`, `.divider`, `.thead` |
| **`SelectionCheckbox.tsx`** | **Row/page checkbox with indeterminate support** | `checked`, `indeterminate?`, `onChange` |
| **`BulkActionsToolbar.tsx`** | **Fixed bottom toolbar for bulk operations — appears when selection > 0** | `selectedCount`, `totalCount`, `selectAllMatching`, `onSelectAll`, `onClearSelection`, `actions: BulkAction[]` |
| **`TablePagination.tsx`** | **Reusable pagination with smart ellipsis — USE THIS for all paginated tables** | `page`, `totalPages`, `total`, `limit`, `onPageChange` |
| **`PageHeader.tsx`** | **Full-width white header bar at top of every page — USE THIS for all page titles. Fixed height, no subtitle/back button — title must match sidebar label exactly.** | `title`, `infoTitle?`, `infoContent?`, `badge?`, `children` (right-side buttons) |

### `src/components/admin/`
`AdminApplicationDetailModal` (inline admin comment editing), `RevokeModal`, `BatchRequirementModal`, `BatchRequirementDetailModal`, `ExcelUploadModal`, `FileUploadZone`, `EnrollmentsTable`, `EnrollmentBatchTable`, `ResolveDiscrepancyModal`, `DiscrepancyCard`, `DiscrepancyFilters`, `DiscrepancyActionModal`, `DiscrepanciesTable`, `UpdateCreditsModal`, `AssignReviewerModal`, `BulkAssignReviewerModal`, `CreateCouncilModal`, `AssignThesesModal`, `ReviewerPlanOverview`, `ReviewerPlanDraftPanel`

### `src/components/instructor/`
`TopicFormModal`, `TemplateFormModal`, `ApplicationReviewModal`, `PreThesisDetailModal`, `InstructorThesisCard`, `InstructorPreThesisCard`, `ThesisDetailModal`, `InstructorSignatureModal`, `ExtraInstructorsForm`, `CriteriaGradeForm`, `GradingRoleTab`

### `src/components/student/`
`ApplicationModal`, `TopicDetailModal`, `RegistrationFormSignatures`, `ThesisGradeCard`

### `src/components/thesis/`
`SubmissionForm`, `SubmissionList`, `ThesisStatusBadge`, `ThesisProgressCard`, `ThesisDeadlineBanner`

### `src/utils/`
| File | Use for |
|------|---------|
| `badges.tsx` | `getCourseTypeBadge()`, `getDiscrepancyTypeBadge()`, `getDiscrepancyStatusBadge()`, `getCourseTypeColor()` |
| `topicAvailability.ts` | `getTopicAvailability(topic, period)` → `{canApply, effectiveStatus, unavailabilityReason}` |
| `studentIdParser.ts` | `parseStudentId(id)` → `{major, program, year}`, `extractStudentIdFromEmail(email)` |
| **`export.ts`** | **`exportFromServer(endpoint, params, filename)` — server CSV download; `exportToCsv(data, columns, filename)` — client-side CSV** |
| **`formatNotification.tsx`** | **`formatNotificationMessage(message)` — replaces raw UPPER_CASE enum values (e.g. `IN_PROGRESS`) with bold, human-readable labels (e.g. **In Progress**). Used by `NotificationBell`.** |

### `src/hooks/` — Reusable Hooks
| Hook | Use for |
|------|---------|
| **`useTableState.ts`** | **Manages sort, page, selection for server-side tables. Returns: `sortBy`, `sortOrder`, `page`, `selectedIds`, `onSort`, `onPageChange`, `toggleRow`, `togglePage`, `selectAll`, `clearSelection`, `resetAll`** |
| `useAdminApplications.ts` | React Query hook for admin pre-thesis applications (server-side pagination/search/sort) |
| `useAdminTopics.ts` | Admin topic hooks: `useAdminTopics`, `useAdminTopicStats`, `useAdminUpdateTopic`, `useAdminDeactivateTopic`, `useAdminDeleteTopic` |
| `useAdminPreThesis.ts` | Admin pre-thesis hooks: `useAdminPreTheses`, `useAdminPreThesisStats` |
| `usePreThesis.ts` | Pre-thesis work hooks: `useMyPreThesis`, `usePreThesisById`, `usePreThesisSubmissions`, `useSubmitPreThesisDeliverable`, `useDeletePreThesisSubmission`, `useInstructorPreTheses` |
| `useDomains.ts` | Domain CRUD hooks: `useDomains`, `useSearchDomains`, `useCreateDomain`, `useUpdateDomain`, `useRemoveDomain`, `useRequestDomain` |
| `useDomainGroups.ts` | Domain group hooks: `useDomainGroups`, `useDomainGroup`, `useCreateDomainGroup`, `useUpdateDomainGroup`, `useDeleteDomainGroup`, `useAddDomainsToGroup`, `useRemoveDomainsFromGroup` |
| `useInstructors.ts` | Instructor hooks: `useInstructors`, `useInstructorProfile`, `useUpdateInstructorProfile`, `usePreRegisterInstructor`, `useAdminUpdateInstructor` |
| `useThesisReviewers.ts` | Reviewer hooks: `useThesisReviewer`, `useReviewerSuggestions`, `useReviewerWorkload`, `useAssignReviewer`, `useRemoveReviewer`, `useBulkReviewerSuggestions`, `useBulkAssignReviewer`, `useGenerateReviewerPlan`, `useApplyReviewerPlan` |
| `useThesisGrades.ts` | Grade hooks: `useMyPendingGrades`, `useThesisGrades`, `usePeriodGradeSummary`, `useSubmitSupervisorGrade`, `useSubmitReviewerGrade`, `useSubmitCommitteeGrade`, `useGradingCriteria` |
| `useDefenseCouncils.ts` | Council hooks: `useDefenseCouncils`, `useDefenseCouncil`, `useCouncilSuggestions`, `useCreateDefenseCouncil`, `useAssignThesesToCouncil`, `useRemoveThesisFromCouncil`, `useDeleteDefenseCouncil` |

**Instructor saved signature** (`instructorService` in `api.ts`):
- `saveSignature(blob)` — upload default signature PNG
- `getSavedSignature()` — returns Blob or null
- `deleteSavedSignature()` — remove saved signature
- `InstructorSignatureModal` shows "Use saved signature" with preview when one exists, plus "Save as my default signature" checkbox when drawing

---

## Design System

### Colors
| Token | Value | Usage |
|-------|-------|-------|
| Primary | `#7C2946` | Buttons, links, active states, navbar, accent borders |
| Primary Hover | `#631d38` | All primary hover states — use this ONE shade |
| Primary Light | `bg-[#7C2946]/10` | Sidebar active bg, light accents |
| Green | `bg-green-100 text-green-800` | Success, verified, completed, registration open |
| Yellow | `bg-yellow-100 text-yellow-800` | Pending, warnings, in-progress |
| Red | `bg-red-100 text-red-800` | Errors, denied — **badges/text only, NEVER buttons** |
| Blue | `bg-blue-100 text-blue-800` | Pre-thesis type, informational |
| Purple | `bg-purple-100 text-purple-800` | Thesis type |
| Indigo | `bg-indigo-100 text-indigo-800` | Execution period status |
| Amber | `bg-amber-100 text-amber-800` | EDUSoft discrepancies |
| Orange | `bg-orange-100 text-orange-800` | Not-enrolled alerts |
| Gray | `bg-gray-100 text-gray-800` | Neutral, revoked, archived, disabled |

### Text Scale
`text-gray-900` headings → `text-gray-700` body → `text-gray-600` captions → `text-gray-500` muted/placeholders → `text-gray-400` disabled

### Cards
```tsx
<div className="bg-white rounded-lg shadow-sm p-6">          // standard
<div className="bg-white rounded-lg shadow-sm border-l-4 border-l-[#7C2946] p-6">  // accent
<div className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow p-6"> // interactive
```
Shadow scale: `shadow-sm` (cards) → `shadow-md` (hover) → `shadow-lg` (modals) → `shadow-xl` (elevated).
Pages use `bg-gray-50`; cards use `shadow-sm`, **not** `border border-gray-200`.

### Stat Cards (Dashboard pages only — DEPRECATED on list/management pages)
**Do NOT add stat card grids to list or management pages.** Stat cards are reserved exclusively for dedicated dashboard views (e.g., `InstructorDashboard`).

On list/management pages, embed counts using the **Filter Bar Count Annotation Pattern** instead (see §Filter Bar Count Annotations below).

The hero-number card markup below exists only for reference; do not introduce it on new list pages:
```tsx
<div className="flex flex-wrap gap-3">
  <div className="min-w-[10rem] rounded-lg shadow-sm p-4 text-left bg-white border-2 border-transparent">
    <span className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap bg-sky-100 text-sky-700">Label</span>
    <div className="text-2xl font-semibold text-gray-900 tabular-nums mt-1.5">{count ?? 0}</div>
  </div>
</div>
```

### Filter Bar (search + dropdowns)
```tsx
<div className="bg-white rounded-lg shadow-sm px-4 py-3">
  <div className="flex flex-wrap items-center gap-3">
    <div className="relative flex-1 min-w-[200px]">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
      <input className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]" />
    </div>
    <Dropdown options={...} value={val} onChange={fn} placeholder="All X" minWidth="140px" />
    {hasFilters && (
      <button onClick={clearAll} className="flex items-center space-x-1 text-xs text-gray-500 hover:text-[#7C2946] px-2 py-2 rounded-md hover:bg-gray-50 transition-colors">
        <X className="h-3.5 w-3.5" strokeWidth={1.5} /><span>Clear</span>
      </button>
    )}
  </div>
</div>
```
**NEVER use raw `<select>`** — always use `Dropdown` from `components/common/Dropdown.tsx`.

### Filter Bar Count Annotations (replaces stat cards on list pages)
Three patterns for embedding counts without hero-number stat cards:

**1. Dropdown option labels with counts** — embed live counts directly in the `label` string:
```tsx
const statusOptions = useMemo(() => [
  { value: '', label: `All (${stats?.total ?? 0})` },
  { value: 'PENDING', label: `Pending (${stats?.pending ?? 0})` },
  { value: 'VERIFIED', label: `Verified (${stats?.verified ?? 0})` },
], [stats]);
<Dropdown options={statusOptions} value={status} onChange={setStatus} placeholder="All" />
```

**2. Compact summary strip** — a single `text-xs` line inside the filter bar for 2-3 action-oriented numbers. Use only metrics the user can act on (not passive totals like "total verified"):
```tsx
{stats && (
  <div className="flex items-center gap-1.5 text-xs text-gray-500 pb-2 border-b border-gray-100">
    <span className="tabular-nums font-medium text-gray-700">{stats.total}</span>
    <span>total</span>
    <span className="text-gray-300">&middot;</span>
    <span className="tabular-nums font-medium text-gray-700">{stats.pending}</span>
    <span>pending</span>
  </div>
)}
```

**3. Contextual alert banner** — for single actionable states, shown only when count > 0:
```tsx
{needsSignature > 0 && (
  <div className="bg-white rounded-lg shadow-sm px-4 py-3 flex items-center gap-2 text-sm text-gray-700">
    <AlertCircle className="h-4 w-4 text-amber-500 flex-shrink-0" strokeWidth={1.5} />
    <span>
      <span className="tabular-nums font-medium">{needsSignature}</span>
      {' '}student{needsSignature !== 1 ? 's are' : ' is'} waiting for your signature.
    </span>
  </div>
)}
```

**Rules**: Max 3 metrics in any strip. Numbers use `tabular-nums font-medium text-gray-700`. Separators use `&middot;` with `text-gray-300`. Never repeat a number that's already visible in the dropdown label.

### Form Inputs
```tsx
className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]"
// NEVER use focus:border-transparent
```
File drop zone: `border-2 border-dashed border-gray-300` idle → `border-[#7C2946] bg-purple-50` dragging.
**NEVER use `font-mono`** on read-only/disabled form fields — use the same `text-sm` sans-serif font as other inputs for visual consistency.
**Form grid alignment**: when labels in a 2-column grid may wrap differently, add `items-end` to the grid so inputs stay aligned regardless of label height.

### Button Rules
- **Always use the `Button` component** — never use raw `<button>` with custom primary/secondary styles. Use `<Button>` from `components/common/Button.tsx` for consistent sizing (`text-sm`, `px-4 py-2`, `rounded-md`, `font-normal`).
- **No full-width buttons** — buttons must be auto-width (`inline-flex`), never `w-full` or `flex-1`. Exception: Login page CTA.
- **No bordered buttons** — never use `border border-gray-300` on buttons. Secondary/outline variants use solid `bg-gray-100 hover:bg-gray-200` (like the logout button). Never use `bg-white border border-*` for button-like elements.
- All non-primary buttons follow the logout button pattern: `bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg`

### Icons
All from `lucide-react`, always `strokeWidth={1.5}`.
Sizes: `h-3` (tiny) `h-3.5` (small) `h-4` (standard) `h-5` (medium) `h-10/h-12` (empty states).
**NEVER use `Eye` icon.** For "view detail", use a `View` text button:
```tsx
<button className="text-sm text-[#7C2946] hover:bg-[#7C2946]/10 font-medium px-3 py-1 rounded-md transition-colors">View</button>
```

### Status Badges Reference
See `StatusBadge.tsx` for application status (PENDING_INSTRUCTOR_REVIEW/INSTRUCTOR_ACCEPTED/INSTRUCTOR_DENIED/VERIFIED/INVALID_CREDITS/NOT_ENROLLED_EDUSOFT/ADMIN_REVOKED).
See `ThesisStatusBadge.tsx` for thesis status (IN_PROGRESS/COMPLETED).
Use `badges.tsx` utilities for course type and discrepancy badges.

### Page Layout
```tsx
<div className="space-y-4">
  <PageHeader title="Page Title">           {/* Full-width white bar; action buttons as children */}
    <Button>Action</Button>
  </PageHeader>
  <div className="bg-white rounded-lg shadow-sm px-4 py-3">/* filter bar (with optional summary strip inside) */</div>
  <div>/* content list/table */</div>
</div>
```
**Every page MUST start with `<PageHeader>`** — it uses `-mt-6 -mx-6 px-6` to sit flush at the top, white bg + bottom border. Fixed height (`py-3.5`), no subtitle or back button — title must match the sidebar label exactly.
- All pages: `<PageHeader title="Sidebar Label" />` or with action buttons as children
- Pages with info panel: add `infoContent={<div>...</div>}` prop
- Detail pages: same title as parent list page, with optional badge
Layout: Navbar `h-14 bg-[#7C2946] z-50` · Sidebar `w-56 top-14` · Main `ml-56 pt-14 bg-gray-50` · Container `max-w-full px-6` (all roles).
**Detail page width**: Detail/single-item pages use `max-w-4xl mx-auto` on their outer wrapper for centered, readable content. List/table pages remain full-width. Form pages (e.g., EditThesisInfo) use `max-w-3xl mx-auto`.

### Information Panel (InfoBox — AWS-style)
`<InfoBox>` renders an inline **"Info"** text link. Clicking it opens a right sidebar panel (slide-in from right, `w-80`, portal) with the title and children content. Inspired by AWS Console's Info panel pattern.
```tsx
<div className="flex items-center gap-3">
  <h1 className="text-2xl font-semibold text-gray-900">Page Title</h1>
  <InfoBox title="Panel title">
    <div className="space-y-4">
      <p>Description paragraph.</p>
      <div>
        <p className="text-xs font-semibold text-gray-900 mb-1.5">Section</p>
        <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
          <li>Point one</li>
        </ul>
      </div>
    </div>
  </InfoBox>
</div>
```
- Place the `<InfoBox>` inline next to a page title or in a filter bar
- Panel content should include: description, workflow steps, rules/constraints
- Close via backdrop click, Escape key, or chevron button
- **Never** use raw `bg-amber-50`, `bg-yellow-50`, or colored info divs for static instructional text

### Common Patterns
**Loading:**
```tsx
<div className="flex items-center justify-center py-20">
  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]"></div>
</div>
```
**Empty state** (always in a white card — never bare centered div on `bg-gray-50`):
```tsx
<div className="bg-white rounded-lg shadow-sm p-8 text-center">
  <Icon className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
  <p className="text-sm text-gray-600">No records found.</p>
  {/* Optional action link: */}
  <Link className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] mt-2 inline-block transition-colors">Action</Link>
</div>
```
When inside an existing card (e.g., table area), omit outer card and use `py-8` padding.
Icon: `text-gray-300` (not `text-gray-400`). Text: `text-sm text-gray-600`.
**Table:** `<thead className="bg-gray-50">` · `<tbody className="divide-y divide-gray-100">` · `<tr className="hover:bg-gray-50/50">`. Headers use `<TableHeader>` (static) or `<SortableTableHeader>` (sortable) — both render `text-xs font-medium text-gray-500` with `px-4 py-2` (sentence case, no uppercase). Data cells: `px-4 py-2`. Last column: empty `<TableHeader />` (no "Actions" label) with `View` text button. All edit/delete/revoke actions go in the detail modal footer. Selected rows: `bg-[#7C2946]/5`.

**Sortable table pattern:**
```tsx
import SortableTableHeader from '../../components/common/SortableTableHeader';
import TableHeader from '../../components/common/TableHeader';
import SelectionCheckbox from '../../components/common/SelectionCheckbox';
import TablePagination from '../../components/common/TablePagination';
import BulkActionsToolbar from '../../components/common/BulkActionsToolbar';
import { useTableState } from '../../hooks/useTableState';

const table = useTableState({ defaultSortBy: 'createdAt', defaultSortOrder: 'desc' });
// Pass table.sortBy, table.sortOrder to API hook
// Use table.toggleRow, table.togglePage, table.selectedIds for selection
// Render <SortableTableHeader> (sortable), <TableHeader> (static), <SelectionCheckbox>, <TablePagination>
// Data cells: className="px-4 py-2" — NEVER use py-3 or larger
// Non-sortable headers: <TableHeader>Label</TableHeader> — NEVER use raw <th> with custom classes
```

**Modal rules:**
- Always use `<Modal>` from common — never inline custom modal markup
- Read-only detail modals: X close only, **no** redundant Cancel/Close button at bottom
- Action modals (revoke, resolve): Cancel button at bottom is appropriate
- Destructive buttons (`variant="danger"`) = same `#7C2946` color — **never `red-600`**
- Inline destructive icons: `text-gray-500 hover:text-[#7C2946]` — **never `text-red-*`**

**Toast notifications (react-hot-toast):**
- Position: `bottom-right` — toasts render at the bottom-right corner of the viewport
- Left border accent: success = `#16a34a` green, error = `#7C2946` maroon
- Max width: `340px`, font size `13px`, border-radius `8px`
- Duration: success 3s, error 5s, default 4s
- **NEVER change `containerStyle.top`** — this prevents toasts from covering the navbar

---

## Architecture

### System Overview
Two parallel workflows:
```
Pre-Thesis (student-initiated): Browse topics → Apply → Instructor reviews → Admin verifies → Submit deliverables
Thesis (instructor-initiated):  Create thesis → Assign students → Admin verifies → Submit deliverables → Signatures
```
Period lifecycle: `PLANNING → REGISTRATION → REVIEW → VERIFICATION → EXECUTION → ARCHIVED`

### Global State
| Context | Hook | Key exports |
|---------|------|-------------|
| `AuthContext` | `useAuth()` | `user`, `login`, `logout` |
| `PeriodContext` | `usePeriod()` | `currentPeriod`, `canApply`, `canReview`, `canVerify`, `isPeriodRoute` |

**URL-driven period context**: The selected period is synced to `?periodId=xxx` in the URL, making period selection shareable and bookmarkable. PeriodContext reads from the URL on load and writes to the URL when the period changes.
- `NON_PERIOD_ROUTES` (exported from PeriodContext): `/admin/semesters`, `/admin/domains`, `/admin/instructors` — these routes hide the period selector and have no `periodId` in the URL
- `isPeriodRoute`: boolean indicating whether the current route is period-scoped
- Sidebar links automatically include `?periodId=xxx` for period-scoped routes
- `SemesterSelector` renders **once** in Navbar only, hidden on non-period routes. Pages always read `usePeriod().currentPeriod` — never add a selector to a page.

### Notification System

Real-time notifications via Socket.io + persistent storage via REST API.

**Hooks**:
- `useNotificationSocket(onNotification, onUnreadCount)` — Socket.io connection to `/notifications` namespace with JWT auth
- `useNotifications()` — Combined React Query + Socket hook. Exposes: `notifications`, `unreadCount`, `markAsRead(id)`, `markAllAsRead()`, `page`, `setPage`, `totalPages`, `isLoading`

**Architecture**:
```
Backend Socket.io (/notifications namespace)
  ↓ real-time push
useNotificationSocket → invalidates React Query cache
  ↓
useNotifications → NotificationBell UI
```

**React Query cache keys**:
```typescript
['notifications', 'unread-count']      // Unread badge count
['notifications', 'list', page]        // Paginated notification list
```

### API Client (`src/services/api.ts`)
Axios instance with `baseURL: VITE_API_BASE_URL`.
- Request interceptor: adds `Authorization: Bearer {token}`
- Response interceptor: handles 401 (auto-logout), 403, 404, 409, 500 with toast
- File downloads: `responseType: "blob"` → `URL.createObjectURL` → anchor click → revoke URL
- File uploads: `FormData` with `Content-Type: multipart/form-data`
- **Toast rule**: success toasts in service methods, error toasts in interceptor — no duplicates

### React Query Cache Keys
```typescript
['my-applications', periodId]               // student's own apps
['all-applications', filters]               // admin view
['instructor-applications', filters]        // instructor view
['pending-reviews', periodId]
['pre-thesis', 'my', periodId]                 // student's active pre-thesis
['pre-thesis', 'detail', id]                   // pre-thesis by ID
['pre-thesis', 'submissions', preThesisId]     // pre-thesis submissions
['pre-thesis', 'instructor-students', periodId] // instructor's pre-thesis students
['pre-thesis-application-detail', id]
['thesis', 'my-thesis', periodId]
['thesis', 'detail', id]
['thesis', 'submissions', thesisId]
['thesis', 'instructor-students', periodId]
['thesis', 'stats', periodId]
['topics', filters]
['instructor-topics', periodId]
['templates', includeInactive]
['periods', 'withStats', page, limit]
['periods', 'current-with-stats']           // Active period with aggregated stats (30s staleTime)
['batch-requirements', filters]
['thesis-enrollment-stats', periodId]       // stats by status (30s staleTime) — admin enrollment verification stats for theses
['enrollment-batches', periodId, courseType, page, limit]
['course-enrollments', periodId, courseType, batchId, page, limit]  // includes sortBy, sortOrder, creditsFilter
['verification-discrepancies', filters]
['discrepancy-statistics', periodId]
['notifications', 'unread-count']           // Notification badge count
['notifications', 'list', page]            // Paginated notification list
['domains', filters]                       // Domain catalog (paginated)
['domains', 'search', query]               // Domain search results
['domain-groups', filters]                 // Domain groups (paginated)
['domain-group', id]                       // Single domain group detail
['instructors']                            // Instructor directory
['instructor-profile']                     // Own instructor profile
['thesis-reviewer', thesisId]              // Reviewer for a thesis
['reviewer-suggestions', thesisId]         // Reviewer suggestions (single thesis)
['reviewer-suggestions', 'bulk', ...ids]  // Reviewer suggestions (multiple theses)
['reviewer-workload', periodId]            // Reviewer workload summary
// Note: generate-plan and apply-plan are mutations (no cache key)
['thesis-grades', thesisId]                // Grades for a thesis
['my-pending-grades', periodId]            // Instructor's pending grades (by role)
['period-grade-summary', periodId]         // All thesis grades for a period
['defense-councils', periodId]             // Councils for a period
['defense-council', id]                    // Single council detail
['council-suggestions', periodId]          // Council member suggestions (admin)
['grading-criteria']                        // 7 grading criteria definitions used by all grade types (staleTime: Infinity)
```
Mutation pattern: invalidate related keys on `onSuccess`.
`useUpdateEnrollmentCredits` invalidates: `course-enrollments`, `thesis`, `thesis-enrollment-stats`, `all-applications`, `verification-discrepancies`.
StaleTime: 0 (default) except `useMyThesis`/`useInstructorStudents` (2min), `useThesisStats`/`useAllPeriods` (5min), `useThesisEnrollmentStats` (30s).

### Bulk Mutation Hooks
| Hook | Module | Invalidates |
|------|--------|-------------|
| `useBulkReviewApplications` | `useApplications.ts` | `instructor-applications`, `pending-reviews`, `my-students`, `topics`, `instructor-topics` |
| `useBulkDeleteEnrollments` | `useCourseEnrollments.ts` | `course-enrollments` |
| `useBulkUpdateCredits` | `useCourseEnrollments.ts` | `course-enrollments` |
| `useBulkRevokeThesisEnrollments` | `useThesis.ts` | `thesis`, `thesis-enrollment-stats` |
| `useVerifyThesisEnrollment` | `useThesis.ts` | `thesis`, `thesis-enrollment-stats` |
| `useRevokeThesisEnrollment` | `useThesis.ts` | `thesis`, `thesis-enrollment-stats` |
| `useBulkMarkSubmitted` | `useThesis.ts` | `thesis` (all thesis queries) |
| `useMarkDropped` | `useThesis.ts` | `thesis` (detail + all) |
| `useBulkResolveDiscrepancies` | `useVerificationDiscrepancies.ts` | `verification-discrepancies`, `discrepancy-statistics` |
| `useBulkIgnoreDiscrepancies` | `useVerificationDiscrepancies.ts` | `verification-discrepancies`, `discrepancy-statistics` |
| `useResolveDiscrepancyWithAction` | `useVerificationDiscrepancies.ts` | `verification-discrepancies`, `discrepancy-statistics` |
| `useBulkDiscrepancyAction` | `useVerificationDiscrepancies.ts` | `verification-discrepancies`, `discrepancy-statistics` |

---

## Routes & Sidebar Navigation

### Route Map
**Student** (`"student"` role): `/student` · `/student/topics` · `/student/pre-thesis/:id` · `/student/my-pre-thesis` · `/student/my-thesis`

**Instructor** (`"instructor"` role): `/instructor/applications` · `/instructor/pre-thesis-students` · `/instructor/student-theses` · `/instructor/grading` · `/instructor/topics` · `/instructor/templates` · `/instructor/create-thesis`

**Admin** (`"admin"` / `"department"` role): `/admin` · `/admin/thesis-management` · `/admin/thesis-management/:id` · `/admin/semesters` · `/admin/batch-requirements` · `/admin/course-enrollments` · `/admin/verification-discrepancies` · `/admin/defense-councils`

**Shared**: `/thesis/:id/edit` (students & instructors) · `/login` · `/auth/callback`

Default redirects: student→`/student` · instructor→`/instructor/applications` · admin→`/admin`

### Sidebar Items
| Role | Icon | Label | Path |
|------|------|-------|------|
| Student | Search | Pre-Thesis Topics | `/student/topics` |
| Student | FileText | Pre-Thesis Applications | `/student` |
| Student | GraduationCap | My Pre-Thesis | `/student/my-pre-thesis` |
| Student | FileEdit | My Thesis | `/student/my-thesis` |
| Instructor | ClipboardList | Pre-Thesis Applications | `/instructor/applications` |
| Instructor | FileText | Student Pre-Theses | `/instructor/pre-thesis-students` |
| Instructor | Users | Student Theses | `/instructor/student-theses` |
| Instructor | FilePlus | Create Thesis | `/instructor/create-thesis` |
| Instructor | BookOpen | My Semester Topics | `/instructor/topics` |
| Instructor | PenLine | Grading | `/instructor/grading` |
| Instructor | BookTemplate | My Topic Templates | `/instructor/templates` |
| Admin | ClipboardList | Pre-Thesis Applications | `/admin` |
| Admin | FileStack | Thesis Management | `/admin/thesis-management` |
| Admin | Calendar | Periods | `/admin/semesters` |
| Admin | Calculator | Batch Credit Req. | `/admin/batch-requirements` |
| Admin | Database | Course Enrollments | `/admin/course-enrollments` |
| Admin | AlertTriangle | Discrepancies | `/admin/verification-discrepancies` |
| Admin | Globe | Research Domains | `/admin/domains` |
| Admin | UserCheck | Instructor Directory | `/admin/instructors` |
| Admin | Shield | Defense Committees | `/admin/defense-councils` |

Active: `bg-[#7C2946]/10 text-[#7C2946]` · Inactive: `text-gray-600 hover:bg-gray-100`

---

## Key Conventions

- **No `<select>`** — use `Dropdown` from `components/common/`
- **No `Eye` icon** — use `View` text button or `FileText` + "View Details" in menus
- **No `red-600` buttons** — danger buttons use `variant="danger"` = `#7C2946`
- **No `text-red-*` for inline icons** — use `text-gray-500 hover:text-[#7C2946]`
- **No `SemesterSelector` on pages** — Navbar only
- **No `focus:border-transparent`** — always keep visible border on focus
- **Role strings** always lowercase: `"student"`, `"instructor"`, `"admin"`
- **Pagination**: API limit 100, client displays 10/page
- **Modals**: all forms in modals, not separate pages
- **Adding a feature**: types → `api.ts` service → hook → component → page → route → sidebar → update CLAUDE.md
- **No raw enum values in user-facing text** — never display `UPPER_CASE_SNAKE` status values (e.g. `IN_PROGRESS`, `PENDING_INSTRUCTOR_REVIEW`) directly to users. Convert to human-readable form (e.g. "In Progress", "Pending Instructor Review") and make them **bold**. For notifications, use `formatNotificationMessage()` from `utils/formatNotification.tsx`. For other UI, use `humanize()` or a similar formatter.

---

## Key Types

```typescript
type UserRole = "student" | "instructor" | "admin"
type PeriodStatus = "PLANNING" | "REGISTRATION" | "REVIEW" | "VERIFICATION" | "EXECUTION" | "ARCHIVED"
type RegistrationStatus = "PENDING_INSTRUCTOR_REVIEW" | "INSTRUCTOR_ACCEPTED" | "INSTRUCTOR_DENIED"
  | "VERIFIED" | "INVALID_CREDITS" | "NOT_ENROLLED_EDUSOFT" | "ADMIN_REVOKED" | "PENDING_CREDIT_UPDATE"
type PreThesisStatus = "IN_PROGRESS"
type ThesisStatus = "IN_PROGRESS" | "SUBMITTED" | "PHASE1_GRADING" | "ELIGIBLE_FOR_DEFENSE" | "NOT_ELIGIBLE" | "DEFENSE_SCHEDULED" | "COMPLETED" | "FAILED" | "DROPPED"
type CourseType = "PRE_THESIS" | "THESIS"
type TopicType = "DCLV" | "DACN" | "DAMHKTMT" | "LVTN" | "DATN"
type TopicStatus = "ACTIVE" | "INACTIVE" | "FULL"
type SubmissionType = "REPORT" | "REPOSITORY"
// Enrollment types: src/types/enrollment.ts (CourseEnrollment[credits: number|null], EnrollmentBatch, VerificationDiscrepancy, DiscrepancyStatistics, DiscrepancyAction)
// ThesisEnrollmentStatus includes PENDING_CREDIT_UPDATE
// BulkAssignReviewerResponse: { succeeded: string[], failed: { id: string, reason: string }[] }
// Grading criteria types (used by all grade types: SUPERVISOR, REVIEWER, COUNCIL):
// CommitteeCriterion: { index, maxScore, description }
// CommitteeCriteriaScore: { criterionIndex, maxScore, score }
// ThesisGrade.criteria?: CommitteeCriteriaScore[] — populated for all grade types
// PendingGradeThesis.existingGrade now includes optional criteria?: CommitteeCriteriaScore[]
// Domain fields: PreThesisTopic.domains?, Thesis.domains?, TopicTemplate.domains? — all { id, name }[]
// Domain form fields: TopicFormData.domainIds?, TopicTemplateFormData.domainIds?, CreateManualThesisData.domainIds?, UpdateThesisInfoData.domainIds?
// Domain: includes needsGroupClassification (boolean) — AI auto-classification pending flag
// DomainGroup: { id, name, description?, _count?: { members }, members?: { domain: Domain }[] }
// ReviewerSuggestion: includes domainMatchCount, domainGroupMatchCount, domainScore
// ReviewerPlanThesis: includes domainMatchCount, domainGroupMatchCount, domainScore
// CouncilSuggestion: includes domainCoverageCount, domainGroupCoverageCount, domainScore
// All main types: src/types/index.ts
// Notification types: src/types/notification.ts
```

**Notification types** (`src/types/notification.ts`):
```typescript
type NotificationPriority = "HIGH" | "MEDIUM" | "LOW"
type NotificationType =
  | "NEW_APPLICATION" | "APPLICATION_ACCEPTED" | "APPLICATION_DENIED" | "APPLICATION_REVOKED"
  | "VERIFICATION_VERIFIED" | "VERIFICATION_INVALID_CREDITS" | "VERIFICATION_NOT_ENROLLED" | "VERIFICATION_PENDING_CREDIT"
  | "THESIS_CREATED" | "THESIS_COMPLETED" | "DELIVERABLE_SUBMITTED"
  | "SIGNATURE_UPLOADED" | "ALL_SIGNATURES_COMPLETE" | "SIGNATURE_DELETED"
  | "PERIOD_REGISTRATION_OPEN" | "PERIOD_REVIEW_STARTED" | "PERIOD_VERIFICATION_STARTED" | "PERIOD_EXECUTION_STARTED"
  | "AUTO_TRANSITION_BLOCKED"
  | "BATCH_PROCESSING_COMPLETE" | "DISCREPANCY_DETECTED" | "ENROLLMENT_REVOKED" | "MANUAL_CREDIT_UPDATE"

interface AppNotification {
  id: string
  userId: string
  type: NotificationType
  priority: NotificationPriority
  title: string
  message: string
  isRead: boolean
  readAt?: string
  entityId?: string
  entityType?: string
  metadata?: Record<string, unknown>
  createdAt: string
}
```

### Period Creation

Period creation uses structured dropdowns instead of free-text inputs:
- **Academic Year**: dropdown (current year ± 1)
- **Semester**: select (1, 2, or 3 for Summer), enabled after year selection
- **Code**: auto-generated (`SEM{semester}-{y1last2}{y2last2}`), shown as read-only preview
- **Name**: auto-generated on backend (`Semester {1|2}` or `Summer Semester`), not in form

`PeriodFormData` has `semester: number` and `academicYear: string` (no `code`/`name`). When editing, academic year and semester are read-only. `UpdatePeriodDto` excludes `semester` and `academicYear`.

### Period Date Inputs

All period date fields use `type="date"` (date-only, no time picker). Dates are normalized to midnight UTC on the backend. The `autoTransition` boolean controls whether the server cron auto-transitions the period when phase deadlines pass.

---

### API Service Methods (Bulk & Export)

```typescript
// courseEnrollmentService (api.ts)
courseEnrollmentService.getEnrollments({ ..., sortBy, sortOrder, creditsFilter })
courseEnrollmentService.bulkDelete(ids: string[])
courseEnrollmentService.bulkUpdateCredits(ids: string[], credits: number)

// thesisService admin enrollment methods (api.ts)
thesisService.getEnrollmentStats(periodId: string)
thesisService.verifyEnrollment(thesisId, { status, adminComment?, creditsVerified? })
thesisService.revokeEnrollment(thesisId, comment?: string)
thesisService.bulkRevokeEnrollments(thesisIds: string[], comment?: string)

// verificationDiscrepancyService (api.ts)
verificationDiscrepancyService.bulkResolve(ids: string[], resolution: string)
verificationDiscrepancyService.bulkIgnore(ids: string[])
verificationDiscrepancyService.resolveWithAction(id: string, data: { resolution: string, action?: DiscrepancyAction })
verificationDiscrepancyService.addNote(id: string, data: { note: string })
verificationDiscrepancyService.bulkAction(data: { ids: string[], action: DiscrepancyAction, resolution?: string })

// applicationService (api.ts)
applicationService.getAll({ ..., search, sortBy, sortOrder })

// Export utility (utils/export.ts)
exportFromServer(endpoint: string, params: Record<string, string>, filename: string)
exportToCsv(data: Record<string, unknown>[], columns: {key, header}[], filename: string)
```

---

**Last Updated**: May 10, 2026 — Admin pre-thesis topics & pre-thesis management pages. New pages: `PreThesisTopics` (admin/) — topic list with filters (status, type, instructor, search), sortable table, edit/deactivate/delete actions with modals. `PreThesisManagement` (admin/) — ongoing pre-theses with expandable submission rows, instructor filter, search. New hooks: `useAdminTopics.ts` (`useAdminTopics`, `useAdminTopicStats`, `useAdminUpdateTopic`, `useAdminDeactivateTopic`, `useAdminDeleteTopic`), `useAdminPreThesis.ts` (`useAdminPreTheses`, `useAdminPreThesisStats`). New API: `topicService.adminGetAll/adminGetStats/adminUpdate/adminDeactivate/adminDelete`, `adminPreThesisService.getAll/getStats`. New routes: `/admin/pre-thesis-topics`, `/admin/pre-thesis-management`. Nav groups updated: admin "Pre-Thesis" section now has Topics, Applications, Pre-Thesis Management. Type changes: `PreThesis` added `application?: { id: string; status: string }` and `_count?: { submissions: number }`; `PreThesisTopic._count` updated to include `applications` and `preTheses`.

**Last Updated (previous)**: May 9, 2026 — Admin edit feature. New components: `EditInstructorModal` (admin/), `EditThesisInfoModal` (admin/). New hooks: `useAdminUpdateInstructor` (useInstructors.ts), `useAdminUpdateThesisInfo` (useThesis.ts), `useAdminUpdateApplication` (useAdminApplications.ts). New API methods: `instructorService.adminUpdate()`, `thesisService.adminUpdateThesisInfo()`, `applicationService.adminUpdate()`. UI changes: `InstructorDirectory` — edit pencil button per row; `AdminThesisDetail` — edit pencil button in thesis header card; `AdminApplicationDetailModal` — inline admin comment editing (Add/Edit Comment). `UpdateThesisInfoData` type extended with `notes` and `extraInstructors` fields.

**Last Updated (previous)**: May 6, 2026 — Reviewer assignment export feature. `ReviewerPlanThesis` type now includes `studentUserId`. Two new export buttons: `ReviewerPlanDraftPanel` has "Export" button (saves draft then exports via `GET /thesis-grades/export/reviewer-plan`); `ThesisManagement.tsx` has "Export Reviewer List" button (exports applied assignments via `GET /thesis-grades/export/reviewer-assignments`). Both produce XLSX with 6 columns (No., Thesis Title, Student ID, Student Name, Supervisor, Reviewer).

**Last Updated (previous)**: May 6, 2026 — Instructor grading page upgrade. `useMyPendingGrades` renamed to `useMyGrades`, cache key changed from `["my-pending-grades", periodId]` to `["my-grades", periodId]`. API method renamed from `getMyPendingGrades` to `getMyGrades`, endpoint changed from `/thesis-grades/my-pending` to `/thesis-grades/my-grades`. `PendingGradeThesis` type now includes `isEditable: boolean`. `InstructorGrading.tsx` now shows all grading theses (not just pending), with: filter toggle (All / Pending only) per tab, `ThesisStatusBadge` component showing thesis status inline, lock icon when `isEditable: false` (phase 1 locked after committee assigned), and CriteriaGradeForm opens in read-only mode when locked. Empty state message updated. Council tab also shows COMPLETED/FAILED theses.

**Last Updated (previous)**: May 3, 2026 — Grade export feature. Export buttons added to 3 pages: `ThesisManagement.tsx` (Phase 1 grade summary XLSX), `InstructorGrading.tsx` (supervisor/reviewer DOCX per thesis + committee member grade sheet XLSX), `DefenseCommittees.tsx` (committee grade summary XLSX). All use `exportFromServer()` from `utils/export.ts`. Export buttons use `isLoading` state for loading indicators.

**Last Updated (previous)**: May 3, 2026 — Save Draft feature for reviewer plans and committee suggestions. New types: `SuggestionDraft<T>`, `ReviewerPlanDraft`, `CommitteeDraft`, `GenerateDraftResponse` (now includes optional `warnings`), `GenerationOverview` (now has `phase1GradingCount`, `canApply`). New hooks: `useSaveReviewerPlanDraft`, `useReviewerPlanDraft`, `useDeleteReviewerPlanDraft`, `useSaveCommitteeDraft`, `useCommitteeDraft`, `useDeleteCommitteeDraft`. New React Query keys: `["reviewer-plan-draft", periodId]`, `["committee-draft", periodId]`. `ReviewerPlanOverview` shows saved draft banner with Load/Discard + overwrite confirm. `ReviewerPlanDraftPanel` has Save Draft button and staleness warning banner; Apply Plan disabled when stale. `CommitteeGenerationOverview` handles draft loading/overwrite. `DraftReviewPanel` shows staleness and phase1-grading banners; canApply gates Create All. `DefenseCommittees` state changed to `{ drafts, canApply, warnings }`. `ThesisManagement` state changed to `{ plan, warnings }`.

**Last Updated (previous)**: May 3, 2026 — `useMyThesis` hook now has `enabled: !!periodId` — query is disabled until PeriodContext resolves. This prevents stale thesis data from a previous period flashing before the current period ID is available.

**Last Updated (previous)**: April 25, 2026 — Reviewer & committee generation upgrades: `ReviewerPlanOverview` now has instructor picker (available reviewers config) with "Add all active" button. `CouncilGenerationOverview` now has chair candidate picker with per-chair max committee cap. Both pages extracted to dedicated config sub-views with breadcrumb navigation. `DefenseCouncils` list view now has `PageHeader` + "Generate Committees" button leading to config sub-view. Backend: `GenerateReviewerPlanDto.availableReviewerIds`, `GenerateCouncilsDto.chairCandidates` (with `maxCouncils`). Council algorithm: chair-supervisor exclusion rule, balanced chair assignment.

**Last Updated (previous)**: April 25, 2026 — UI terminology: all user-facing "Council" labels renamed to "Committee" (sidebar, page titles, modals, toasts, info panels, role tabs). API endpoints, TypeScript type names, hook names, variable names, and React Query cache keys remain `council`/`Council` — only display strings changed. Sidebar label for `/admin/defense-councils` is now "Defense Committees". Grading role tab "As Council Member" → "As Committee Member". Phase 2 section label "Defense Council" → "Defense Committee".

**Last Updated (previous)**: April 25, 2026 — AI domain auto-classification: added `needsGroupClassification` to `Domain` type. `DomainManagement` Domains tab shows "Pending AI" badge (yellow, `Sparkles` icon) for domains awaiting classification.

**Last Updated (previous)**: April 18, 2026 — Added domain fields to PreThesisTopic, Thesis, TopicTemplate types and forms (TopicFormModal, TemplateFormModal, CreateThesis, EditThesisInfo). DomainSearchSelect added to topic/template/thesis forms. Domain tags displayed on BrowsePreThesisTopics. Stat cards are now reserved for dashboard-only pages (InstructorDashboard). List pages use: (1) status counts embedded in Dropdown option labels e.g. `"In Progress (12)"`, (2) compact summary strips (`text-xs text-gray-500` with middot separators) inside the filter bar for action-oriented counts on admin pages, (3) contextual alert banners for single action-required states. `DiscrepancyStatistics.tsx` component deleted (no longer used).
