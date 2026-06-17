# English-Only Naming Rule

**Status**: MANDATORY — applies to all code, schema, API, UI, tests, and documentation.

## The Rule

All identifiers, enum values, database columns/enums, API payload fields, UI labels, log output, console messages, error strings, comments, and documentation **MUST be written in English**.

Vietnamese words, phrases, abbreviations, or Vietnamese-derived identifier shorthands (e.g. `HD`, `PB`, `UV`, `GVHD`, `GVPB`, `MSSV`) are **forbidden** in all of the above locations.

## What is forbidden

| Forbidden | Why | Use instead |
|-----------|-----|-------------|
| `GradeType.HD`, `GradeType.PB`, `GradeType.UV` | Vietnamese abbreviations (Hướng dẫn / Phản biện / Ủy viên) | `GradeType.SUPERVISOR`, `GradeType.REVIEWER`, `GradeType.COUNCIL` |
| `hdGrade`, `pbGrade`, `uvGrades` | Same | `supervisorGrade`, `reviewerGrade`, `councilGrades` |
| Column label `MSSV` | Vietnamese for "student ID" | `Student ID` |
| Column label `GVHD`, `GVPB` | Vietnamese instructor abbreviations | `Supervisor`, `Reviewer` |
| Label `UV1`, `UV2`, `UV3`, `UV4` | Vietnamese council position | `Member 1`, `Member 2`, or `#1` / `#2` |
| Placeholder `"Hội đồng 1"` | Vietnamese example text | `"Council 1"` |
| Comment `// HD, PB, UV` | Vietnamese shorthand | `// SUPERVISOR, REVIEWER, COUNCIL` |

## Where it applies

1. **Prisma schema** (`server/prisma/schema.prisma`) — enum values, model names, field names, comments
2. **Backend TypeScript** — variable names, function names, string literals, DTO fields, API responses, log output, error messages, test assertions, comments, Swagger descriptions
3. **Frontend TypeScript** — types, variable names, component props, string literals, UI labels, column headers, placeholders, tooltips, empty-state messages, comments
4. **API documentation** (`API_DOC.md`) — all endpoint descriptions, example payloads
5. **CLAUDE.md and skill docs** — all prose and examples

## The one allowed exception

**Excel column header aliases** for EDUSoft file parsing (`CourseEnrollmentsService`) may recognize Vietnamese headers as input aliases (`MSSV`, `HoTen`, `SoTCTL`, etc.), because EDUSoft itself exports Vietnamese headers and users have no control over that. The normalized/stored value must still be English.

This is an **input parser compatibility layer only** — it does not grant permission to introduce Vietnamese anywhere else.

## Why

1. The codebase serves an international Computer Science & Engineering program at HCMIU where English is the instruction language.
2. Mixed-language identifiers are error-prone: `HD` collides with "high-definition", `PB` with "playback", `UV` with "ultraviolet". Future developers cannot read the code correctly without context.
3. Prisma enum values and DB column names are surfaced in logs, API responses, and debugging tools where non-Vietnamese readers see them.
4. Grading terminology must match what is displayed to students, reviewers, council members, and administrators in an English-language UI.

## How to apply

- When adding a new enum value: use a descriptive English word (e.g. `SUPERVISOR`, not `HD`).
- When renaming an existing Vietnamese identifier: update schema → run `npm run db:reset` (dev) or a proper migration (if prod data exists) → update all references → update tests → update CLAUDE.md and skill docs.
- When writing a UI label or placeholder: write it in English. If a user-visible string must be localized, put it in a translation layer, not directly in the component.
- When writing a comment: write it in English.
- When encountering existing Vietnamese text during any edit: fix it in the same commit. Do not leave it for later.

## Enforcement

Before merging any change, grep the diff for the patterns in the "What is forbidden" table. If any match exists outside the Excel parser alias list, the change must be corrected.
