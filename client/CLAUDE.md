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
| **`InfoBox.tsx`** | **AWS-style info panel (right sidebar slide-in)** | `title`, `children`, `defaultOpen?`, `className?` |
| `Modal.tsx` | Dialog wrapper | `isOpen`, `onClose`, `title`, `size` (sm/md/lg/xl/2xl/4xl/6xl) |
| `ConfirmModal.tsx` | Confirmation dialog | `isOpen`, `onClose`, `onConfirm`, `title`, `message`, `variant` (warning/danger/info/confirm), `isLoading` |
| **`Dropdown.tsx`** | **Custom dropdown — USE THIS, never raw `<select>`** | `options[]`, `value`, `onChange`, `placeholder`, `minWidth`, `disabled` |
| `StatusBadge.tsx` | Application status badge with icon | `status` (RegistrationStatus), `size` |
| `CourseTypeSelector.tsx` | PRE_THESIS / THESIS toggle | `value`, `onChange` |
| `CollapsibleText.tsx` | Expandable text block | `text`, `maxLines`; also exports `FormattedLongText` |
| `LongTextArea.tsx` | Auto-resizing textarea with char/word count | `value`, `onChange`, `label`, `maxLength`, `showCharCount`, `minRows`, `maxRows` |
| `SignatureCanvas.tsx` | Signature drawing pad | `width`, `height`; exposes `isEmpty()`, `clear()`, `toBlob()` |
| `SemesterSelector.tsx` | Period picker (**Navbar only — never on pages**) | `variant` (navbar/light), `dropdownAlign` |
| `RegistrationPeriodBanner.tsx` | Registration open/closed/upcoming banner | none (reads PeriodContext) |
| `NotificationBell.tsx` | Bell icon with unread badge + dropdown | none (self-contained) |
| `Layout.tsx` / `Navbar.tsx` / `Sidebar.tsx` | App shell | — |
| `ErrorBoundary.tsx` | Catches rendering errors | `children`, `fallback` |
| **`SortableTableHeader.tsx`** | **Clickable sortable column header** | `label`, `field`, `currentSortBy`, `currentSortOrder`, `onSort`, `className?` |
| **`TableHeader.tsx`** | **Non-sortable `<th>` — USE THIS instead of raw `<th>`** | `children`, `className?`, `align?`, `title?` |
| **`tableStyles.ts`** | **Shared CSS constants** | `TABLE_STYLES.header`, `.cell` (`px-4 py-2`), `.row`, `.rowSelected`, `.divider`, `.thead` |
| **`SelectionCheckbox.tsx`** | **Row/page checkbox with indeterminate** | `checked`, `indeterminate?`, `onChange` |
| **`TablePagination.tsx`** | **Pagination with smart ellipsis** | `page`, `totalPages`, `total`, `limit`, `onPageChange` |
| **`PageHeader.tsx`** | **Right-side action bar + optional back button.** Page *titles* are rendered by the Navbar breadcrumb (`utils/navGroups.ts` → `getPageBreadcrumb`), NOT by this component. Renders nothing unless `children`, `badge`, or `parentPath` is set. | `children` (right-side buttons), `badge?`, `parentTitle?`, `parentPath?` (`title` is accepted for readability but not rendered) |
| **`PeriodStatusBadge.tsx`** | **Neutral period-status badge (gray body + colored phase dot, §4)** | `status` (PeriodStatus), `size?` (sm/md), `className?` |

### `src/components/admin/`
`AdminApplicationDetailModal`, `RevokeModal`, `BatchRequirementModal`, `BatchRequirementDetailModal`, `ExcelUploadModal`, `FileUploadZone`, `EnrollmentsTable`, `EnrollmentBatchTable`, `ResolveDiscrepancyModal`, `DiscrepancyCard`, `DiscrepancyFilters`, `DiscrepancyActionModal`, `DiscrepanciesTable`, `UpdateCreditsModal`, `AssignReviewerModal`, `BulkAssignReviewerModal`, `CreateCouncilModal`, `AssignThesesModal`, `ReviewerPlanOverview`, `ReviewerPlanDraftPanel`

