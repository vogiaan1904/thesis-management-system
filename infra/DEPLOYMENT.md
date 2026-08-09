# TMS Deployment Guide

How the Thesis Management System is built, shipped, and run. One paradigm for
every environment: a **Docker Compose** stack behind a **Caddy** edge proxy,
deployed by **Ansible** (secrets from **Ansible Vault**), triggered by **GitHub
Actions**.

---

## Architecture

```
Browser
  │  HTTPS (:443) — Caddy auto-provisions the TLS cert (Let's Encrypt)
  ▼
Caddy (edge proxy, the only host-published service)
  ├── /api/*  /socket.io/*  /api-docs/*  → server:3000  (NestJS)
  └── /*                                  → client:80    (React SPA via nginx)

Internal Docker network (tms-network), not exposed to the host:
  ├── server     (NestJS; runs `prisma migrate deploy` on boot)
  ├── client     (nginx serving the static SPA)
  ├── postgres
  ├── redis
  ├── garage      (S3-compatible object storage)
  └── garage-init (one-shot: creates buckets + access key, then exits)
```

All services run as containers on a single VM, defined in `compose.yml`.

---

## Directory layout

```
infra/
├── compose.yml                 # Canonical stack (all services + Caddy)
├── compose.staging.yml         # Thin staging override (resource limits)
├── caddy/
│   └── Caddyfile               # Edge: TLS + routing
├── Dockerfile.server           # Builds the server image
├── Dockerfile.client           # Builds the client image (static SPA + nginx)
├── nginx/
│   └── nginx.static.conf       # Client container's nginx (static files only)
├── scripts/
│   ├── garage-init.sh          # Garage bucket/key bootstrap (run by compose)
│   └── backup.sh               # Nightly pg_dump + Garage snapshot (run by systemd)
├── ansible/
│   ├── ansible.cfg
│   ├── inventory.ini           # [staging] / [production] hosts
│   ├── bootstrap.yml           # Host prep: Docker, ufw, swap, deploy user
│   ├── deploy.yml              # Render config → pull → up -d → smoke test
│   ├── backup.yml              # Install the nightly backup systemd timer
│   ├── group_vars/staging/
│   │   ├── vars.yml            # Non-secret config (domain, repo, mail, OAuth…)
│   │   └── vault.yml.example   # Key template for the encrypted vault (see below)
│   └── templates/
│       ├── env.j2              # Renders /opt/tms/.env on the host
│       └── garage.toml.j2      # Renders /opt/tms/garage.toml on the host
├── DEPLOYMENT.md               # This file
└── RUNBOOK-staging-cutover.md  # One-time staging migration steps
```

`/opt/tms/.env` and `/opt/tms/garage.toml` are **generated on the host by
Ansible** from the templates above — never hand-edited, never committed.

---

## How a deployment happens

### Automatic (GitHub Actions)

`.github/workflows/deploy-staging.yml` runs on push to the `staging` branch:

1. **Gates** — lint, typecheck, tests.
2. **Build & push** — builds the server and client images, tags them
   `staging` and `staging-<sha>`, pushes to GHCR. The client is built with
   `VITE_API_BASE_URL=/api` so the browser calls the API same-origin through Caddy.
3. **Deploy** — installs Ansible and runs `deploy.yml --limit staging`, passing
   the `staging-<sha>` image tag.

Required GitHub secrets: `STAGING_HOST`, `STAGING_SSH_KEY`, `ANSIBLE_VAULT_PASSWORD`.
None of these are currently set — the repository was handed over with its secrets
cleared, so you must create all three under **Settings → Secrets and variables →
Actions**. The `Deploy Staging` workflow is also disabled; re-enable it once the
secrets and the inventory host are in place.

### What `deploy.yml` does on the host

1. Copies `compose.yml`, `compose.staging.yml`, `caddy/Caddyfile`, and `scripts/`
   to `/opt/tms`.
2. Renders `/opt/tms/.env` and `/opt/tms/garage.toml` from the templates +
   variables (vault decrypted in memory; files written mode `0600`).
3. `docker login ghcr.io`, then `docker compose pull`.
4. `docker compose up -d` — the server image runs `prisma migrate deploy` on
   boot, so migrations apply automatically.
5. Smoke-tests `/api/health` (retries until the server answers — this doubles as
   the migration-success gate).

### Manual deploy (operator, no CI)

From a machine with the deploy SSH key and the vault password:

