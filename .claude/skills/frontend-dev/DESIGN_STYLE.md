# UI Design Style Guide — Thesis Management System

> Read this file before writing frontend code: each section contains rules that affect the output.
> Violations result in inconsistent UI that must be redone — reading costs less than fixing.

> **Reference this file** when designing new components, pages, cards, modals, or dropdowns.
> All patterns below are the established visual language. Follow them exactly to maintain consistency.

---

## 1. Core Principles

- **Whitespace over decoration** — Use spacing, borders, and typography to create hierarchy. Avoid colored background sections (no `bg-blue-50`, `bg-green-50` patchwork).
- **Numbers are heroes** — Key metrics use large bold `tabular-nums`. Supporting context is small and gray.
- **Card container (canonical)** — Top-level page cards use `bg-white rounded-lg shadow-sm`. Do **not** add `border border-gray-200` to page-level cards. The `border border-gray-200` used in the §2–§9 examples below applies to *inner* sub-containers (stat-grid cells, bordered sections, compact item cards) — not to the outer page card. Shadows: `shadow-sm` (cards) → `shadow-md` (hover) → `shadow-lg` (modals).
- **Density over sprawl** — Combine related info on one line with dot `·` separators. Avoid stacking when inline works.
- **Group, don't list** — When showing repeated items, group by a meaningful dimension (year, status, category) with section headers.

---

## 2. Stat Grid Pattern (Stripe-style)

Use for displaying 3–5 numeric values side by side (credit breakdowns, timeline dates, KPI panels).

```tsx
<div className="grid grid-cols-3 gap-px bg-gray-100 rounded-lg overflow-hidden">
  <div className="bg-white px-3 py-2">
    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Label</p>
    <p className="text-[13px] text-gray-900 font-medium">Value</p>
  </div>
  {/* ...more cells */}
</div>
```

**Rules:**
- `gap-px bg-gray-100` creates 1px divider lines between cells — never use visible `<hr>` or `border-r`
- Cell background: `bg-white` (default) or `bg-gray-50/60` for subtle tint
- Labels: `text-[10px] font-semibold text-gray-400 uppercase tracking-wider`
- Values: `text-[13px] font-medium text-gray-900` for normal, `text-xl font-bold tabular-nums` for hero stats
- If labels can wrap to different line counts, use fixed-height labels: `h-7 flex items-end justify-center text-center`

**Examples in codebase:**
- `SemesterManagement.tsx` — timeline row (Registration / Review / Verification)
- `BatchRequirementDetailModal.tsx` — credit breakdown (Total / Thesis / Non-Thesis / Threshold)

---

## 3. Hero Number Pattern

Use for the single most important metric in a card or modal.

```tsx
<div className="bg-white border border-gray-200 rounded-lg p-4">
  <p className="text-2xl font-bold text-gray-900 tabular-nums tracking-tight">
    ≥ 104
    <span className="text-sm font-medium text-gray-400 ml-1">credits</span>
  </p>
  <p className="text-xs text-gray-500 mt-0.5">
    90% of 115 non-thesis credits
  </p>
</div>
```

**Rules:**
- Number: `text-2xl font-bold tabular-nums tracking-tight text-gray-900` (cards) or `text-3xl` (modals)
- Unit/suffix: `text-sm font-medium text-gray-400 ml-1` — inline, not on a new line
- Explanation: `text-xs text-gray-500 mt-0.5`
- Container: `border border-gray-200 rounded-lg p-4` — no colored backgrounds
- Use `text-[#7C2946]` for the number when it represents a threshold or important highlighted value

**Examples:** `BatchRequirements.tsx` card grid, `BatchRequirementDetailModal.tsx` hero section

---

## 4. Color-Coded Badge Pattern

Use for categorical labels (majors, status, types).

```tsx
<span className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded-md ring-1 ring-inset ${colorClass}`}>
  {label}
</span>
```

**Major colors:**
```typescript
const MAJOR_COLORS: Record<string, string> = {
  IT: "bg-sky-50 text-sky-700 ring-sky-600/10",
  CS: "bg-violet-50 text-violet-700 ring-violet-600/10",
  DS: "bg-amber-50 text-amber-700 ring-amber-600/10",
  CE: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
  NE: "bg-rose-50 text-rose-700 ring-rose-600/10",
};
```

**Status badges with dot indicator:**
```tsx
<span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded-md ${statusColor}`}>
  <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
  {statusLabel}
</span>
```

