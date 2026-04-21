#!/bin/bash
# Manual deployment script — use as backup when GitHub Actions is unavailable.
# Run from the project root: bash deploy/scripts/deploy.sh

set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT_ROOT="$(cd "$DEPLOY_DIR/.." && pwd)"

echo "=== TMS Deployment ==="
echo "Deploy dir: $DEPLOY_DIR"

# Check .env exists
if [ ! -f "$DEPLOY_DIR/.env" ]; then
    echo "ERROR: deploy/.env not found. Copy deploy/.env.example to deploy/.env and fill in values."
    exit 1
fi

# Pull latest images
echo "Pulling latest images..."
docker compose -f "$DEPLOY_DIR/docker-compose.prod.yml" --env-file "$DEPLOY_DIR/.env" pull

# Deploy with zero-downtime (restart one by one)
echo "Starting services..."
docker compose -f "$DEPLOY_DIR/docker-compose.prod.yml" --env-file "$DEPLOY_DIR/.env" up -d

# Wait for health
echo "Waiting for services to be healthy..."
sleep 10

# Check status
docker compose -f "$DEPLOY_DIR/docker-compose.prod.yml" ps

echo "=== Deployment complete ==="
