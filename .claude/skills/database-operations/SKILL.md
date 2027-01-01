---
name: database
description: Use when working with database schema changes, Prisma migrations, seeding, or querying the database. Also use for understanding the data model.
user-invocable: true
allowed-tools: Bash(cd server && npx prisma *), Bash(cd server && npm run db:*), Bash(cd server && npm run prisma:*), Read, Grep, Glob
argument-hint: [describe what you need]
---

# Database Operations — Thesis Management System

## Schema Location

The source of truth is `server/prisma/schema.prisma`. **Always read it before making changes.** The schema is the only authoritative reference for models, enums, and field names. If a doc disagrees with it, trust the schema file.

## Commands

```bash
cd server
npx prisma migrate dev --name describe_change  # Create migration
npm run db:reset                                 # prisma db push --force-reset + seed (does not run migrations)
npm run prisma:studio                            # Open Prisma Studio GUI
npm run prisma:generate                          # Regenerate Prisma Client after schema changes
```

## Models and enums

Read `server/prisma/schema.prisma` for the current models, enum values and relations. They are not copied here, so they cannot go stale.

Two things that are easy to get wrong:

- Thesis enrollment verification is stored on `Thesis` (`enrollmentStatus` and related fields). There is no separate enrollment model.
- `CourseEnrollment` is shared by the pre-thesis and thesis workflows.

## Rules

- Do not hand-write SQL files in `prisma/migrations/`. Only modify `server/prisma/schema.prisma` and run the npm/npx commands below.
- Let the Prisma CLI generate every migration.
- Only use commands from `server/package.json` for database operations.

## Migration Workflow

1. Edit `server/prisma/schema.prisma`
2. Run `npx prisma migrate dev --name describe_change` in server/
3. Run `npx prisma generate` (usually auto-runs after migrate)
4. Update seed data in `server/prisma/seed.ts` if needed
5. Commit the generated migration with the schema change; production runs `prisma migrate deploy`
