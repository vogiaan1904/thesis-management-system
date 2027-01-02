# CSE-HCMIU Thesis Management System

React SPA in `client/`, NestJS API in `server/`, deployment in `infra/`. Each of
`client/` and `server/` has its own CLAUDE.md with the conventions for that half.

## Commands

```bash
docker compose -f docker-compose.dev.yml up --build   # full local stack
cd server && npx tsc --noEmit                         # typecheck server
cd server && npx jest src/modules/thesis/thesis.service.spec.ts   # one test file
cd server && npm test                                 # all server unit tests
cd client && npx tsc --noEmit                         # typecheck client
cd client && npm run test:e2e -- <feature>            # browser tests, with evidence
```

A Stop hook (`.claude/hooks/typecheck.sh`) typechecks both halves whenever you
finish. It does not run tests, so run the server tests for the modules you touched
before reporting a change as done. Build new features with the `/feature` skill, which
also proves them in the browser.

## Domain rules

- Pre-Thesis (student applies to a topic) and Thesis (instructor creates it) are
  independent workflows. Completing a pre-thesis never creates a thesis.
- Read the relevant section of `DOCUMENT.md` before changing status transitions,
  registration, verification, or grading. If it disagrees with the code, say so
  instead of silently picking one.
- The UI says "Committee"; the database and API say `council`.

## Database changes

- Edit `server/prisma/schema.prisma`, then run
  `npx prisma migrate dev --name <change>` in `server/`. Never hand-write
  migration SQL.
- `npm run db:reset` wipes the database and uses `prisma db push`, which skips
  migrations. Production boots with `prisma migrate deploy`, so a schema change
  without a generated migration works locally and breaks on deploy.

## Git

Branch from `dev` and open pull requests into `dev`. `main` is released code.

## Secrets

- Never read or print values from `.env*` or `vault.yml`, including through scripts,
  `docker exec env`, or `docker compose config`. Use `.env.example` for key names.
- This repository is public. Stage files by name and check the staged diff for secrets.
- Start `Bash(...)` deny and ask rules in `.claude/settings.json` with `*`. Hooks can
  prefix a command, and a rule anchored to the start then silently stops matching.

## Keeping these files useful

Add a line only for something the code does not show: a trap, a decision, or a
correction made more than once. Do not list components, hooks, routes, models, or
endpoints here; those lists go stale.
