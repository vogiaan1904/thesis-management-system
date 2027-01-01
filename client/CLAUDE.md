# Client: React SPA

React 18, TypeScript, Vite, Tailwind, React Query, React Router 6.

## Commands

```bash
npm run dev
npx tsc --noEmit
npm run build      # typecheck and production build
```

There are no client tests and no linter, so the typecheck is the only automated
check. For visual changes, look at the page in a browser or say that you didn't.

## Styling

Read `../.claude/skills/frontend-dev/DESIGN_STYLE.md` before building or restyling
UI. The rules that get missed most:

- Primary color is `#7C2946`, hover `#631d38`. Destructive buttons use
  `variant="danger"`, which is also maroon. Red is for status badges and errors.
- Use `Button` for actions. Buttons are auto-width (except on Login) and have no
  border; secondary buttons are solid `bg-gray-100`.
- Use `Dropdown` instead of `<select>`, and `Modal` or `ConfirmModal` for dialogs.
- Icons come from `lucide-react` with `strokeWidth={1.5}`. Don't use `Eye`.
- In tables, clicking the row opens the detail page; don't add a "View" button.
- When asked to restyle one element, change that element and leave the layout alone.

## Conventions

- Check `src/components/common/`, `src/hooks/`, and `src/utils/` before writing
  something new.
- API calls and their success toasts live in `src/services/api.ts`. The axios
  interceptor there already shows error toasts, so adding one in a component
  shows the error twice.
- Show readable labels, never raw enum values. Use `formatNotificationMessage()`
  for notification text.
- Import with relative paths. The `@/` alias is configured but unused.
- Short actions go in modals; thesis, topic, and template forms are full pages.

## Gotchas

- `PageHeader` ignores `title`, `infoTitle`, and `infoContent`. Page titles come
  from `src/utils/navGroups.ts`, so a new route needs an entry there. For the
  "Info" panel, call `useSetNavbarInfo(title, content)`.
- The selected period lives in the URL (`?periodId=`) and is read with
  `usePeriod()`. `SemesterSelector` belongs in the Navbar only. Pages that don't
  depend on a period go in `NON_PERIOD_ROUTES` in `PeriodContext.tsx`.
- `SemesterContext` and `useSemesters` are unused leftovers. Use `PeriodContext`
  and `usePeriods`.
- Defense hooks and cache keys say `committee` (`['defense-committees', periodId]`)
  although the API path is `/defense-councils`. Before invalidating a query, grep
  for its `queryKey`; a wrong key fails silently.