**Active/live badge:**
```tsx
<span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-[#7C2946] text-white rounded">
  <span className="w-1.5 h-1.5 rounded-full bg-white/70 animate-pulse" />
  Active
</span>
```

---

## 5. Grouped List Pattern

Use when rendering a list of items that share a grouping dimension (year, category, status).

```tsx
{groups.map(({ groupLabel, items }) => (
  <div key={groupLabel}>
    {/* Group header */}
    <div className="flex items-center gap-2 mb-2">
      <Icon className="h-4 w-4 text-gray-400" strokeWidth={1.5} />
      <h3 className="text-sm font-semibold text-gray-900">{groupLabel}</h3>
      <span className="text-xs text-gray-400">{items.length} items</span>
      <div className="flex-1 border-t border-gray-100 ml-2" />
    </div>

    {/* Items */}
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {items.map(renderCard)}
    </div>
  </div>
))}
```

**Rules:**
- Header: icon + bold label + count + expanding horizontal rule (`flex-1 border-t border-gray-100`)
- Group spacing: `space-y-5` between groups
- Card grid: responsive `grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3`

**Example:** `BatchRequirements.tsx` — grouped by batch year

---

## 6. Compact Card Pattern

Use for clickable items in a grid (replaces table rows when each item has 3+ data points).

```tsx
<button
  onClick={onSelect}
  className="bg-white rounded-lg border border-gray-200 p-4 text-left hover:shadow-md hover:border-gray-300 transition-all duration-150 group"
>
  {/* Header: category badge + metadata */}
  <div className="flex items-center justify-between mb-3">
    <span className={`badge-classes`}>{category}</span>
    <span className="text-[11px] text-gray-400 font-medium">{metadata}</span>
  </div>

  {/* Hero number */}
  <div className="mb-3">
    <p className="text-2xl font-bold text-gray-900 tabular-nums tracking-tight">
      {value}<span className="text-sm font-medium text-gray-400 ml-1">unit</span>
    </p>
    <p className="text-xs text-gray-500 mt-0.5">{explanation}</p>
  </div>

  {/* Footer stats */}
  <div className="flex items-center gap-3 pt-2.5 border-t border-gray-100">
    <div className="flex-1">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Label</p>
      <p className="text-sm font-semibold text-gray-900 tabular-nums">{stat}</p>
    </div>
    <div className="w-px h-6 bg-gray-100" />
    {/* ...more stats */}
  </div>
</button>
```

**Rules:**
- Make entire card clickable (`<button>` with `text-left`)
- Hover: `hover:shadow-md hover:border-gray-300 transition-all duration-150`
- Footer dividers: `<div className="w-px h-6 bg-gray-100" />` between stat columns
- Card padding: `p-4`

---

## 7. Inline Metadata Line

Use for secondary metadata (created by, dates, IDs) — replaces heavy grid layouts.

```tsx
<div className="flex items-center gap-4 text-xs text-gray-400 pt-1">
  <span>Created by <span className="text-gray-600 font-medium">{author}</span></span>
  <span>·</span>
  <span>{date}</span>
</div>
```

**Rules:**
- Use `text-xs text-gray-400` for the line
- Emphasize values with `text-gray-600 font-medium`
- Separate items with `·` (middle dot)
- Never show UUIDs in user-facing UI unless essential

---

## 8. Bordered Section Pattern

Use for distinct content blocks inside modals or detail views (replaces colored `bg-*-50` sections).

```tsx
<div className="rounded-lg border border-gray-200 overflow-hidden">
  <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Section Title</p>
  </div>
  <div className="px-4 py-3">
    {/* Content */}
  </div>
</div>
```

**Rules:**
- Header: `bg-gray-50` with `border-b border-gray-100`
- Label: `text-xs font-semibold text-gray-400 uppercase tracking-wider`
- Content area: `px-4 py-3` on white background
- Never use `bg-blue-50`, `bg-green-50`, `bg-yellow-50` as section backgrounds

---

## 9. Compact List Card Pattern (Admin Items)

Use for period cards and similar admin entity lists with actions.