### `src/components/instructor/`
`TopicFormModal`, `ApplicationReviewModal`, `PreThesisDetailModal`, `InstructorThesisCard`, `InstructorPreThesisCard`, `ThesisDetailModal`, `InstructorSignatureModal`, `ExtraInstructorsForm`, `CriteriaGradeForm`, `GradingRoleTab`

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
| **`export.ts`** | **`exportFromServer(endpoint, params, filename)` — server CSV/XLSX; `exportToCsv(data, columns, filename)` — client-side CSV** |
| **`formatNotification.tsx`** | **`formatNotificationMessage(message)` — replaces UPPER_CASE enums with bold human labels** |

### `src/hooks/`
| Hook | Use for |
|------|---------|
| **`useTableState.ts`** | **Sort, page, selection for server-side tables** |
| `useAdminApplications.ts` | Admin pre-thesis applications (server-side pagination/search/sort) |
| `useAdminTopics.ts` | `useAdminTopics`, `useAdminTopicStats`, `useAdminUpdateTopic`, `useAdminDeactivateTopic`, `useAdminDeleteTopic` |
| `useAdminPreThesis.ts` | `useAdminPreTheses`, `useAdminPreThesisStats` |
| `usePreThesis.ts` | `useMyPreThesis`, `usePreThesisById`, `usePreThesisSubmissions`, `useSubmitPreThesisDeliverable`, `useDeletePreThesisSubmission`, `useInstructorPreTheses` |
| `useDomains.ts` | Domain CRUD: `useDomains`, `useSearchDomains`, `useCreateDomain`, `useUpdateDomain`, `useRemoveDomain`, `useRequestDomain` |
| `useDomainGroups.ts` | `useDomainGroups`, `useDomainGroup`, `useCreateDomainGroup`, `useUpdateDomainGroup`, `useDeleteDomainGroup`, `useAddDomainsToGroup`, `useRemoveDomainsFromGroup` |
| `useInstructors.ts` | `useInstructors`, `useInstructorProfile`, `useUpdateInstructorProfile`, `usePreRegisterInstructor`, `useAdminUpdateInstructor` |
| `useThesisReviewers.ts` | `useThesisReviewer`, `useReviewerSuggestions`, `useReviewerWorkload`, `useAssignReviewer`, `useRemoveReviewer`, `useBulkReviewerSuggestions`, `useBulkAssignReviewer`, `useGenerateReviewerPlan`, `useApplyReviewerPlan` |
| `useThesisGrades.ts` | `useMyPendingGrades`, `useThesisGrades`, `usePeriodGradeSummary`, `useSubmitSupervisorGrade`, `useSubmitReviewerGrade`, `useSubmitCommitteeGrade`, `useGradingCriteria` |
| `useDefenseCouncils.ts` | `useDefenseCouncils`, `useDefenseCouncil`, `useCouncilSuggestions`, `useCreateDefenseCouncil`, `useAssignThesesToCouncil`, `useRemoveThesisFromCouncil`, `useDeleteDefenseCouncil` |

**Instructor saved signature** (`instructorService` in `api.ts`): `saveSignature(blob)`, `getSavedSignature()`, `deleteSavedSignature()`. `InstructorSignatureModal` shows "Use saved signature" with preview + "Save as my default" checkbox.

---

## Design System

### Colors
| Token | Value | Usage |
|-------|-------|-------|
| Primary | `#7C2946` | Buttons, links, active states, navbar, accent borders |
| Primary Hover | `#631d38` | All primary hover states |
| Primary Light | `bg-[#7C2946]/10` | Sidebar active bg, light accents |
| Green | `bg-green-100 text-green-800` | Success, verified, completed |
| Yellow | `bg-yellow-100 text-yellow-800` | Pending, warnings, in-progress |
| Red | `bg-red-100 text-red-800` | Errors, denied — **badges only, NEVER buttons** |
| Blue | `bg-blue-100 text-blue-800` | Pre-thesis type, informational |
| Purple | `bg-purple-100 text-purple-800` | Thesis type |
| Indigo | `bg-indigo-100 text-indigo-800` | Execution period |
| Amber | `bg-amber-100 text-amber-800` | EDUSoft discrepancies |
| Orange | `bg-orange-100 text-orange-800` | Not-enrolled alerts |
| Gray | `bg-gray-100 text-gray-800` | Neutral, revoked, archived, disabled |

