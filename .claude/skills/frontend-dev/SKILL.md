---
name: frontend-dev
description: Use when working on React frontend code in the client/ directory — components, pages, hooks, services, types, styling, or routing. Covers UI conventions, design system, and React Query patterns.
user-invocable: true
---

# Frontend Development — Thesis Management System



Before writing any frontend code, **read `client/CLAUDE.md`** for the full design system, component inventory, and conventions.

## Mandatory Pre-Checks

0. **Treat `client/CLAUDE.md` as a hint, not ground truth** — Before using any named component, hook, or utility, glob/grep to verify it actually exists at the stated path. Components may have been renamed, moved, or deleted since docs were last updated.
1. **Reuse before you build** — Check `client/src/components/common/` for existing components (Button, Modal, ConfirmModal, Dropdown, StatusBadge, etc.)
2. **Read the design style guide** — Read `.claude/skills/frontend-development/DESIGN_STYLE.md` for established UI patterns (stat grids, hero numbers, card layouts, dropdowns, badges). Follow those patterns exactly for visual consistency.
3. **Never use raw `<select>`** — Always use `Dropdown` from `components/common/Dropdown.tsx`
4. **Never use `Eye` icon** — Use a `View` text button instead
5. **Never use `red-600` on buttons** — Danger buttons use `variant="danger"` which maps to `#7C2946`

## Key Architecture Rules

- **State**: React Query for server state, Context for auth/period, `useState` for local
- **SemesterSelector** renders ONCE in Navbar only — never add it to pages
- **Period context**: Pages read `usePeriod().currentPeriod` — never add a period selector to a page
- **Toast rule**: Success toasts in service layer (`src/services/api.ts`), error toasts in axios interceptor — no duplicates
- **Toast positioning**: Toasts render below the navbar (`containerStyle.top: 70`) — never change this offset or toasts will overlap the navbar/notification bell
- **Modals**: All forms go in modals, not separate pages. Use `<Modal>` from common — never inline custom modal markup
- **Icons**: All from `lucide-react`, always `strokeWidth={1.5}`

## State Management — Decision Tree

Pick the simplest approach that works:

```
Local state (useState)           → Component-specific UI state (open/closed, input value)
Lifted state                     → Shared between 2-3 sibling components
Context                          → Auth, period — heavy read, rare write
URL state (searchParams)         → Filters, pagination, tab — shareable UI state
Server state (React Query)       → All remote data with caching
```

Avoid prop drilling deeper than 3 levels. If a prop passes through components that don't use it, introduce context or restructure.

## Component Architecture

### Separate data fetching from presentation

```tsx
// Container: handles data and loading/error/empty states
export function ThesisListContainer() {
  const { data, isLoading, error, refetch } = useTheses();

  if (isLoading) return <ThesisListSkeleton />;
  if (error) return <EmptyState message="Failed to load theses" />;
  if (!data?.length) return <EmptyState message="No theses found" />;

  return <ThesisList theses={data} />;
}

// Presentation: pure rendering, no data fetching
export function ThesisList({ theses }: { theses: Thesis[] }) {
  return (
    <ul role="list" className="divide-y">
      {theses.map(t => <ThesisItem key={t.id} thesis={t} />)}
    </ul>
  );
}
```

### Prefer composition over configuration

```tsx
// Good: Composable
<Card>
  <CardHeader title="Theses" />
  <CardBody><ThesisList theses={theses} /></CardBody>
</Card>

// Avoid: over-configured single-prop blob
<Card title="Theses" headerVariant="large" content={<ThesisList />} />
```

### Keep components focused

Components over ~200 lines should be split. Extract sub-components, custom hooks, or utility functions.

## Avoid the AI Aesthetic

AI-generated UI has recognizable patterns that signal low quality. Avoid all of them:

| AI Default | Problem | Do Instead |
|---|---|---|
| Purple/indigo color scheme | Not the project palette | Use `#7C2946` and the existing design tokens |
| Excessive gradients | Visual noise | Flat colors matching the design system |
| `rounded-2xl` everywhere | Ignores established radius hierarchy | Use `rounded-lg` per the design system |
| Oversized, equal padding everywhere | Destroys visual hierarchy | Use the Tailwind spacing scale consistently |
| Shadow-heavy cards | Competes with content | `shadow-sm` default, `shadow-md` on hover |
| Generic card grids | Ignores information priority | Purpose-driven layouts |
| Lorem ipsum / placeholder copy | Hides layout problems | Realistic representative content |

## Accessibility (WCAG 2.1 AA)

### Keyboard navigation

Every interactive element must be reachable by keyboard. Never use `<div onClick>` without `role="button"`, `tabIndex={0}`, and `onKeyDown`. Prefer native elements (`<button>`, `<a>`) which are focusable by default.

### ARIA labels

```tsx
// Icon-only buttons need a label
<button aria-label="Close dialog"><XIcon /></button>

// Form inputs need a label
<label htmlFor="title">Thesis Title</label>
<input id="title" />
```

### Focus management in modals

Move focus to the first interactive element (or close button) when a modal opens. Return focus to the trigger when it closes.

### Always handle all three states

Every data-driven view must render a distinct UI for loading, error, and empty:

```tsx
if (isLoading) return <SkeletonRows count={5} />;
if (error)     return <ErrorState message="Could not load data" />;
if (!items.length) return (
  <div className="text-center py-12">
    <p className="text-sm text-gray-500">No items found.</p>
  </div>
);
```

Never show a blank page or silent failure.

## Loading Patterns

Use skeleton loaders (not spinners) for content areas:

```tsx
function SkeletonRows({ count }: { count: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-10 bg-gray-200 animate-pulse rounded" />
      ))}
    </div>
  );
}
```

Use optimistic updates for fast perceived response on mutations:

```tsx
return useMutation({
  mutationFn: updateThesis,
  onMutate: async (updated) => {
    await queryClient.cancelQueries({ queryKey: ['theses'] });
    const previous = queryClient.getQueryData(['theses']);
    queryClient.setQueryData(['theses'], (old: Thesis[]) =>
      old.map(t => t.id === updated.id ? { ...t, ...updated } : t)
    );
    return { previous };
  },
  onError: (_err, _vars, ctx) => {
    queryClient.setQueryData(['theses'], ctx?.previous);
  },
});
```

## File Organization

```
client/src/
├── components/{common,admin,instructor,student,thesis}/  # UI components
│   └── common/NotificationBell.tsx                       # Bell icon + dropdown panel
├── pages/{admin,instructor,student}/                      # Page components
├── services/api.ts                                        # Axios + all API calls
├── hooks/                                                 # React Query hooks
│   ├── useNotificationSocket.ts                          # Socket.io /notifications namespace
│   └── useNotifications.ts                               # React Query + Socket combined
├── contexts/                                              # AuthContext, PeriodContext
├── types/                                                 # TypeScript types
│   └── notification.ts                                   # AppNotification, NotificationType
└── utils/                                                 # Utilities (badges, parsers)
```

## Adding a New Feature Checklist

1. Add types to `src/types/index.ts` or relevant type file
2. Add API calls to `src/services/api.ts`
3. Create React Query hook in `src/hooks/`
4. Build component (reuse common components)
5. Add to page
6. Add route in router config
7. Add sidebar entry if needed
8. **Update `client/CLAUDE.md`**

## Design System Quick Reference

- **Primary color**: `#7C2946` (buttons, links, active states)
- **Primary hover**: `#631d38`
- **Page background**: `bg-gray-50`
- **Cards & containers**: `bg-white border border-gray-200 rounded-lg` — see `DESIGN_STYLE.md` for pattern details (§2–9)
- **Shadow scale**: `shadow-sm` → `shadow-md` (hover) → `shadow-lg` (modals)
- **Text scale**: `text-gray-900` headings → `text-gray-700` body → `text-gray-500` muted
- **Form inputs**: `focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]` (never `focus:border-transparent`)
- **Spacing**: Use Tailwind spacing scale only — never arbitrary pixel values or non-scale values

