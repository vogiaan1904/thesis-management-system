---
name: sync-docs
description: Use when new features, business rules, validations, or API changes have been implemented and the project documentation needs to be updated to reflect them.
---

# Sync Documentation

Review the current conversation and update the two project documentation files to reflect any new features, business rules, validations, or implementation changes discussed or implemented.

## Target Files

| File | Role | Style |
|------|------|-------|
| `DOCUMENT.md` | Canonical spec — primary source of truth | Narrative, detailed, with API paths and code examples |
| `.claude/skills/business-analysis/references/business.md` | Compact cheat-sheet for quick rule lookup | Tables, bullet lists, no narrative |

---

## Step 1 — Identify Changes

Scan the full conversation history and extract every change that belongs in documentation:

- New business rules introduced or modified
- New validations added (field, date, status, cross-field)
- New API request/response shapes or new endpoints
- New status flows or transitions
- New error conditions and the messages thrown
- New configuration options (e.g., new DTO fields like `force`)
- New invariants or "never violate" rules
- Any feature whose behaviour was clarified or corrected

Write a short internal list of changes before touching files.

---

## Step 2 — Update `DOCUMENT.md`

1. Read the full current `DOCUMENT.md`
2. Locate the section(s) that each change belongs to
3. **Verify against actual code** — before documenting a rule, grep the codebase to confirm it is actually implemented. Do not document aspirational rules that have no code backing them.
4. Make targeted, surgical edits — add new subsections or update existing ones
5. Do **not** remove existing content unless it is factually wrong
6. Update the "Last Updated" date to today's date at the bottom or header if one exists

**Writing style for DOCUMENT.md:**
- Narrative prose for context, rule tables for structured rules
- Always include the API endpoint reference next to the feature it describes
- Code examples in fenced blocks where they help (formulas, validation logic, error messages)

---

## Step 3 — Update `business.md`

1. Read the full current `.claude/skills/business-analysis/references/business.md`
2. Make targeted edits to existing tables/sections, or add new sections
3. Keep entries compact — one line per rule where possible
4. Do **not** duplicate information from `DOCUMENT.md` verbatim; summarise to cheat-sheet density
5. Update the `> Last synced:` line at the top to today's date

**Specific sections to check for each change type:**
- New period validation rules → `## Period Lifecycle` + `## Key Invariants`
- New batch requirement rules → `## Batch Credit Requirements`
- New API endpoints → `## API Quick Reference`
- New status flows → relevant workflow section
- New role-permission rules → `## User Roles & Permissions`
- New notification events → `## Notification Events`

---

## Step 4 — Verify

After both files are updated:

- Confirm every extracted change (from Step 1) is reflected in at least one file
- Confirm no existing rules were accidentally deleted
- Confirm both "last synced/updated" dates are current
- If a change is too detailed for `business.md` but belongs in `DOCUMENT.md`, that is fine — note it in your summary

---

## Output

When done, report:

```
## Documentation Sync Complete

### Changes applied
- [list each change and which file(s) were updated]

### DOCUMENT.md — sections modified
- [list section names]

### business.md — sections modified
- [list section names]
```