### Text & Spacing
- Text scale: `text-gray-900` headings → `text-gray-700` body → `text-gray-600` captions → `text-gray-500` muted → `text-gray-400` disabled
- Cards: `bg-white rounded-lg shadow-sm p-6` (standard), add `border-l-4 border-l-[#7C2946]` (accent), add `hover:shadow-md transition-shadow` (interactive)
- Shadow scale: `shadow-sm` (cards) → `shadow-md` (hover) → `shadow-lg` (modals) → `shadow-xl` (elevated)
- Pages: `bg-gray-50`; cards use `shadow-sm`, **not** `border border-gray-200`

### Stat Cards — DEPRECATED on list pages
Stat cards are for dashboard views only (e.g., `InstructorDashboard`). On list/management pages, use **Filter Bar Count Annotations** instead:

1. **Dropdown option labels with counts**: `{ value: 'PENDING', label: \`Pending (${stats?.pending ?? 0})\` }`
2. **Compact summary strip**: `text-xs text-gray-500` line inside filter bar with `&middot;` separators, max 3 metrics
3. **Contextual alert banner**: shown only when count > 0 for single actionable states

Rules: Numbers use `tabular-nums font-medium text-gray-700`. Separators: `&middot;` with `text-gray-300`. Never repeat a number already in a dropdown label.

### Filter Bar
```tsx
<div className="bg-white rounded-lg shadow-sm px-4 py-3">
  <div className="flex flex-wrap items-center gap-3">
    <div className="relative flex-1 min-w-[200px]">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
      <input className="w-full pl-8 pr-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]" />
    </div>
    <Dropdown ... />
    {hasFilters && <button onClick={clearAll}>Clear</button>}
  </div>
</div>
```

### Form Inputs
- Standard: `w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]`
- File drop zone: `border-2 border-dashed border-gray-300` idle → `border-[#7C2946] bg-purple-50` dragging
- **NEVER** `focus:border-transparent` or `font-mono` on form fields
- **Form grid**: add `items-end` to 2-column grids for label-height alignment

### Button Rules
- **Always use `Button` component** — never raw `<button>` with custom styles
- **No full-width** — auto-width (`inline-flex`), never `w-full`. Exception: Login CTA
- **No bordered buttons** — secondary uses solid `bg-gray-100 hover:bg-gray-200`, never `bg-white border border-*`
- Non-primary buttons: `bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg`

### Icons
All from `lucide-react`, always `strokeWidth={1.5}`. Sizes: `h-3` tiny, `h-3.5` small, `h-4` standard, `h-5` medium, `h-10/h-12` empty states.
**NEVER use `Eye` icon.** Use `View` text button: `className="text-sm text-[#7C2946] hover:bg-[#7C2946]/10 font-medium px-3 py-1 rounded-md transition-colors"`

### Page Layout
```tsx
<div className="space-y-4">
  <PageHeader title="Page Title"><Button>Action</Button></PageHeader>
  <div className="bg-white rounded-lg shadow-sm px-4 py-3">/* filter bar */</div>
  <div>/* content */</div>
</div>
```
- The page *title* comes from the Navbar breadcrumb (`getPageBreadcrumb` in `utils/navGroups.ts`); ensure the route has an entry there. Use `<PageHeader>` for right-side action buttons and (on sub-pages) a back button via `parentPath`/`parentTitle`. Detail/read pages may use the §15 detail header card instead of `PageHeader`.
- With info: add `infoContent={<div>...</div>}` prop
- Layout: Navbar `h-14 bg-[#7C2946] z-50` · Sidebar `w-56 top-14` · Main `ml-56 pt-14 bg-gray-50` · Container `max-w-full px-6`
- Detail/read pages: `max-w-4xl mx-auto`. List/table pages and full-page forms: full-width within the content area (the instructor `CreateThesis` / `CreateTopic` / `CreateTemplate` / `EditInstructorTopic` / `EditTemplate` pages are all full-width — most forms live in modals, not pages). Reserve `max-w-*` for centered detail/read views.