```tsx
<div className={`bg-white rounded-xl shadow-sm border border-gray-200 transition-all duration-200 hover:shadow-md`}>
  {/* Content area */}
  <div className="px-5 pt-4 pb-3">
    {/* Single header line: all identity + metadata inline */}
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5 min-w-0">
        <h3 className="text-[15px] font-bold text-gray-900">{title}</h3>
        <span className="text-sm text-gray-400 font-medium">·</span>
        <span className="text-sm text-gray-500">{subtitle}</span>
        {/* ...more metadata with · separators */}
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        {/* Stats + status badge */}
      </div>
    </div>

    {/* Stat grid row */}
    <div className="grid grid-cols-3 gap-px bg-gray-100 rounded-lg overflow-hidden mt-3">
      {/* ...stat cells */}
    </div>
  </div>

  {/* Action bar — separate from content */}
  <div className="px-5 py-2.5 border-t border-gray-100 flex items-center justify-between">
    <div className="flex items-center gap-2">{/* action buttons */}</div>
    <div className="flex items-center gap-0.5">{/* icon buttons */}</div>
  </div>
</div>
```

**Rules:**
- Combine identity info on one line using `·` dot separators — avoid multi-row headers
- Stats go in the right side of the header, not in a separate row
- Stat grid uses the Stripe-style `gap-px bg-gray-100` pattern (see §2)
- Action bar: `border-t border-gray-100` separator, never `bg-gray-50` footer
- Card padding: `px-5 pt-4 pb-3` for content, `px-5 py-2.5` for actions
- Active items: `ring-1 ring-[#7C2946]/20 border-[#7C2946]/30`
- Action buttons: `text-xs font-medium` with `border border-gray-200 rounded-lg`
- Branded action (e.g. "Set as Active"): `text-[#7C2946] bg-[#7C2946]/5 border-[#7C2946]/20`
- Icon buttons: `p-1.5 text-gray-400 hover:text-gray-600 rounded-md` with `h-3.5 w-3.5` icons

---

## 10. Dropdown Panel Pattern

Use for dropdown menus (period selector, nav dropdowns).

```tsx
<div className="absolute top-full mt-2 w-80 bg-white rounded-xl shadow-xl z-50 border border-gray-200/80 overflow-hidden">
  {/* Header */}
  <div className="px-4 py-2.5 border-b border-gray-100">
    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Title</p>
  </div>

  {/* Scrollable list */}
  <div className="max-h-80 overflow-y-auto p-1.5">
    {items.map(item => (
      <button className={`group w-full px-3 py-2.5 text-left transition-all duration-150 rounded-lg ${
        isSelected ? 'bg-[#7C2946]/5' : 'hover:bg-gray-50'
      }`}>
        <div className="flex items-center gap-3">
          {/* Left accent bar */}
          <div className={`w-1 self-stretch rounded-full flex-shrink-0 ${
            isSelected ? 'bg-[#7C2946]' : 'bg-transparent group-hover:bg-gray-200'
          }`} />
          {/* Content */}
          <div className="flex-1 min-w-0">
            <span className={`text-sm font-semibold ${isSelected ? 'text-[#7C2946]' : 'text-gray-900'}`}>{title}</span>
            <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
          </div>
          {/* Right: status + check */}
        </div>
      </button>
    ))}
  </div>
</div>
```

**Rules:**
- Container: `rounded-xl shadow-xl border-gray-200/80`
- Inner list: `p-1.5` with `rounded-lg` items — creates a padded-menu feel
- Selected state: `bg-[#7C2946]/5` background + `text-[#7C2946]` text + left accent bar `bg-[#7C2946]`
- Hover state: `hover:bg-gray-50` + accent bar `group-hover:bg-gray-200`
- Checkmark: `text-[#7C2946]` (not green) — `h-3.5 w-3.5 strokeWidth={2}`
- Group dividers: `<div className="my-1 mx-3 border-t border-gray-100" />`

---

## 11. Data Table / Matrix Pattern

Use for displaying a 2D grid of data where rows and columns represent two different dimensions (e.g., years × majors). Ideal when the dataset is bounded and fits on screen without pagination.

