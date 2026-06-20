# TMS Deployment Guide

> **Updated (Phase 1):** Deployment is now Ansible-driven. Host setup =
> `ansible-playbook bootstrap.yml`; releases = `deploy.yml` (or GitHub Actions on
> push to `staging`). Secrets are rendered from Ansible Vault — do **not** hand-edit
> `.env` on the host. The manual `.env` credential table and Coolify webhook steps
> below are superseded; see `deploy/ansible/` and `deploy/RUNBOOK-staging-cutover.md`.

Complete guide for deploying the Thesis Management System on a VPS with Docker and Docker Compose.

## Architecture

```
Internet
   |
   v
 Nginx (:80/:443)
   ├── /api/*        -> NestJS server (:3000)
   ├── /socket.io/*  -> NestJS WebSocket
   ├── /docs         -> Swagger UI
   └── /*            -> React SPA (static files)

Internal:
   ├── PostgreSQL (:5432)
   ├── Redis (:6379)
   └── Garage S3 (:3900)
```

All services run as Docker containers on a single VM, orchestrated by Docker Compose.

---

## First-Time Setup

### 1. Prerequisites on VPS

```bash
# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Log out and log back in for group change to take effect

# Verify
docker --version
docker compose version
```

### 2. Create deployment directory

```bash
sudo mkdir -p /opt/tms
sudo chown $USER:$USER /opt/tms
cd /opt/tms
```

### 3. Copy deployment files

From your local machine (or clone the repo):

```bash
# Option A: scp from local
scp deploy/docker-compose.prod.yml user@your-vps:/opt/tms/
scp deploy/.env.example user@your-vps:/opt/tms/.env
scp deploy/garage.toml user@your-vps:/opt/tms/garage.toml
scp -r deploy/nginx user@your-vps:/opt/tms/
scp -r deploy/scripts user@your-vps:/opt/tms/

# Option B: clone repo on VPS, then copy
git clone https://github.com/your-org/thesis-management-system.git /tmp/tms-src
cp /tmp/tms-src/deploy/docker-compose.prod.yml /opt/tms/
cp /tmp/tms-src/deploy/.env.example /opt/tms/.env
cp /tmp/tms-src/deploy/garage.toml /opt/tms/
cp -r /tmp/tms-src/deploy/nginx /opt/tms/
cp -r /tmp/tms-src/deploy/scripts /opt/tms/
```

Your `/opt/tms` directory should look like:

```
/opt/tms/
├── docker-compose.prod.yml
├── .env
├── garage.toml
├── nginx/
│   └── nginx.conf
└── scripts/
    └── garage-init.sh
```

### 4. Configure environment variables

```bash
cd /opt/tms
nano .env   # or vim .env
```

Fill in all `CHANGE_ME_*` values:

| Variable | How to generate |
|----------|----------------|
| `POSTGRES_PASSWORD` | `openssl rand -base64 24` |
| `REDIS_PASSWORD` | `openssl rand -base64 24` |
| `JWT_SECRET` | `openssl rand -base64 48` |
| `GARAGE_ADMIN_TOKEN` | `openssl rand -hex 32` |
| `STORAGE_ACCESS_KEY` | `openssl rand -hex 12` (prefix with `GK`) |
| `STORAGE_SECRET_KEY` | `openssl rand -hex 32` |
| `GITHUB_REPOSITORY` | `your-github-username/thesis-management-system` |
| `IMAGE_TAG` | `latest` (or a specific git SHA) |
| `MAIL_*` | Your SMTP credentials (Gmail app password, etc.) |

### 5. Configure Garage storage

Edit `garage.toml` and set a real `rpc_secret`:

```bash
# Generate a new secret
openssl rand -hex 32

# Edit the file
nano /opt/tms/garage.toml
# Replace the rpc_secret and admin_token values
```

The `admin_token` in `garage.toml` must match `GARAGE_ADMIN_TOKEN` in `.env`.

### 6. Login to GitHub Container Registry

```bash
# Create a GitHub Personal Access Token (PAT) with `read:packages` scope
# at https://github.com/settings/tokens
echo "YOUR_GITHUB_PAT" | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
```

### 7. Start all services

```bash
cd /opt/tms
docker compose -f docker-compose.prod.yml up -d
```

### 8. Verify deployment

```bash
# Check all containers are running
docker compose -f docker-compose.prod.yml ps

# Check logs for errors
docker compose -f docker-compose.prod.yml logs server --tail 50
docker compose -f docker-compose.prod.yml logs client --tail 20

# Test the API
curl http://localhost/api/health  # or your domain

# Test the frontend
curl -s http://localhost | head -5
```

### 9. (Optional) SSL with Let's Encrypt

```bash
# Install certbot on the VPS host
sudo apt install -y certbot

# Stop nginx container temporarily (frees port 80)
docker compose -f docker-compose.prod.yml stop client

# Get certificate
sudo certbot certonly --standalone -d your-domain.edu.vn

# Restart
docker compose -f docker-compose.prod.yml start client
```

Then update `nginx.conf` to serve on port 443 with SSL and mount the certs. Add to `docker-compose.prod.yml` under the `client` service:

```yaml
client:
  ports:
    - "80:80"
    - "443:443"
  volumes:
    - /etc/letsencrypt/live/your-domain.edu.vn:/etc/ssl/certs:ro
    - /etc/letsencrypt/archive/your-domain.edu.vn:/etc/ssl/archive:ro
```

---

## CI/CD Pipeline

### GitHub Actions Overview

