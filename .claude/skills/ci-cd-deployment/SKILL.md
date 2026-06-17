---
name: ci-cd-deployment
description: Automates CI/CD pipeline setup. Use when setting up or modifying build and deployment pipelines. Use when you need to automate quality gates, configure test runners in CI, or establish deployment strategies.
---

# CI/CD & Deployment — Thesis Management System

## Overview

This project deploys **on-premises on a single VM** using **GitHub Actions** for CI/CD and **Docker Compose** for orchestration. All services (Nginx, NestJS, PostgreSQL, Redis, MinIO) run as containers on one machine.

**Key principle:** Every push to `main` triggers CI quality gates. Deployment to the VM is triggered manually or on release tags.

## Architecture

```
GitHub Actions                          VM (On-Prem)
┌────────────────┐                     ┌──────────────────────┐
│ Push / PR      │                     │                      │
│   ├── Lint     │                     │  Nginx (:80/:443)    │
│   ├── Typecheck│   docker pull       │    ├── /api → NestJS │
│   ├── Test     │ ─────────────────▶  │    ├── /socket.io →  │
│   ├── Build    │   SSH + compose up  │    └── /* → React    │
│   └── Push img │                     │                      │
│      to GHCR   │                     │  PostgreSQL, Redis,  │
└────────────────┘                     │  MinIO               │
                                       └──────────────────────┘
```

## Project Structure

```
deploy/
├── DEPLOYMENT.md              # Full deployment guide
├── docker-compose.prod.yml    # Production compose (all services)
├── Dockerfile.server          # Multi-stage: build NestJS → production image
├── Dockerfile.client          # Multi-stage: build React → Nginx with static files
├── nginx/
│   └── nginx.conf             # Reverse proxy + SPA routing + WebSocket
├── .env.example               # Template for production secrets
└── scripts/
    └── deploy.sh              # Manual fallback deployment script

.github/workflows/
├── ci.yml                     # Quality gates on every PR
└── deploy.yml                 # Build images + deploy to VM
```

## When to Use This Skill

- Setting up GitHub Actions workflows (`.github/workflows/`)
- Modifying Dockerfiles or docker-compose configurations
- Updating Nginx configuration
- Debugging CI failures or deployment issues
- Adding new environment variables to the deployment
- Configuring SSL/TLS certificates

## CI Pipeline (Quality Gates)

Every PR and push to `main` runs these checks in parallel:

```yaml
# .github/workflows/ci.yml — runs on every PR
jobs:
  lint-and-typecheck:     # npm run lint + npx tsc --noEmit (both server/ and client/)
  test:                   # npm test (server unit tests)
  build:                  # npm run build (server) + npm run build (client)
  security-audit:         # npm audit --audit-level=high
```

### Project-Specific CI Notes

| Check | Server | Client |
|-------|--------|--------|
| **Lint** | `cd server && npm run lint` | N/A (no lint configured yet) |
| **Typecheck** | `cd server && npx tsc --noEmit` | `cd client && npx tsc --noEmit` |
| **Test** | `cd server && npm test` | N/A (no tests yet) |
| **Build** | `cd server && npm run build` (NestJS) | `cd client && npm run build` (Vite) |

### Integration Tests in CI

The server uses Prisma with PostgreSQL. For integration tests, use GitHub Actions service containers:

```yaml
services:
  postgres:
    image: postgres:15-alpine
    env:
      POSTGRES_DB: tms_test
      POSTGRES_USER: ci_user
      POSTGRES_PASSWORD: ${{ secrets.CI_DB_PASSWORD }}
    ports: ["5432:5432"]
    options: >-
      --health-cmd pg_isready
      --health-interval 10s
      --health-timeout 5s
      --health-retries 5

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
    options: >-
      --health-cmd "redis-cli ping"
      --health-interval 10s
      --health-timeout 5s
      --health-retries 5
```

## Deployment Pipeline

### Image Build & Push (GitHub Actions)

```yaml
# .github/workflows/deploy.yml — runs on push to main or manual trigger
jobs:
  build-and-push:
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v5
        with:
          context: .
          file: deploy/Dockerfile.server
          push: true
          tags: ghcr.io/${{ github.repository }}/server:${{ github.sha }}
      - uses: docker/build-push-action@v5
        with:
          context: .
          file: deploy/Dockerfile.client
          push: true
          tags: ghcr.io/${{ github.repository }}/client:${{ github.sha }}

  deploy:
    needs: build-and-push
    steps:
      - name: Deploy to VM via SSH
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.VM_HOST }}
          username: ${{ secrets.VM_USER }}
          key: ${{ secrets.VM_SSH_KEY }}
          script: |
            cd /opt/tms
            export IMAGE_TAG=${{ github.sha }}
            docker compose -f docker-compose.prod.yml pull
            docker compose -f docker-compose.prod.yml up -d
            docker image prune -f
```

### Required GitHub Secrets