```tsx
<div className="bg-white rounded-lg shadow-sm">
  <div className="overflow-x-auto">
    <table className="min-w-full">
      <thead>
        <tr className="border-b border-gray-200">
          <th className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Row Label
          </th>
          <th className="px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-sky-700">
            Column A
          </th>
          {/* ...more columns */}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        <tr className="hover:bg-gray-50/50 transition-colors">
          <td className="px-5 py-4 whitespace-nowrap">
            <span className="text-sm font-semibold text-gray-900">{rowLabel}</span>
          </td>
          <td className="px-5 py-4 text-center">
            <button className="inline-flex flex-col items-center px-3 py-1.5 rounded-md hover:bg-gray-100 transition-colors">
              <span className="text-sm font-semibold text-gray-900 tabular-nums">{value}</span>
              <span className="text-xs text-gray-400 tabular-nums">{subtitle}</span>
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
```

**Rules:**
- Table header: `text-xs font-semibold uppercase tracking-wider` — NOT `text-[10px]` (too small for table context)
- Column headers can be color-coded for categories (e.g., major colors)
- Row labels: `text-sm font-semibold text-gray-900`
- Cell values: `text-sm font-semibold tabular-nums` for primary, `text-xs text-gray-400` for subtitle
- Cell padding: `px-5 py-4` for comfortable spacing
- Row dividers: `divide-y divide-gray-100`
- Clickable cells: wrap content in `<button>` with `hover:bg-gray-100 rounded-md`
- Empty cells: `—` in `text-gray-300 text-sm`
- No pagination needed when dataset is bounded (e.g., 5 majors × 8 years = 40 cells max)

**When to use table vs cards:**
- Table/matrix: data has exactly 2 dimensions, bounded dataset, need cross-comparison
- Card grid: each item has 3+ rich data points, items don't share a uniform second dimension

**Example:** `BatchRequirements.tsx` — years (rows) × majors (columns) matrix

---

## 12. Table Row Actions Pattern

Use for action buttons in the last column of data tables.

### Design Principles
- **Primary navigation action → make the whole row clickable**, not a separate "View" button. Add `onClick` + `cursor-pointer` to `<tr>`. Use `e.stopPropagation()` on any other buttons inside the row.
- **Destructive secondary action (Remove/Delete) → icon-only button**. Use `<Trash2>` from lucide-react at `h-3.5 w-3.5` inside a `p-1.5` button. Never use text for a destructive action that sits beside a clickable row.
- **Non-destructive secondary action → text link**, `text-xs font-medium text-gray-500 hover:text-[#7C2946]`.

### Clickable row pattern
```tsx
<tr
  onClick={() => onSelect(item)}
  className="hover:bg-gray-50/50 cursor-pointer"
>
  {/* ... data cells ... */}
  <td className="px-4 py-2 whitespace-nowrap" onClick={e => e.stopPropagation()}>
    <button
      onClick={() => onDelete(item.id)}
      disabled={isLocked}
      className={`p-1.5 rounded-md transition-colors ${
        isLocked
          ? 'text-gray-300 cursor-not-allowed'
          : 'text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5'
      }`}
    >
      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
    </button>
  </td>
</tr>
```

### Status badge cells — always `whitespace-nowrap`
Status badge text like "Defense Scheduled" will wrap across two lines without `whitespace-nowrap` on the `<td>`. **Every status cell must have `whitespace-nowrap`.**
```tsx
<td className="px-4 py-2 whitespace-nowrap">
  <ThesisStatusBadge status={t.status} size="sm" />
</td>
```

### Rules
- **Clickable row**: primary "view/detail" navigation goes on `<tr>` itself — never a separate text button
- **Destructive icon**: `<Trash2>` at `h-3.5 w-3.5`, wrapped in `p-1.5 rounded-md`. Disabled state: `text-gray-300 cursor-not-allowed`. Active: `text-gray-400 hover:text-[#7C2946] hover:bg-[#7C2946]/5`
- **Column header**: empty `<TableHeader />` with `className="w-12"` (icon column needs minimal width)
- **Stop propagation**: every button inside a clickable row must call `e.stopPropagation()` or have the `<td>` stop it
- Status cells: always add `whitespace-nowrap` to prevent multi-line badge text
- **Never** use custom CSS tooltip spans (overflow/clipping issues)
- **Never** use colored badge-style buttons (amber/orange borders) for row actions
- **Never** mix button text sizes within the same column