### Common Patterns
- **Loading**: `animate-spin rounded-full h-12 w-12 border-b-2 border-[#7C2946]` centered with `py-20`
- **Empty state**: white card `shadow-sm p-8 text-center`, icon `h-12 w-12 text-gray-300`, text `text-sm text-gray-600`. Inside existing card: omit outer card, use `py-8`.
- **Table**: `<thead className="bg-gray-50">`, `<tbody className="divide-y divide-gray-100">`, `<tr className="hover:bg-gray-50/50">`. Headers: `<TableHeader>` or `<SortableTableHeader>`. Cells: `px-4 py-2`. Last column: empty `<TableHeader />` with `View` text button. Selected: `bg-[#7C2946]/5`.
- **Sortable table**: Use `useTableState()` hook + `SortableTableHeader`/`TableHeader`/`SelectionCheckbox`/`TablePagination`. Bulk actions go inline in the filter bar (DESIGN_STYLE.md §13), not a floating toolbar.
- **Modals**: Always use `<Modal>`. Read-only: X close only, no Cancel. Action modals: Cancel at bottom. Destructive = `variant="danger"` (`#7C2946`, never `red-600`). Inline destructive icons: `text-gray-500 hover:text-[#7C2946]`, never `text-red-*`.
- **Toasts**: bottom-right, left border accent (green success, maroon error), max 340px, duration 3s/5s. **Never change `containerStyle.top`**.

---

## Architecture

### System Overview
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

**URL-driven period context**: Period synced to `?periodId=xxx` in URL (shareable/bookmarkable). `NON_PERIOD_ROUTES`: `/admin/semesters`, `/admin/domains`, `/admin/instructors`. `SemesterSelector` renders in Navbar only.

### Notification System
```
Backend Socket.io (/notifications) → useNotificationSocket → invalidates React Query → useNotifications → NotificationBell
```
Cache keys: `['notifications', 'unread-count']`, `['notifications', 'list', page]`

### API Client (`src/services/api.ts`)
Axios with `baseURL: VITE_API_BASE_URL`. Request interceptor adds Bearer token. Response interceptor handles 401 (auto-logout), 403, 404, 409, 500 with toast. **Toast rule**: success in service, errors in interceptor — no duplicates.

### React Query Cache Keys
```typescript
['my-applications', periodId]               ['all-applications', filters]
['instructor-applications', filters]        ['pending-reviews', periodId]
['pre-thesis', 'my', periodId]              ['pre-thesis', 'detail', id]
['pre-thesis', 'submissions', preThesisId]  ['pre-thesis', 'instructor-students', periodId]
['pre-thesis-application-detail', id]
['thesis', 'my-thesis', periodId]           ['thesis', 'detail', id]
['thesis', 'submissions', thesisId]         ['thesis', 'instructor-students', periodId]
['thesis', 'stats', periodId]
['topics', filters]                         ['instructor-topics', periodId]
['templates', includeInactive]
['periods', 'withStats', page, limit]       ['periods', 'current-with-stats']
['batch-requirements', filters]             ['thesis-enrollment-stats', periodId]
['enrollment-batches', periodId, courseType, page, limit]
['course-enrollments', periodId, courseType, batchId, page, limit]
['verification-discrepancies', filters]     ['discrepancy-statistics', periodId]
['notifications', 'unread-count']           ['notifications', 'list', page]
['domains', filters]                        ['domains', 'search', query]
['domain-groups', filters]                  ['domain-group', id]
['instructors']                             ['instructor-profile']
['thesis-reviewer', thesisId]               ['reviewer-suggestions', thesisId]
['reviewer-suggestions', 'bulk', ...ids]    ['reviewer-workload', periodId]
['thesis-grades', thesisId]                 ['my-pending-grades', periodId]
['period-grade-summary', periodId]
['defense-councils', periodId]              ['defense-council', id]
['council-suggestions', periodId]           ['grading-criteria']
```
StaleTime: 0 (default), `useMyThesis`/`useInstructorStudents` 2min, `useThesisStats`/`useAllPeriods` 5min, `useThesisEnrollmentStats` 30s, `grading-criteria` Infinity.

### Bulk Mutation Hooks
| Hook | Invalidates |
|------|-------------|
| `useBulkReviewApplications` | `instructor-applications`, `pending-reviews`, `my-students`, `topics`, `instructor-topics` |
| `useBulkDeleteEnrollments` | `course-enrollments` |
| `useBulkUpdateCredits` | `course-enrollments` |
| `useBulkRevokeThesisEnrollments` | `thesis`, `thesis-enrollment-stats` |
| `useBulkMarkSubmitted` | `thesis` |
| `useMarkDropped` | `thesis` |
| `useBulkResolveDiscrepancies` | `verification-discrepancies`, `discrepancy-statistics` |
| `useBulkIgnoreDiscrepancies` | `verification-discrepancies`, `discrepancy-statistics` |
| `useBulkDiscrepancyAction` | `verification-discrepancies`, `discrepancy-statistics` |

