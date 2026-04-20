#!/bin/bash
# Garage single-node initialization script.
# Runs once after Garage starts: sets up layout, imports access key, creates buckets.

set -e

ADMIN_URL="${GARAGE_ADMIN_URL:-http://garage:3903}"
ADMIN_TOKEN="${GARAGE_ADMIN_TOKEN:-garage-admin-token}"
ACCESS_KEY="${STORAGE_ACCESS_KEY:-thesisaccesskey00001}"
SECRET_KEY="${STORAGE_SECRET_KEY:-thesyssecretkey0000000000000000001}"

echo "[garage-init] Waiting for Garage admin API at ${ADMIN_URL}..."
for i in $(seq 1 40); do
  HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    "${ADMIN_URL}/v1/health" 2>/dev/null) || HTTP_STATUS=0
  if [ "$HTTP_STATUS" = "200" ]; then
    echo "[garage-init] Admin API is ready."
    break
  fi
  echo "[garage-init] Attempt ${i}/40: not ready (HTTP ${HTTP_STATUS}), retrying in 3s..."
  sleep 3
done

# ── Layout ──────────────────────────────────────────────────────────────────

echo "[garage-init] Checking cluster layout..."
LAYOUT_VERSION=$(curl -s \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" \
  "${ADMIN_URL}/v1/layout" \
  | grep -o '"version":[0-9]*' | head -1 | cut -d: -f2 || echo "0")

if [ "${LAYOUT_VERSION}" = "0" ] || [ -z "${LAYOUT_VERSION}" ]; then
  echo "[garage-init] Fetching node ID..."
  STATUS_JSON=$(curl -s \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    "${ADMIN_URL}/v1/status")
  NODE_ID=$(echo "$STATUS_JSON" \
    | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
  echo "[garage-init] Node ID: ${NODE_ID}"

  echo "[garage-init] Staging layout assignment..."
  curl -s -X POST \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    -H "Content-Type: application/json" \
    "${ADMIN_URL}/v1/layout" \
    -d "{\"${NODE_ID}\":{\"zone\":\"dc1\",\"capacity\":10737418240,\"tags\":[]}}"

  echo "[garage-init] Applying layout version 1..."
  curl -s -X POST \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    -H "Content-Type: application/json" \
    "${ADMIN_URL}/v1/layout/apply" \
    -d '{"version":1}'
  echo "[garage-init] Layout applied."
else
  echo "[garage-init] Layout already at version ${LAYOUT_VERSION}, skipping."
fi

# ── Access Key ──────────────────────────────────────────────────────────────

echo "[garage-init] Checking access key..."
KEY_CHECK=$(curl -s -o /dev/null -w "%{http_code}" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" \
  "${ADMIN_URL}/v1/key?id=${ACCESS_KEY}" 2>/dev/null) || KEY_CHECK=0

if [ "$KEY_CHECK" = "200" ]; then
  echo "[garage-init] Access key already exists, skipping."
else
  echo "[garage-init] Importing access key..."
  curl -s -X POST \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    -H "Content-Type: application/json" \
    "${ADMIN_URL}/v1/key/import" \
    -d "{\"accessKeyId\":\"${ACCESS_KEY}\",\"secretAccessKey\":\"${SECRET_KEY}\",\"name\":\"tms-key\"}"
  echo "[garage-init] Access key imported."
fi

# ── Buckets ─────────────────────────────────────────────────────────────────

BUCKETS=(
  "registration-forms"
  "thesis-registration-forms"
  "thesis-transcripts"
  "thesis-reports"
  "verification-files"
  "enrollment-files"
)

for BUCKET in "${BUCKETS[@]}"; do
  echo "[garage-init] Setting up bucket: ${BUCKET}"

  BUCKET_STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    "${ADMIN_URL}/v1/bucket?globalAlias=${BUCKET}" 2>/dev/null) || BUCKET_STATUS=0

  if [ "$BUCKET_STATUS" = "200" ]; then
    BUCKET_ID=$(curl -s \
      -H "Authorization: Bearer ${ADMIN_TOKEN}" \
      "${ADMIN_URL}/v1/bucket?globalAlias=${BUCKET}" \
      | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    echo "[garage-init] Bucket ${BUCKET} already exists (id: ${BUCKET_ID})."
  else
    BUCKET_RESP=$(curl -s -X POST \
      -H "Authorization: Bearer ${ADMIN_TOKEN}" \
      -H "Content-Type: application/json" \
      "${ADMIN_URL}/v1/bucket" \
      -d "{\"globalAlias\":\"${BUCKET}\"}")
    BUCKET_ID=$(echo "$BUCKET_RESP" \
      | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
    echo "[garage-init] Created bucket ${BUCKET} (id: ${BUCKET_ID})."
  fi

  curl -s -X POST \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" \
    -H "Content-Type: application/json" \
    "${ADMIN_URL}/v1/bucket/allow" \
    -d "{\"bucketId\":\"${BUCKET_ID}\",\"accessKeyId\":\"${ACCESS_KEY}\",\"permissions\":{\"read\":true,\"write\":true,\"owner\":true}}" \
    > /dev/null
  echo "[garage-init] Permissions granted for ${BUCKET}."
done

echo "[garage-init] Done. Garage is fully initialized."
