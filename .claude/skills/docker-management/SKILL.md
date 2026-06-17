---
name: docker
description: Use when managing Docker services — starting/stopping containers, checking service health, or troubleshooting PostgreSQL, Redis, Garage, or pgAdmin.
user-invocable: true
allowed-tools: Bash(docker *), Bash(docker-compose *), Read
argument-hint: [up|down|status|logs]
---

# Docker Management — Thesis Management System

## Services (docker-compose.dev.yml)

| Service | Container | Port | Purpose |
|---------|-----------|------|---------|
| PostgreSQL | tms-postgres | 5432 | Primary database |
| Redis | tms-redis | 6379 | Bull queue backend |
| Garage | tms-garage | 3900 (S3 API), 3903 (Admin API) | S3-compatible file/signature storage |
| garage-init | tms-garage-init | — | One-shot: layout + key + bucket setup |
| pgAdmin | tms-pgadmin | 5050 | Database GUI |

## Common Commands

```bash
# Start all services
docker-compose -f docker-compose.dev.yml up -d

# Stop all services
docker-compose -f docker-compose.dev.yml down

# View logs
docker-compose -f docker-compose.dev.yml logs -f [service-name]

# Check status
docker-compose -f docker-compose.dev.yml ps

# Reset database volume (full wipe)
docker-compose -f docker-compose.dev.yml down -v
docker-compose -f docker-compose.dev.yml up -d
```

## Garage Buckets

These buckets are auto-created by `garage-init` on first startup:
- `thesis-registration-forms` — Signature PNGs
- `thesis-reports` — Thesis submission files
- `enrollment-files` — EDUSoft Excel uploads
- `verification-files` — Verification documents
- `thesis-transcripts` — Transcript files

## Connection Details

- **PostgreSQL**: `postgresql://root:root@localhost:5432/tms`
- **Redis**: `redis://localhost:6379`
- **Garage S3**: endpoint `localhost:3900`, access key `thesisaccesskey00001`, secret `thesyssecretkey0000000000000000001`
- **Garage Admin**: `http://localhost:3903` (token: `garage-admin-token`)
- **pgAdmin**: `admin@admin.com` / `admin` at http://localhost:5050

## Troubleshooting

- If Garage S3 connection fails, verify `STORAGE_ACCESS_KEY` / `STORAGE_SECRET_KEY` in server `.env` match values passed to `garage-init`
- If `garage-init` fails, check its logs: `docker-compose -f docker-compose.dev.yml logs garage-init`
- To re-run init after a full reset: `docker-compose -f docker-compose.dev.yml up garage-init`
- If database is corrupted, use `docker-compose down -v` then `up -d` then `cd server && npm run db:reset`
