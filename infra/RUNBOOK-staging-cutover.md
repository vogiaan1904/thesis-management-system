# Staging Cutover Runbook — Coolify → Compose/Caddy/Ansible

One-time migration. Staging data is disposable (wipe-and-reseed).

## Pre-checks
- [ ] `infra/ansible/inventory.ini` `tms-staging` `ansible_host` = real IP.
- [ ] `group_vars/staging/vars.yml` filled (domain, repo, mail, OAuth).
- [ ] `github_repository` in `group_vars/staging/vars.yml` matches the GHCR image path exactly, **lowercased** (GHCR lowercases `owner/repo`); it must equal the repo that GitHub Actions pushes to.
- [ ] `deploy_ssh_public_key` in `group_vars/staging/vars.yml` set to the **public** half of the deploy key (the private half becomes the `STAGING_SSH_KEY` secret). bootstrap installs it into the `deploy` user so deploy/CI can SSH in.
- [ ] `group_vars/staging/vault.yml` filled with real secrets.
- [ ] GitHub secrets set: `STAGING_SSH_KEY`, `STAGING_HOST`, `ANSIBLE_VAULT_PASSWORD`.
- [ ] DNS A record for `CADDY_DOMAIN` points at the staging VPS; ports 80/443 open.
- [ ] (If preserving anything) `pg_dump` the Coolify Postgres first.

## Cutover
1. In Coolify: stop the TMS server, client, and any managed Postgres/Redis/Garage
   resources (free ports 80/443 and avoid container-name clashes).
2. From a machine with the deploy SSH key and the vault password:
   ```bash
   cd infra/ansible
   # First run: the `deploy` user does not exist yet, so connect as root.
   # NOTE: inventory sets ansible_user=deploy, which overrides `-u root`; you
   # MUST override it with `-e ansible_user=root` (extra-vars win). Add
   # `--ask-pass` if root logs in by password, or `--private-key <file>` if by key.
   ansible-playbook bootstrap.yml --limit staging -e ansible_user=root --ask-vault-pass
   # bootstrap creates `deploy` and installs deploy_ssh_public_key for it.
   # From here on, the inventory's ansible_user=deploy is used.
   ansible-playbook deploy.yml    --limit staging --ask-vault-pass \
     -e image_tag=staging -e env_name=staging
   ansible-playbook backup.yml    --limit staging --ask-vault-pass
   ```
3. Seed the database if required (e.g. `docker compose ... run --rm server npm run db:seed`,
   per server scripts).

## Verify
- [ ] `curl -fsS https://<domain>/api/health` → `{"status":"ok",...}`
- [ ] Load `https://<domain>/` — SPA renders, TLS valid (Caddy auto-cert).
- [ ] Log in via OAuth; confirm API calls hit `/api` same-origin (DevTools).
- [ ] Open a page using notifications — WebSocket connects (`/socket.io`).
- [ ] `docker compose -f compose.yml -f compose.staging.yml ps` — all healthy.

## Decommission
- [ ] Delete the Coolify TMS project/resources.
- [x] Remove GitHub secrets `COOLIFY_*` and `STAGING_API_BASE_URL`. Done at
      handover — all repository secrets were deleted, not just these.

## Rollback (if cutover fails)
- Re-enable the Coolify apps (they still pull `:staging` from GHCR) while the
  Ansible path is fixed. No data migration is involved (staging is disposable).
