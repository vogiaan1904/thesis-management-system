#!/usr/bin/env bash
# Nightly backup: Postgres dump + Garage data snapshot, with retention.
set -euo pipefail

TMS_DIR="${TMS_DIR:-/opt/tms}"
BACKUP_DIR="${BACKUP_DIR:-/opt/tms/backups}"
RETENTION_DAILY="${RETENTION_DAILY:-7}"
STAMP="$(date +%Y%m%d_%H%M%S)"

# shellcheck disable=SC1091
set -a; [ -f "${TMS_DIR}/.env" ] && . "${TMS_DIR}/.env"; set +a

mkdir -p "${BACKUP_DIR}"

echo "[backup] pg_dump..."
docker exec tms-postgres pg_dump -U "${POSTGRES_USER}" "${POSTGRES_DB}" \
  | gzip > "${BACKUP_DIR}/db_${STAMP}.sql.gz"

echo "[backup] garage data snapshot..."
docker run --rm \
  -v tms_garage_data:/data:ro \
  -v "${BACKUP_DIR}:/out" \
  alpine:3.20 \
  tar czf "/out/garage_${STAMP}.tar.gz" -C /data .

echo "[backup] pruning older than ${RETENTION_DAILY} days..."
find "${BACKUP_DIR}" -name 'db_*.sql.gz' -mtime "+${RETENTION_DAILY}" -delete
find "${BACKUP_DIR}" -name 'garage_*.tar.gz' -mtime "+${RETENTION_DAILY}" -delete

# Offsite (enable once a target exists — spec open question #2):
# rclone copy "${BACKUP_DIR}" "remote:tms-backups/$(hostname)" --max-age 25h

echo "[backup] done: ${STAMP}"