| Secret | Purpose |
|--------|---------|
| `VM_HOST` | IP or hostname of the deployment VM |
| `VM_USER` | SSH user on the VM |
| `VM_SSH_KEY` | Private SSH key for deployment |
| `CI_DB_PASSWORD` | Password for CI test database |

`GITHUB_TOKEN` is automatic — no setup needed for GHCR.

### VM Setup (One-Time)

```bash
# 1. Install Docker + Docker Compose
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# 2. Create deployment directory
sudo mkdir -p /opt/tms
sudo chown $USER:$USER /opt/tms

# 3. Copy production env file
cp deploy/.env.example /opt/tms/.env
# Edit /opt/tms/.env with real values

# 4. Copy docker-compose
cp deploy/docker-compose.prod.yml /opt/tms/docker-compose.prod.yml

# 5. Login to GHCR
echo $GITHUB_TOKEN | docker login ghcr.io -u USERNAME --password-stdin

# 6. Start services
cd /opt/tms
docker compose -f docker-compose.prod.yml up -d
```

### SSL Setup (Optional but Recommended)

```bash
# Install certbot on the VM host (not in a container)
sudo apt install certbot
sudo certbot certonly --standalone -d your-domain.edu.vn

# Mount certs into the client container via docker-compose override
# Update nginx.conf to listen on 443 with ssl_certificate paths
```

## Docker Images

### Server Image (`deploy/Dockerfile.server`)

Multi-stage build:
1. **Builder**: Install deps → generate Prisma client → `npm run build` → prune devDependencies
2. **Production**: Copy `dist/`, `node_modules/`, `prisma/`. CMD runs `prisma migrate deploy` then `node dist/main`

### Client Image (`deploy/Dockerfile.client`)

Multi-stage build:
1. **Builder**: Install deps → `npm run build` (Vite outputs to `dist/`)
2. **Production**: Nginx Alpine with the built static files + custom `nginx.conf`

## Nginx Configuration (`deploy/nginx/nginx.conf`)

Key routing rules:
- `/api/*` → proxy to `server:3000` (with rate limiting: 30 req/s, burst 50)
- `/socket.io/*` → proxy with WebSocket upgrade headers
- `/docs` → proxy to Swagger UI on NestJS
- `/*` → serve React SPA with `try_files $uri /index.html`
- Static assets (`*.js`, `*.css`, etc.) → 1 year cache with `immutable`
- Max upload size: 50 MB (for Excel files and signatures)

## Environment Variables

All secrets are injected via `deploy/.env` on the VM. See `deploy/.env.example` for the full list.

**Never hardcode secrets in Dockerfiles, docker-compose, or GitHub Actions workflow files.**

For CI, use GitHub Secrets (`Settings > Secrets and variables > Actions`).

## Rollback

```bash
# On the VM
cd /opt/tms
export IMAGE_TAG=<previous-commit-sha>
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
```

Docker images are tagged by git SHA, so any previous version can be re-deployed instantly.

## Database Backup

```bash
# Backup (run on VM)
docker exec tms-postgres pg_dump -U $POSTGRES_USER $POSTGRES_DB > backup_$(date +%Y%m%d).sql

# Restore
docker exec -i tms-postgres psql -U $POSTGRES_USER $POSTGRES_DB < backup_20260420.sql
```

Consider setting up a cron job for daily backups.

## Monitoring & Health Checks

All services have Docker health checks defined in `docker-compose.prod.yml`. Use:

```bash
docker compose -f docker-compose.prod.yml ps       # Service status
docker compose -f docker-compose.prod.yml logs -f   # Live logs
docker stats                                        # Resource usage
```

## Common Issues

| Issue | Solution |
|-------|----------|
| Container can't reach postgres | Check `depends_on` + health check. Ensure `DATABASE_URL` uses service name `postgres`, not `localhost` |
| WebSocket not connecting | Verify `location /socket.io/` in nginx.conf has `Upgrade` headers |
| React routes return 404 | Nginx `try_files $uri /index.html` must be present |
| Prisma migration fails on deploy | Check `DATABASE_URL` env var. Run `docker logs tms-server` |
| GHCR push denied | Ensure repo visibility allows packages, or set `packages: write` in workflow |
| MinIO bucket not created | Create bucket on first deploy: `docker exec tms-minio mc mb /data/tms` |

## Verification Checklist

After setting up or modifying CI/CD:

- [ ] CI runs on every PR (lint, typecheck, test, build)
- [ ] CI failures block merge (branch protection)
- [ ] Docker images build successfully for both server and client
- [ ] Images push to GHCR with commit SHA tags
- [ ] `docker compose up` starts all services on VM
- [ ] Nginx serves React SPA correctly (test deep routes)
- [ ] API requests proxy correctly (`/api/health` or similar)
- [ ] WebSocket connections work (notifications)
- [ ] Prisma migrations run on container start
- [ ] Secrets are in GitHub Secrets / `.env`, not in code
- [ ] Rollback procedure tested with a previous image tag