**Examples:** `PreThesisApplications.tsx`, `ThesisManagement.tsx`, `DefenseCommittees.tsx`

---

## 13. Filter Bar Pattern (Search + Inline Actions)

Standard filter bar for all admin table pages. Search on the left, bulk actions + export on the right.

```tsx
<div className="bg-white rounded-lg shadow-sm px-4 py-3">
  <div className="flex items-center gap-3">
    {/* Search — fixed width, always left */}
    <div className="relative w-72">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
      <input className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md ..." />
    </div>
    {/* Optional dropdown filters */}
    <Dropdown ... />
    {/* Clear button (conditional) */}
    {hasFilters && <button className="text-xs text-gray-500 ...">Clear</button>}

    {/* Right side: selection info + actions + export */}
    <div className="flex items-center gap-2 ml-auto">
      {selectedCount > 0 && (
        <>
          <span className="text-xs text-gray-500 tabular-nums">{count} selected</span>
          <button className="p-1 ..."><X className="h-3 w-3" /></button>
          <span className="text-gray-200">|</span>
          {/* Bulk action buttons */}
          <button className="text-xs font-medium text-gray-700 hover:text-[#7C2946] ...">Action</button>
          <span className="text-gray-200">|</span>
        </>
      )}
      <button disabled={selectedCount === 0} className="text-xs ...">
        <Download /> Export CSV
      </button>
    </div>
  </div>
</div>
```

### Rules
- Search input: **`w-72`** fixed width, `py-1.5` compact height — never `flex-1`
- **Debounced search**: Always use a 500ms debounce between user typing and the actual API query. Pattern: `searchInput` (controlled input) → `useEffect` with `setTimeout(500ms)` → `search` (query param). Never send API requests on every keystroke
```tsx
const [searchInput, setSearchInput] = useState('');
const [search, setSearch] = useState('');
useEffect(() => {
  const timer = setTimeout(() => setSearch(searchInput), 500);
  return () => clearTimeout(timer);
}, [searchInput]);
// Reset page when search changes
useEffect(() => { table.onPageChange(1); }, [search]);
// Pass `search` (not `searchInput`) to the API hook
```
- Bulk actions appear inline only when `selectedIds.size > 0`
- Pipe separators: `<span className="text-gray-200">|</span>` between groups
- Export CSV: **disabled by default** (`text-gray-300 cursor-not-allowed`), enabled when rows selected (`text-gray-700 hover:text-[#7C2946]`)
- Clear selection: small X button `h-3 w-3` next to count
- **Never** use `BulkActionsToolbar` floating bottom bar — all actions are inline in the filter bar
- All pages use identical search width and input styling for consistency

**Examples:** All admin table pages (PreThesis, ThesisManagement, CourseEnrollments, VerificationDiscrepancies)

---

## 14. Typography Quick Reference

| Element | Classes |
|---------|---------|
| Card title | `text-[15px] font-bold text-gray-900` |
| Stat grid label | `text-[10px] font-semibold text-gray-400 uppercase tracking-wider` |
| Stat grid value | `text-[13px] font-medium text-gray-900` |
| Hero number (card) | `text-2xl font-bold tabular-nums tracking-tight text-gray-900` |
| Hero number (modal) | `text-3xl font-bold tabular-nums tracking-tight text-gray-900` |
| Hero unit suffix | `text-sm font-medium text-gray-400 ml-1` |
| Inline metadata | `text-xs text-gray-400`, values `text-gray-600 font-medium` |
| Dot separator | `text-sm text-gray-400 font-medium` with content `·` |
| Section header | `text-xs font-semibold text-gray-400 uppercase tracking-wider` |
| Badge text | `text-xs font-semibold` or `text-[11px] font-medium` |
| Active label | `text-[10px] font-semibold uppercase tracking-wider` |
| Action button | `text-xs font-medium` |

---

## 15. Detail Page Pattern (Thesis / Pre-Thesis Detail)

Use for student-facing detail pages that show a single entity with metadata, content sections, and actions.