---

## Routes & Sidebar Navigation

### Route Map
**Student**: `/student` · `/student/topics` · `/student/pre-thesis/:id` · `/student/my-pre-thesis` · `/student/my-thesis`
**Instructor**: `/instructor/applications` · `/instructor/pre-thesis-students` · `/instructor/student-theses` · `/instructor/grading` · `/instructor/topics` · `/instructor/topics/:id` · `/instructor/topics/:id/edit` · `/instructor/topics/create` · `/instructor/templates` · `/instructor/templates/:id` · `/instructor/templates/:id/edit` · `/instructor/templates/create` · `/instructor/create-thesis`
**Admin**: `/admin` · `/admin/thesis-management` · `/admin/thesis-management/:id` · `/admin/semesters` · `/admin/batch-requirements` · `/admin/course-enrollments` · `/admin/verification-discrepancies` · `/admin/defense-councils` · `/admin/domains` · `/admin/instructors` · `/admin/pre-thesis-topics` · `/admin/pre-thesis-management`
**Shared**: `/thesis/:id/edit` · `/login` · `/auth/callback`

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

- **No `<select>`** — use `Dropdown`
- **No `Eye` icon** — use `View` text button
- **No `red-600` buttons** — danger = `variant="danger"` = `#7C2946`
- **No `text-red-*` inline icons** — use `text-gray-500 hover:text-[#7C2946]`
- **No `SemesterSelector` on pages** — Navbar only
- **No `focus:border-transparent`**
- **No raw enum values in UI** — convert to human-readable, bold. Use `formatNotificationMessage()` for notifications.
- **Role strings**: lowercase `"student"`, `"instructor"`, `"admin"`
- **Pagination**: API limit 100, client displays 10/page
- **Modals**: all forms in modals, not separate pages
- **Adding a feature**: types → `api.ts` service → hook → component → page → route → sidebar → update CLAUDE.md
- **UI terminology**: user-facing "Council" → "Committee" (sidebar, titles, modals). Code names stay `council`/`Council`.

---

## Key Types

```typescript
type UserRole = "student" | "instructor" | "admin"
type PeriodStatus = "PLANNING" | "REGISTRATION" | "REVIEW" | "VERIFICATION" | "EXECUTION" | "ARCHIVED"
type RegistrationStatus = "PENDING_INSTRUCTOR_REVIEW" | "INSTRUCTOR_ACCEPTED" | "INSTRUCTOR_DENIED"
  | "VERIFIED" | "INVALID_CREDITS" | "NOT_ENROLLED_EDUSOFT" | "ADMIN_REVOKED" | "PENDING_CREDIT_UPDATE"
type ThesisStatus = "IN_PROGRESS" | "SUBMITTED" | "PHASE1_GRADING" | "ELIGIBLE_FOR_DEFENSE" | "NOT_ELIGIBLE" | "DEFENSE_SCHEDULED" | "COMPLETED" | "FAILED" | "DROPPED"
type CourseType = "PRE_THESIS" | "THESIS"
type TopicType = "DCLV" | "DACN" | "DAMHKTMT" | "LVTN" | "DATN"
type TopicStatus = "ACTIVE" | "INACTIVE" | "FULL"
type SubmissionType = "REPORT" | "REPOSITORY"
// Enrollment types: src/types/enrollment.ts
// Domain fields: PreThesisTopic.domains?, Thesis.domains?, TopicTemplate.domains? — all { id, name }[]
// Domain: includes needsGroupClassification (boolean)
// DomainGroup: { id, name, description?, _count?, members? }
// Reviewer/Council suggestions include domainMatchCount, domainGroupMatchCount, domainScore
// CommitteeCriterion/CommitteeCriteriaScore: grading criteria types used by all grade types
// All main types: src/types/index.ts | Notification types: src/types/notification.ts
```

### Period Creation
- **Academic Year**: dropdown (current year ± 1), **Semester**: select (1/2/3=Summer)
- **Code**: auto-generated `SEM{semester}-{y1last2}{y2last2}`, read-only preview
- **Name**: auto-generated on backend. `PeriodFormData` has `semester` + `academicYear` (no `code`/`name`)
- When editing: academic year and semester are read-only. All dates use `type="date"` (no time picker).