```bash
cd infra/ansible
ansible-playbook deploy.yml --limit staging --ask-vault-pass \
  -e image_tag=staging-<sha> -e env_name=staging
```

---

## First-time host setup

The full staging procedure is in [`RUNBOOK-staging-cutover.md`](./RUNBOOK-staging-cutover.md).
In short:

1. **Inventory** — uncomment the `tms-staging` line in `ansible/inventory.ini`
   and set the real IP.
2. **Non-secret config** — replace every `CHANGE_ME` in
   `ansible/group_vars/staging/vars.yml` (domain, ACME email,
   `github_repository` lowercased, deploy key, admin emails, mail, OAuth).
3. **Secrets (vault)** — create the encrypted vault from the example keys:
   ```bash
   cd infra/ansible/group_vars/staging
   cp vault.yml.example vault.yml
   # fill in real values, then encrypt:
   ansible-vault encrypt vault.yml
   # later edits: ansible-vault edit vault.yml
   ```
   `vault.yml` is gitignored and must stay out of version control — keep it on
   the deploy machine only. Store the vault password in your password manager
   and as the GitHub secret `ANSIBLE_VAULT_PASSWORD`.
4. **DNS + firewall** — point the domain's A record at the VM; allow 22/80/443.
5. **Bootstrap then deploy**:
   ```bash
   cd infra/ansible
   # First bootstrap connects as root (the `deploy` user is created by bootstrap
   # itself, which also installs deploy_ssh_public_key into its authorized_keys).
   # inventory sets ansible_user=deploy, so override it with -e ansible_user=root
   # (extra-vars beat -u). Add --ask-pass (password root) or --private-key (key root).
   ansible-playbook bootstrap.yml --limit staging -e ansible_user=root --ask-vault-pass
   # Subsequent playbooks use the inventory's ansible_user=deploy.
   ansible-playbook deploy.yml    --limit staging --ask-vault-pass -e image_tag=staging
   ansible-playbook backup.yml    --limit staging --ask-vault-pass
   ```

---

## Day-2 operations

Run on the VM from `/opt/tms` (compose reads both files):

```bash
COMPOSE="docker compose -f compose.yml -f compose.staging.yml"

$COMPOSE ps                       # service status / health
$COMPOSE logs -f server           # follow server logs
$COMPOSE restart server           # restart one service
docker stats                      # resource usage
```

### Rollback

Images are tagged per commit (`staging-<sha>`). Redeploy a previous tag:

```bash
cd infra/ansible
ansible-playbook deploy.yml --limit staging --ask-vault-pass \
  -e image_tag=staging-<previous-sha> -e env_name=staging
```

Note: Prisma migrations are forward-only. Rolling back code is safe only if that
image is schema-compatible with the already-migrated database; a release that
changed the schema may need a database restore.

### Backups

`backup.yml` installs a systemd timer (`tms-backup.timer`, nightly 02:30) that
runs `scripts/backup.sh`: `pg_dump | gzip` + a Garage data snapshot into
`/opt/tms/backups`, pruned to the retention window. Restore:

```bash
gunzip -c /opt/tms/backups/db_<stamp>.sql.gz | \
  docker exec -i tms-postgres psql -U <POSTGRES_USER> <POSTGRES_DB>
```

(Offsite copy via rclone is a commented hook in `backup.sh` — enable once a
target exists.)

---

## Production (Phase 2)

Production (the university datacenter VM) uses the **same** playbooks and stack
via the `[production]` group in `inventory.ini`. Its environment-specific pieces
(image delivery for a no-egress host, a self-hosted runner vs. operator-run
deploy, and the TLS toggle for when the university fronts TLS) are designed but
not yet wired — see the design spec. Until then, only the `[staging]` path is active.

---

## Troubleshooting

| Problem | Check |
|---------|-------|
| Container exits immediately | `docker logs tms-server` |
| DB connection refused | `DATABASE_URL` uses the service name `postgres`, not `localhost` |
| TLS cert not issued | Domain's A record points at the VM; ports 80/443 reachable; check `docker logs tms-caddy` |
| API returns the SPA / 404 | Caddy `@api` matcher covers the path; client built with `VITE_API_BASE_URL=/api` |
| WebSocket not connecting | `/socket.io/*` is in the Caddy `@api` matcher |
| GHCR pull denied | `github_repository` is lowercased and matches the pushed image; vault GHCR creds valid |
| Garage init fails | `GARAGE_ADMIN_TOKEN` matches `admin_token` in the rendered `garage.toml` |
| Out of disk | `docker system prune -a` |
```
