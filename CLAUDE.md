# CSE-HCMIU Thesis Management System

Orientation for AI coding assistants working in this repository. Human-facing
setup instructions live in [README.md](README.md).

## Layout

| Path | What it is |
|------|-----------|
| `client/` | React 18 + Vite SPA — see [client/CLAUDE.md](client/CLAUDE.md) |
| `server/` | NestJS REST + WebSocket API — see [server/CLAUDE.md](server/CLAUDE.md) |
| `infra/` | Docker, Ansible, Caddy/Nginx, deployment runbooks |
| `DOCUMENT.md` | Business rules, status flows, permission matrix |
| `server/API_DOC.md` | REST API reference |

Read the sub-directory `CLAUDE.md` for the half of the stack you are editing —
they carry the conventions, module map, and patterns that actually matter.

## Project rules

`.claude/rules/` holds mandatory rules that override default behaviour. Most
important:

- **[english-only-naming.md](.claude/rules/english-only-naming.md)** — all
  identifiers, enum values, DB columns, API fields, UI labels, log output, and
  comments must be in English. The single exception is the EDUSoft Excel header
  aliases in `CourseEnrollmentsService`, which must accept Vietnamese input
  headers because EDUSoft exports them that way.

## Two-workflow architecture

Pre-Thesis (student-initiated) and Thesis (instructor-initiated) are
**independent**. Completing a pre-thesis does *not* create a thesis. Before
changing anything that touches status transitions, registration, or grading,
read the relevant section of `DOCUMENT.md` — the flows have non-obvious
constraints.

## Local development

```bash
docker compose -f docker-compose.dev.yml up --build   # full stack
cd server && npm run db:reset                          # reset + seed database
cd server && npm test                                  # backend unit tests
```

Seed account passwords come from `SEED_ADMIN_PASSWORD`,
`SEED_INSTRUCTOR_PASSWORD`, and `SEED_STUDENT_PASSWORD` in `server/.env`. The
built-in defaults are for local development only.

## Database changes

Modify `server/prisma/schema.prisma` and run the Prisma CLI. Never hand-write a
migration SQL file.