---

**Jun 18, 2026** — Periods page Tier 2 + Tier 3. **Tier 2:** new `getPeriodStatusDot` helper + shared `PeriodStatusBadge` (`components/common/PeriodStatusBadge.tsx`) — neutral `bg-gray-100 text-gray-700` body with a small colored dot (DESIGN_STYLE §4). Swapped into `SemesterSelector`, `TopicFormModal`, `CreateTopic`, `EditInstructorTopic`, and `SemesterManagement` (card header + both transition-modal badges, replacing the Tier-1 gray/brand-tint). `getPeriodStatusColor` deleted (zero consumers). **Tier 3:** dropped the `SemesterManagement` left "Current period" sidebar → single full-width list. The active period (always first via backend `orderBy isCurrent desc`) now drops its 3-count header cluster and carries a 4-cell Stripe-style breakdown strip (Topics/Applications/Enrollments/Theses, each total + sub-line) sourced from the existing `getCurrent()` query; non-active cards unchanged. Removed the now-unused `GraduationCap` import. Verified via `tsc` + headless-Chrome screenshots.

**Jun 17, 2026** — `SemesterManagement` (Periods page) color/density polish pass — toned down "too colorful / too complex" within the design system, **no layout change**. (1) Active-period sidebar header: dropped the maroon **gradient** strip (`bg-gradient-to-r from-[#7C2946] to-[#9e3a5d]`) for a flat white card with a `border-l-4 border-l-[#7C2946]` accent + flat `bg-[#7C2946]` "Active" badge (gradients violate the anti-AI-aesthetic rule). (2) **Muted the phase-color status badges** to neutral `bg-gray-100 text-gray-700` (sidebar Status row + each period-card header) — the lifecycle stepper already encodes phase, so the blue/green/yellow/purple/indigo `getPeriodStatusColor` rainbow was redundant double-coding. The shared `getPeriodStatusColor` helper (still used by `SemesterSelector`, `TopicFormModal`, `CreateTopic`, `EditInstructorTopic`) is **left intact** — change is page-local; its import was dropped from this file. (3) Transition-confirm modal badges neutralized: "from" = gray, "to" = brand tint `bg-[#7C2946]/10 text-[#7C2946]` (destination highlighted, on-palette). (4) `LifecycleTracker` lightened — completed rail/nodes are now `bg-[#7C2946]/40` so only the **current** node stays solid `#7C2946`; the non-actionable "ok" timing pill is muted to `bg-gray-100 text-gray-500` (yellow `warn` / amber `overdue` kept for real deadlines). Kept the per-card maroon "Active" pill as the single in-list active signal (the `ring-1` highlight alone is too subtle once the status badge is gray). Verified via headless-Chrome screenshot + `tsc`.

**Jun 17, 2026** — `Dropdown` (`components/common/Dropdown.tsx`) menu-width fix. The menu was `w-full` (locked to the trigger width) with `truncate` on each option, so a narrow trigger (e.g. the `minWidth="110px"` "Move to…" dropdowns in `DraftCommitteeCard` and `ReviewerPlanDraftPanel`) truncated **every** option to an identical "Committe…", making them indistinguishable. Menu is now `min-w-full w-max` (at least as wide as the trigger, grows to fit the widest option) capped at `min(20rem, 100vw-1rem)`; `truncate` is kept so the cap still bounds runaway labels. Added auto-flip: a `useLayoutEffect` measures the (left-anchored) menu on open and switches it to `right-0` when it would overflow the right viewport edge — fixes the off-screen case for triggers sitting at the right edge of a full-width row. Verified via headless-Chrome screenshots; the change is overlay-only (menu is `absolute`), so other dropdowns with short options render unchanged (menu stays at trigger width).

**Jun 17, 2026** — Reviewer & committee **generation/config screens** polish pass (within the design system). (1) Closed a no-exit gap in both config views: the reviewer config view (`ThesisManagement` `showPlanView`) now renders a `Thesis list → Reviewer Configuration` breadcrumb, and the committee config view (`DefenseCommittees` `showConfigView`) renders a `← Back to committees` link — previously the only way out of either was the sidebar (these are `useState` view-states within one route, so the back affordance is an onClick handler, not `PageHeader` `parentPath`). (2) Unified both entry buttons to the `Zap` icon (was `ClipboardList` on Thesis Management / `Settings` on Defense Committees), matching the in-screen Generate action. (3) `CommitteeGenerationOverview` stats changed from a bold 4-column number grid to the documented **compact stats strip** (matching `ReviewerPlanOverview`; stat cards are deprecated on operational pages); removed the now-double border under it; chair-candidates empty state is now a dashed box matching the reviewer empty state.