### Header Card (title + inline metadata + stat grid)
```tsx
<div className="bg-white rounded-lg shadow-sm">
  {/* Title area */}
  <div className="px-6 py-5">
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-bold text-gray-900 leading-tight">{title}</h1>
        <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
          <span>Label <span className="text-gray-600 font-medium">{value}</span></span>
          <span>·</span>
          <StatusBadge status={status} size="sm" />
        </div>
      </div>
      <button className="flex-shrink-0 text-xs font-medium text-[#7C2946] hover:text-[#631d38]">
        Edit Information
      </button>
    </div>
  </div>

  {/* Stat grid — always fills all columns (no empty cells) */}
  <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-gray-100 border-t border-gray-100">
    <div className="bg-white px-4 py-3">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-0.5">Label</p>
      <p className="text-[13px] text-gray-900 font-medium truncate">{value}</p>
      <p className="text-[11px] text-gray-400 truncate">{subtitle}</p>
    </div>
    {/* ...more cells — ensure grid-cols matches actual cell count */}
  </div>
</div>
```

### Rules
- **No empty grid cells**: When content is conditional (e.g., Student 2 may not exist), compute the number of cells dynamically and set `grid-cols-N` accordingly. The `gap-px bg-gray-100` background must never be visible as a blank area.
- Title: `text-xl font-bold text-gray-900 leading-tight`
- Inline metadata below title: `text-xs text-gray-400` with `·` dot separators, values in `text-gray-600 font-medium`
- Edit link: `text-xs font-medium text-[#7C2946]` — top-right, no icon needed
- Stat grid cells: same pattern as §2 (Stripe-style stat grid)

### Content Sections (bordered, no color)
```tsx
<div className="bg-white rounded-lg shadow-sm">
  <div className="px-6 py-4 border-b border-gray-100">
    <h2 className="text-sm font-semibold text-gray-900">Section Title</h2>
  </div>
  <div className="px-6 py-4 space-y-4">
    <div>
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Sub-label</p>
      <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{content}</p>
    </div>
  </div>
</div>
```

### People Section (unified instructors + students)
Combine primary instructor, co-advisors, and students into one "People" card instead of separate sections. This avoids empty grid cells when Student 2 doesn't exist and keeps instructor info together.

```tsx
<div className="bg-white rounded-lg shadow-sm">
  <div className="px-6 py-4 border-b border-gray-100">
    <h2 className="text-sm font-semibold text-gray-900">People</h2>
  </div>
  <div className="px-6 py-4 space-y-5">
    {/* Instructors sub-section */}
    <div>
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Instructors</p>
      <div className="space-y-2">
        <div>
          <p className="text-sm font-medium text-gray-900">{name}</p>
          <p className="text-xs text-gray-400">{email} <span className="text-gray-300">·</span> Primary Advisor</p>
        </div>
        {/* Extra instructors in same list */}
      </div>
    </div>

    {/* Students sub-section */}
    <div className="border-t border-gray-100 pt-4">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Students</p>
      <div className="space-y-3">
        <div>
          <div className="flex items-baseline gap-2">
            <p className="text-sm font-medium text-gray-900">{name}</p>
            <span className="text-xs text-gray-400">{studentId}</span>
          </div>
          <div className="flex items-center gap-x-3 text-xs text-gray-500 mt-0.5">
            <span>{email || 'No email'}</span>
            <span className="text-gray-300">·</span>
            <span>{phone || 'No phone'}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
```

### Rules
- Use vertical list layout for people — never grid, since person count varies (1–4+ instructors, 1–2 students)
- Contact info inline with `·` dot separators, not stacked labels
- Extra instructors show affiliation (company/university) inline after email
- Section divider between instructors and students: `border-t border-gray-100 pt-4`

**Examples:** `MyThesis.tsx`, `PreThesisDetail.tsx`

---

## 16. Empty State Pattern

Use for pages or sections with no data to display. **Always** wrap in a white card — never render a bare centered div on `bg-gray-50`.

```tsx
<div className="bg-white rounded-lg shadow-sm p-8 text-center">
  <Icon className="h-12 w-12 text-gray-300 mx-auto mb-3" strokeWidth={1.5} />
  <p className="text-sm text-gray-600">Primary message here.</p>
  {/* Optional action link */}
  <Link className="text-xs font-medium text-[#7C2946] hover:text-[#631d38] mt-2 inline-block transition-colors">
    Action label
  </Link>
</div>
```

