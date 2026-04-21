#!/bin/sh
# Garage single-node initialization script (Garage v2).
# Layout assignment uses the CLI via docker exec (Admin API UpdateClusterLayout
# is non-functional in Garage v2). Key import and bucket operations use the
# Admin HTTP API which works correctly after layout is applied.

set -e

ADMIN_URL="${GARAGE_ADMIN_URL:-http://garage:3903}"
ADMIN_TOKEN="${GARAGE_ADMIN_TOKEN:-garage-admin-token}"
ACCESS_KEY="${STORAGE_ACCESS_KEY:-thesisaccesskey00001}"
SECRET_KEY="${STORAGE_SECRET_KEY:-thesyssecretkey0000000000000000001}"
GARAGE_CONTAINER="${GARAGE_CONTAINER_NAME:-tms-garage}"

BUCKET_THESIS_REGISTRATION_FORMS="${STORAGE_BUCKET_THESIS_REGISTRATION_FORMS:-thesis-registration-forms}"
BUCKET_TRANSCRIPTS="${STORAGE_BUCKET_TRANSCRIPTS:-thesis-transcripts}"
BUCKET_REPORTS="${STORAGE_BUCKET_REPORTS:-thesis-reports}"
BUCKET_VERIFICATION_FILES="${STORAGE_BUCKET_VERIFICATION_FILES:-verification-files}"
BUCKET_ENROLLMENT_FILES="${STORAGE_BUCKET_ENROLLMENT_FILES:-enrollment-files}"

# ── Wait for Admin API ───────────────────────────────────────────────────────

echo "[garage-init] Waiting for Garage admin API at ${ADMIN_URL}..."
for i in $(seq 1 40); do
  # Accept any HTTP response (200 = healthy, 503 = no layout yet); "000" means no connection
  HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "${ADMIN_URL}/health" 2>/dev/null || true)
  if [ "$HTTP_STATUS" = "200" ] || [ "$HTTP_STATUS" = "503" ]; then
    echo "[garage-init] Admin API is ready (HTTP ${HTTP_STATUS})."
    break
  fi
  echo "[garage-init] Attempt ${i}/40: not ready (HTTP ${HTTP_STATUS}), retrying in 3s..."
  sleep 3
done

# ── Layout (via CLI — UpdateClusterLayout API is broken in Garage v2) ────────

echo "[garage-init] Checking cluster layout..."
# Strip whitespace before parsing so grep works on both compact and pretty-printed JSON
LAYOUT_JSON=$(curl -s \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" \
  "${ADMIN_URL}/v2/GetClusterLayout" | tr -d ' \n\r\t')
LAYOUT_VERSION=$(echo "$LAYOUT_JSON" | grep -o '"version":[0-9]*' | head -1 | cut -d: -f2 || echo "0")

if [ "${LAYOUT_VERSION}" = "0" ] || [ -z "${LAYOUT_VERSION}" ]; then
  echo "[garage-init] Fetching node ID..."
  STATUS_JSON=$(curl -s \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    "${ADMIN_URL}/v2/GetClusterStatus")
  # 64-char hex node ID — unique in the status response
  NODE_ID=$(echo "$STATUS_JSON" | grep -oE '[0-9a-f]{64}' | head -1)
  echo "[garage-init] Node ID: ${NODE_ID}"

  echo "[garage-init] Assigning layout via CLI (UpdateClusterLayout API non-functional in v2)..."
  docker exec "${GARAGE_CONTAINER}" /garage -c /etc/garage.toml \
    layout assign --zone dc1 --capacity 10G "${NODE_ID}"
  docker exec "${GARAGE_CONTAINER}" /garage -c /etc/garage.toml \
    layout apply --version 1
  echo "[garage-init] Layout applied."

  # Give Garage a moment to propagate the layout internally
  sleep 2
else
  echo "[garage-init] Layout already at version ${LAYOUT_VERSION}, skipping."
fi

# ── Access Key ──────────────────────────────────────────────────────────────

echo "[garage-init] Checking access key..."
KEY_CHECK=$(curl -s -o /dev/null -w "%{http_code}" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" \
  "${ADMIN_URL}/v2/GetKey?id=${ACCESS_KEY}" 2>/dev/null) || KEY_CHECK=0

if [ "$KEY_CHECK" = "200" ]; then
  echo "[garage-init] Access key already exists, skipping."
else
  echo "[garage-init] Importing access key..."
  IMPORT_RESP=$(curl -s -w "\n%{http_code}" -X POST \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    -H "Content-Type: application/json" \
    "${ADMIN_URL}/v2/ImportKey" \
    -d "{\"accessKeyId\":\"${ACCESS_KEY}\",\"secretAccessKey\":\"${SECRET_KEY}\",\"name\":\"tms-key\"}")
  IMPORT_STATUS=$(echo "$IMPORT_RESP" | tail -1)
  if [ "$IMPORT_STATUS" != "200" ]; then
    echo "[garage-init] ERROR: key import failed (HTTP ${IMPORT_STATUS})"
    echo "$IMPORT_RESP" | head -1
    exit 1
  fi
  echo "[garage-init] Access key imported."
fi

# ── Buckets ─────────────────────────────────────────────────────────────────

for BUCKET in "$BUCKET_THESIS_REGISTRATION_FORMS" "$BUCKET_TRANSCRIPTS" "$BUCKET_REPORTS" "$BUCKET_VERIFICATION_FILES" "$BUCKET_ENROLLMENT_FILES"; do
  echo "[garage-init] Setting up bucket: ${BUCKET}"

  BUCKET_STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    "${ADMIN_URL}/v2/GetBucketInfo?globalAlias=${BUCKET}" 2>/dev/null) || BUCKET_STATUS=0

  if [ "$BUCKET_STATUS" = "200" ]; then
    BUCKET_ID=$(curl -s \
      -H "Authorization: Bearer ${ADMIN_TOKEN}" \
      "${ADMIN_URL}/v2/GetBucketInfo?globalAlias=${BUCKET}" \
      | tr -d ' \n\r\t' | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    echo "[garage-init] Bucket ${BUCKET} already exists (id: ${BUCKET_ID})."
  else
    BUCKET_RESP=$(curl -s -X POST \
      -H "Authorization: Bearer ${ADMIN_TOKEN}" \
      -H "Content-Type: application/json" \
      "${ADMIN_URL}/v2/CreateBucket" \
      -d "{\"globalAlias\":\"${BUCKET}\"}")
    BUCKET_ID=$(echo "$BUCKET_RESP" \
      | tr -d ' \n\r\t' | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    echo "[garage-init] Created bucket ${BUCKET} (id: ${BUCKET_ID})."
  fi

  ALLOW_RESP=$(curl -s -w "\n%{http_code}" -X POST \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    -H "Content-Type: application/json" \
    "${ADMIN_URL}/v2/AllowBucketKey" \
    -d "{\"bucketId\":\"${BUCKET_ID}\",\"accessKeyId\":\"${ACCESS_KEY}\",\"permissions\":{\"read\":true,\"write\":true,\"owner\":true}}")
  ALLOW_STATUS=$(echo "$ALLOW_RESP" | tail -1)
  if [ "$ALLOW_STATUS" != "200" ]; then
    echo "[garage-init] ERROR: AllowBucketKey failed for ${BUCKET} (HTTP ${ALLOW_STATUS})"
    echo "$ALLOW_RESP" | head -1
    exit 1
  fi
  echo "[garage-init] Permissions granted for ${BUCKET}."
done

echo "[garage-init] Done. Garage is fully initialized."