**Jun 13, 2026** — Committee size ceiling raised from 4 to **5** members across the committee UI, matching the backend `councilSize` (now "up to 5"). Updated the hardcoded member-count validation in `CreateCommitteeModal` (add-member guard, `members ≤ 5`, `Members (n/5)` label, add button shown while `< 5`), `DraftCommitteeCard` (`validMemberCount ≤ 5`, "need 3-5" label, add-member while `< 5`), and `DraftReviewPanel` (`members > 5` → invalid). Grade rendering (`ThesisGradeCard`) was already dynamic on `councilGrades.length`, so UV5 columns render without change.

**May 30, 2026** — `CommitteeGenerationOverview` gained a "Validate" button next to "Generate Committees" that runs the new `POST /defense-councils/check-feasibility` endpoint (hook: `useCheckCommitteeFeasibility` in `useDefenseCommittees.ts`; api: `defenseCommitteeService.checkFeasibility`). Result is shown inline below the form as a green success bar (with estimated committee count) or a maroon error bar listing every reason the matcher rejected the config (chair caps too low, chair supervises everywhere, etc.). Feasibility result is reset on any chair-config change (add/remove candidate, edit `maxCouncils`, change `maxThesesPerCouncil` or `councilSize`) so a stale "✓ feasible" cannot mislead.

**May 26, 2026** — Topic & template detail/edit moved from modals to dedicated pages. New pages: `InstructorTopicDetail` (`/instructor/topics/:id`, mirrors `TopicDetailModal` layout — header chips, Instructor Information box, Research Domains, Description, Phase Requirements), `EditInstructorTopic` (`/instructor/topics/:id/edit`, mirrors `CreateTopic` form), `TemplateDetail` (`/instructor/templates/:id`), `CreateTemplate` (`/instructor/templates/create`), `EditTemplate` (`/instructor/templates/:id/edit`). `InstructorTopics` and `MyTopics` lists now navigate to these pages (Edit button → edit page, View text button → detail page) instead of opening modals. `TopicFormModal` is still used by `InstructorDashboard` (quick-create); `TemplateFormModal` is no longer referenced. Also: `formatNotification.humanize()` now leaves tokens containing digits unchanged (so API-uppercase IDs like `ITCSIU22999` / `S32526T001` are preserved instead of being title-cased to `ITCSIU22999`). Sidebar user name now uses `line-clamp-2` (was `truncate`) to wrap long names onto a max of 2 lines.

**May 26, 2026** — `Login.tsx` now takes **email** instead of user ID for the password form: `<input type="email" id="email" autoComplete="email" placeholder="you@hcmiu.edu.vn">`. `authService.login(email, password)` and `AuthContext.login(email, password)` signatures updated accordingly; request body is `{ email, password }`. Backend matches case-insensitively, so capitalization doesn't matter.

**May 22, 2026** — `Login.tsx` now reads `{ passwordAuthEnabled, microsoft: { enabled, studentDomain, instructorDomain } }` from `GET /auth/oauth/status` and hides the password form when `passwordAuthEnabled=false` (prod default). Helper text shows both student and instructor domains. `authService.register` removed from `api.ts` — admin/instructor provisioning is server-side only (see server `ADMIN_EMAILS` env + `POST /instructors/pre-register`).

**Last Updated**: May 10, 2026 — Admin pre-thesis topics & pre-thesis management pages. New pages: `PreThesisTopics`, `PreThesisManagement`. New hooks: `useAdminTopics.ts`, `useAdminPreThesis.ts`. New API: `topicService.adminGetAll/adminGetStats/adminUpdate/adminDeactivate/adminDelete`, `adminPreThesisService.getAll/getStats`. New routes: `/admin/pre-thesis-topics`, `/admin/pre-thesis-management`. Type changes: `PreThesis` added `application?` and `_count?.submissions`; `PreThesisTopic._count` updated with `applications` and `preTheses`.