**Rules:**
- Container: `bg-white rounded-lg shadow-sm p-8 text-center`
- Icon: `h-12 w-12 text-gray-300 mx-auto mb-3` — use a contextual icon (FileText, BookOpen, etc.)
- Primary message: `text-sm text-gray-600` — one concise sentence ending with period
- Optional action link: `text-xs font-medium text-[#7C2946]` — no button styling
- When inside an existing card (e.g., table area), omit the card wrapper and use `py-8` padding instead
- **Never** use `py-12` or `py-20` — `p-8` (standalone) or `py-8` (inside card) is the standard
- **Never** use `max-w-2xl mx-auto` for centering — the card handles width
- **Never** use `text-gray-400` or `text-gray-500` for the message — always `text-gray-600`
- **Never** use `h-16 w-16` icons — `h-12 w-12` is the standard

**Examples:** `MyPreThesis.tsx` empty state, `BrowsePreThesisTopics.tsx` no results

---

## 17. Anti-Patterns (Never Do)

| Don't | Do Instead |
|-------|------------|
| Stat card grids (`min-w-[10rem]` hero-number cards) on list/management pages | Reserve stat cards for dedicated dashboard pages only. On list pages: embed counts in Dropdown option labels (e.g. `"In Progress (12)"`), or add a compact summary strip inside the filter bar (see §18) |
| `bg-blue-50` / `bg-green-50` section backgrounds | `border border-gray-200` with `bg-white` |
| Separate rows for each metadata field | Inline with `·` dot separators |
| `text-green-600` checkmarks in dropdowns | `text-[#7C2946]` checkmarks |
| Heavy `bg-gray-50` action footers | `border-t border-gray-100` separator on white |
| `rounded-full` status badges | `rounded-md` badges |
| Repeated category labels in table rows | Group by category with section headers |
| Flat unstyled tables for < 20 items | Card grids with hero numbers, or data table/matrix (§11) for 2D bounded data |
| `text-[10px]` for table headers | `text-xs` (`12px`) minimum for table context — `text-[10px]` is only for stat grid labels inside cards |
| Multi-line stacked labels + values | Stat grid (§2) or inline metadata (§7) |
| `w-96` wide dropdowns | `w-80` max for dropdown panels |
| Large icon buttons for edit/delete | `p-1.5` with `h-3.5 w-3.5` icons |
| Icon-only buttons with custom CSS tooltips in tables | Text-only buttons with two-tier hierarchy (§12) |
| Colored badge-style action buttons (amber/orange borders) in table rows | Plain `text-xs text-gray-500` text links |
| Raw `<select>` elements | Always use `Dropdown` component from `components/common/Dropdown.tsx` |
| Full-width number inputs (credits, counts) | Use `w-32` or `w-24` — keep number inputs compact |
| Inline collapsible info boxes / colored info banners | Use `InfoBox` component — renders "Info" text link that opens a right sidebar panel (AWS Console pattern) |
| Full-width stacked label-value rows for short info | Use stat grid (§2) with `grid-cols-N` to arrange compact fields side by side |
| Trash icon in verify/confirmation modals | Use `variant="confirm"` with `CheckCircle` icon for non-destructive confirmations |
| Oversized pagination buttons with borders | Compact `min-w-[24px] h-6` buttons, no borders on prev/next arrows |
| Hiding action buttons conditionally (Verify/Revoke) | Show all action buttons always; disable with `text-gray-300 cursor-not-allowed` when not applicable |
| `uppercase` on body/regular labels | Use normal sentence case for inline labels and regular text. ALL-CAPS on body text reduces readability. Exception: `uppercase tracking-wider` is REQUIRED for stat grid labels (§2), section headers (§8), and detail-page sub-labels (§15) — these are intentionally small and use uppercase for visual hierarchy |
| `text-[10px]` for labels outside stat grids | Use `text-xs` (`12px`) minimum. `10px` text is too small to read comfortably |
| `bg-amber-50 text-amber-700` warning boxes | Use `bg-gray-50 text-gray-500` for info/warning blocks. Reserve color only for interactive status badges |
| Status badge `<td>` without `whitespace-nowrap` | Always add `whitespace-nowrap` to any `<td>` containing a status badge — "Defense Scheduled" and other long values wrap to 2 lines without it |
| Separate "View" text button when the whole row could be clickable | Add `onClick` + `cursor-pointer` to `<tr>` — the row IS the primary navigation action |
| Text "Remove" button next to a clickable row | Use `<Trash2>` icon button (`p-1.5 h-3.5 w-3.5`) for destructive secondary actions; stop propagation to prevent row click |