| Workflow | Trigger | What it does |
|----------|---------|-------------|
| `ci.yml` | Every PR + push to `main` | Lint, typecheck, test, build |
| `deploy.yml` | Push to `main` + manual | Build Docker images, push to GHCR, deploy via SSH |

### Required GitHub Secrets

Go to **Settings > Secrets and variables > Actions** in your GitHub repo:

| Secret | Value |
|--------|-------|
| `VM_HOST` | VPS IP address or hostname |
| `VM_USER` | SSH username on VPS |
| `VM_SSH_KEY` | Private SSH key (paste the full `id_ed25519` content) |

`GITHUB_TOKEN` is provided automatically — no setup needed for pushing to GHCR.

### Setting up SSH key for deployment

```bash
# On your local machine (or in GitHub Actions)
ssh-keygen -t ed25519 -C "github-actions-deploy" -f deploy_key -N ""

# Copy public key to VPS
ssh-copy-id -i deploy_key.pub user@your-vps

# Copy private key content to GitHub Secret VM_SSH_KEY
cat deploy_key
```

### GitHub Environment (optional but recommended)

Create a `production` environment at **Settings > Environments > New environment**:
- Add protection rules (require manual approval)
- Restrict to `main` branch only

---

## Deploying a New Version

### Automatic (recommended)

1. Merge your PR into `main`
2. GitHub Actions automatically:
   - Runs CI checks
   - Builds Docker images tagged with the git SHA
   - Pushes images to GHCR
   - SSHs into VPS and runs `docker compose pull && up -d`

### Manual via GitHub Actions

1. Go to **Actions > Deploy > Run workflow**
2. Optionally specify an image tag (defaults to latest commit SHA)

### Manual via SSH

```bash
ssh user@your-vps
cd /opt/tms

# Pull latest images
export IMAGE_TAG=latest   # or a specific commit SHA
docker compose -f docker-compose.prod.yml pull server client

# Restart app containers only (infra stays running)
docker compose -f docker-compose.prod.yml up -d server client

# Verify
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs server --tail 30
```

### Manual build on VPS (no GHCR)

If you prefer building directly on the VPS:

```bash
ssh user@your-vps
cd /opt/tms

# Clone or pull latest code
git clone https://github.com/your-org/thesis-management-system.git /tmp/tms-src
# or: cd /tmp/tms-src && git pull

# Build images locally
docker build -f /tmp/tms-src/deploy/Dockerfile.server -t tms-server:latest /tmp/tms-src
docker build -f /tmp/tms-src/deploy/Dockerfile.client -t tms-client:latest /tmp/tms-src

# Update compose to use local images instead of ghcr.io
# Edit docker-compose.prod.yml: change image to tms-server:latest / tms-client:latest

docker compose -f docker-compose.prod.yml up -d
```

---

## Common Operations

### View logs

```bash
# All services
docker compose -f docker-compose.prod.yml logs -f

# Specific service
docker compose -f docker-compose.prod.yml logs -f server
docker compose -f docker-compose.prod.yml logs -f client

# Last N lines
docker compose -f docker-compose.prod.yml logs --tail 100 server
```

### Restart a service

```bash
docker compose -f docker-compose.prod.yml restart server
```

### Check resource usage

```bash
docker stats
```

### Database backup

```bash
# Backup
docker exec tms-postgres pg_dump -U $POSTGRES_USER $POSTGRES_DB > backup_$(date +%Y%m%d_%H%M%S).sql

# Restore
docker exec -i tms-postgres psql -U $POSTGRES_USER $POSTGRES_DB < backup_20260421.sql
```

Set up automated daily backups with cron:

```bash
crontab -e
# Add:
0 2 * * * cd /opt/tms && docker exec tms-postgres pg_dump -U tms_user tms | gzip > /opt/tms/backups/backup_$(date +\%Y\%m\%d).sql.gz
```

### Run Prisma migrations manually

```bash
docker exec -it tms-server npx prisma migrate deploy
```

### Rollback to a previous version

```bash
cd /opt/tms

# Set the image tag to a previous commit SHA
export IMAGE_TAG=abc1234deadbeef
docker compose -f docker-compose.prod.yml pull server client
docker compose -f docker-compose.prod.yml up -d server client
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Container exits immediately | `docker logs tms-server` to check error |
| DB connection refused | Verify `DATABASE_URL` uses service name `postgres`, not `localhost` |
| WebSocket not connecting | Check `nginx.conf` has `/socket.io/` with `Upgrade` headers |
| React routes return 404 | Nginx `try_files $uri /index.html` must be present |
| GHCR pull denied | Run `docker login ghcr.io` on VPS; check repo/package visibility |
| Garage init fails | Check `GARAGE_ADMIN_TOKEN` matches `admin_token` in `garage.toml` |
| Prisma migration fails | `docker logs tms-server`; verify `DATABASE_URL`; check `prisma/migrations/` |
| Port 80 already in use | `sudo lsof -i :80` to find the process; stop it or change the port |
| Out of disk space | `docker system prune -a` to clean unused images/containers |

---

## Security Checklist

- [ ] All `CHANGE_ME_*` values in `.env` replaced with strong random values
- [ ] `.env` file is `chmod 600` (readable only by owner)
- [ ] `garage.toml` has a unique `rpc_secret`
- [ ] SSH key authentication only (disable password auth)
- [ ] Firewall allows only ports 80, 443, and 22
- [ ] GitHub Secrets configured (not hardcoded in code)
- [ ] GHCR packages are private (or scoped to org)
- [ ] SSL certificate installed for production domain
- [ ] Database backups are scheduled
