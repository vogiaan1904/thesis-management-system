# Thesis Management System — Deployment Guide

## Architecture Overview

```
                    ┌──────────────────────────────────────────────────┐
                    │                  VM (On-Prem)                    │
                    │                                                  │
  Internet ───────▶│  ┌───────────┐                                   │
                    │  │   Nginx   │ :80 / :443                       │
                    │  │  (proxy)  │                                   │
                    │  └─────┬─────┘                                   │
                    │        │                                         │
                    │   ┌────┴────┐                                    │
                    │   │         │                                    │
                    │   ▼         ▼                                    │
                    │ /api/*   /*  (static)                            │
                    │   │         │                                    │
                    │   ▼         ▼                                    │
                    │ ┌──────┐  ┌──────────┐                          │
                    │ │NestJS│  │React SPA  │                          │
                    │ │:3000 │  │(built     │                          │
                    │ │      │  │ static)   │                          │
                    │ └──┬───┘  └──────────┘                          │
                    │    │                                             │
                    │    ├──────────┬──────────┐                       │
                    │    ▼          ▼          ▼                       │
                    │ ┌──────┐ ┌───────┐ ┌───────┐                    │
                    │ │Postgr│ │ Redis │ │ MinIO │                    │
                    │ │  SQL │ │       │ │       │                    │
                    │ │:5432 │ │:6379  │ │:9000  │                    │
                    │ └──────┘ └───────┘ └───────┘                    │
                    └──────────────────────────────────────────────────┘
```

## Tech Stack Decision

| Component | Choice | Rationale |
|-----------|--------|-----------|
| **Reverse proxy** | Nginx | Serves React static files, proxies `/api` + WebSocket to NestJS, handles gzip, rate limiting. Essential for production. |
| **Container registry** | GitHub Container Registry (GHCR) | Free for public repos, integrated with GitHub Actions, no extra account needed. |
| **CI/CD** | GitHub Actions | Already using GitHub, self-hosted runner on VM for deployment. |
| **Orchestration** | Docker Compose | Single VM, no need for Kubernetes. Simple, reliable, low overhead. |
| **SSL** | Certbot (Let's Encrypt) | Free, auto-renewable. Runs on host, not in container. |

## Why Nginx is Needed

1. **SPA routing** — React Router uses client-side routes (`/admin/periods`, `/thesis/123`). Without Nginx's `try_files`, refreshing any non-root URL returns 404.
2. **API proxy** — Avoids CORS issues. Frontend calls `/api/*` on same origin, Nginx forwards to NestJS `:3000`.
3. **WebSocket proxy** — Socket.io notifications need `Upgrade` header handling. Nginx does this natively.
4. **Static file performance** — Nginx serves gzipped static assets with proper cache headers. Node.js is not optimized for this.
5. **Security** — Hides backend port from the internet. Only 80/443 are exposed.

## Services

| Service | Image | Ports (internal) | Volumes |
|---------|-------|-------------------|---------|
| `nginx` | `nginx:alpine` | 80, 443 | nginx.conf, SSL certs, client build |
| `server` | Custom (GHCR) | 3000 | — |
| `postgres` | `postgres:15-alpine` | 5432 | postgres_data |
| `redis` | `redis:7-alpine` | 6379 | redis_data |
| `minio` | `minio/minio` | 9000, 9001 | minio_data |

## Deployment Flow

```
Developer pushes to main
       │
       ▼
GitHub Actions CI
  ├── Lint + Type check + Test (parallel)
  ├── Build Docker images (server + client)
  ├── Push to GHCR
  └── SSH into VM → docker compose pull → up -d
       │
       ▼
VM pulls new images, restarts containers
Prisma migrations run as entrypoint
Health checks confirm all services up
```

## Directory Structure

```
deploy/
├── DEPLOYMENT.md          # This file
├── docker-compose.prod.yml
├── Dockerfile.server
├── Dockerfile.client
├── nginx/
│   └── nginx.conf
├── .env.example           # Template for production env vars
└── scripts/
    └── deploy.sh          # Manual deployment script (backup)
```

## Resource Estimates (Minimum VM Specs)

| Resource | Minimum | Recommended |
|----------|---------|-------------|
| **CPU** | 2 vCPU | 4 vCPU |
| **RAM** | 4 GB | 8 GB |
| **Disk** | 40 GB | 80 GB (MinIO files grow) |
| **OS** | Ubuntu 22.04+ | Ubuntu 24.04 LTS |

Memory breakdown:
- PostgreSQL: ~512 MB
- Redis: ~128 MB
- MinIO: ~256 MB
- NestJS: ~256 MB
- Nginx: ~32 MB
- Docker overhead: ~512 MB
- OS + buffer: ~1.5 GB