---

## 18. Filter Bar Count Annotation Pattern

Use to show status distribution on list pages — replaces stat card rows entirely.
Stat card grids (`min-w-[10rem]` hero-number cards) are only for dedicated dashboard pages.

### Pattern A — Dropdown option labels with counts

Compute option labels dynamically via `useMemo` when stats data is available:

```tsx
const statusOptions = useMemo(() => [
  { value: '', label: statsData ? `All Statuses (${statsData.total})` : 'All Statuses' },
  { value: 'IN_PROGRESS', label: statsData ? `In Progress (${statsData.inProgress ?? 0})` : 'In Progress' },
  { value: 'SUBMITTED', label: statsData ? `Submitted (${statsData.submitted ?? 0})` : 'Submitted' },
], [statsData]);

<Dropdown options={statusOptions} value={filter} onChange={setFilter} minWidth="200px" />
```

**Rules:**
- Only annotate when stats data has resolved — show plain labels during loading
- Use the same stats hook already in the page; do not add extra API calls
- "All Statuses" option includes the global total count

### Pattern B — Compact summary strip inside the filter bar

For admin pages with 2-3 action-oriented counts, place a single line above the filter controls row:

```tsx
{statsData && (
  <div className="flex items-center gap-1.5 text-xs text-gray-500 pb-2 border-b border-gray-100 mb-2">
    <span className="tabular-nums font-medium text-gray-700">{statsData.total}</span>
    <span>total</span>
    <span className="text-gray-300">&middot;</span>
    <span className="tabular-nums font-medium text-gray-700">{statsData.pendingVerification ?? 0}</span>
    <span>pending verification</span>
  </div>
)}
```

**Rules:**
- Only show action-oriented counts (backlog, problems) — never passive totals alone
- Numbers: `tabular-nums font-medium text-gray-700` (slightly bolder than surrounding text)
- Separator: `<span className="text-gray-300">&middot;</span>`
- Strip container: `pb-2 border-b border-gray-100 mb-2`

### Pattern C — Contextual action banner

For a single action-required state, render only when count > 0, otherwise render nothing:

```tsx
{stats.needsAction > 0 && (
  <div className="bg-white rounded-lg shadow-sm px-4 py-3 flex items-center gap-2 text-sm text-gray-700">
    <AlertCircle className="h-4 w-4 text-amber-500 flex-shrink-0" strokeWidth={1.5} />
    <span>
      <span className="tabular-nums font-medium">{stats.needsAction}</span>
      {' '}item{stats.needsAction !== 1 ? 's require' : ' requires'} your attention.
    </span>
  </div>
)}
```

**Examples:** `ThesisManagement.tsx` (A + B), `InstructorStudentTheses.tsx` (C), `PreThesisApplications.tsx` (A + B), `InstructorApplications.tsx` (A)

---

## 19. Status Colors, Forms, Modals, and Page Width

**Status badge colors** (`bg-{color}-100 text-{color}-800`):

| Color | Meaning |
|-------|---------|
| Green | Success, verified, completed |
| Yellow | Pending, in progress |
| Red | Errors, denied |
| Blue | Pre-thesis, informational |
| Purple | Thesis |
| Indigo | Execution period |
| Amber | EDUSoft discrepancies |
| Orange | Not enrolled |
| Gray | Neutral, revoked, archived, disabled |

**Form inputs:** `w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]`. Do not use `focus:border-transparent` or `font-mono`. Add `items-end` to two-column form grids so inputs line up under labels of different heights.

**File drop zone:** `border-2 border-dashed border-gray-300` when idle, `border-[#7C2946] bg-purple-50` while dragging.

**Modals:** read-only modals close with the X only. Action modals have a Cancel button at the bottom.

**Page width:** list pages and full-page forms use the full content width. Detail pages use `max-w-4xl mx-auto`.

**Selected table row:** `bg-[#7C2946]/5`.