### Information Box (InfoBox — AWS-style side panel)
Use `<InfoBox>` from `components/common/InfoBox.tsx` for all instructional / contextual info banners on pages.
- Renders as an inline `"Info"` text link (`text-xs font-medium text-[#7C2946]`)
- Clicking opens a right-side panel (`w-80`, portal, `z-[61]`) that slides in from the right
- Panel closes on backdrop click, Escape key, or chevron button
- **Never** use raw colored divs (`bg-amber-50`, `bg-yellow-50`, etc.) for static instructional text
- **Never** use the old collapsed/accordion pattern — the component is AWS Console-style only
```tsx
import InfoBox from '../../components/common/InfoBox';

// Place inline next to a title, or pass via PageHeader's infoTitle + infoContent props
<InfoBox title="Panel Title">
  <p className="text-xs text-gray-500">Descriptive content here.</p>
  <ul className="list-disc list-inside space-y-1 text-xs text-gray-500">
    <li>Point one</li>
  </ul>
</InfoBox>

// Most common usage — via PageHeader:
<PageHeader
  title="Page Title"
  infoTitle="Panel Title"
  infoContent={<div className="space-y-4">...</div>}
/>
```

## Notification Socket Pattern

When building real-time features using Socket.io alongside React Query:

```typescript
// useNotificationSocket.ts pattern
import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

export function useNotificationSocket(
  onNotification: (n: AppNotification) => void,
  onUnreadCount: (count: number) => void,
) {
  const socketRef = useRef<Socket | null>(null);
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (!token) return;
    const socket = io(`${VITE_API_BASE_URL}/notifications`, {
      auth: { token: `Bearer ${token}` },
      transports: ['websocket'],
    });
    socket.on('notification', onNotification);
    socket.on('unread-count', onUnreadCount);
    socketRef.current = socket;
    return () => { socket.disconnect(); };
  }, [token]);
}
```

The combined hook (`useNotifications`) wraps socket + React Query:
- On socket `notification` event: invalidate `['notifications', 'unread-count']` and `['notifications', 'list', page]`
- Mutations: `markAsRead(id)` and `markAllAsRead()` call REST endpoints then invalidate caches

## React Query Cache Keys

Always invalidate related keys on mutation success. See `client/CLAUDE.md` for the full cache key reference.

Notification-specific keys:
```typescript
['notifications', 'unread-count']   // Badge count — invalidate on any notification event
['notifications', 'list', page]     // Paginated list — invalidate on socket event or mark-read
```

## Red Flags

Stop and fix before shipping if you see any of these:

- Component over ~200 lines — split it
- Inline styles or arbitrary pixel values (`style={{ marginTop: 13 }}`)
- Missing loading, error, or empty state in any data-driven view
- Interactive element unreachable by keyboard
- Color as the sole indicator of state (red/green with no text or icon)
- Prop drilling through more than 3 levels
- `<div onClick>` without proper ARIA role and keyboard handler
- AI-aesthetic patterns (see table above)
- Stat card grids (`min-w-[10rem]` hero-number cards) on list/management pages — reserved for dashboard pages only. Use filter dropdown count annotations or compact summary strips instead (see `DESIGN_STYLE.md` §18)
- Using a component/hook name from CLAUDE.md without verifying it exists via glob/grep
- "Probably works" without running `npx tsc --noEmit` — always verify

## Post-Build Verification

Before marking a UI task done:

- [ ] Renders without console errors or warnings
- [ ] All interactive elements reachable by Tab key
- [ ] Loading, error, and empty states all handled
- [ ] Follows the design system (spacing, colors, typography, shadow scale)
- [ ] No arbitrary pixel values or inline styles
- [ ] No AI-aesthetic patterns introduced
