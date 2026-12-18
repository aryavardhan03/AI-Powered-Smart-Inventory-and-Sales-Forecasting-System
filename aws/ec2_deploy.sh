#!/usr/bin/env bash
set -euo pipefail

echo "=== Deploying Smart Inventory System on AWS EC2 ==="
sudo apt-get update -y
sudo apt-get install -y docker.io docker-compose-v2 git
sudo systemctl enable --now docker

if [ ! -f .env ]; then
  cp .env.example .env
  echo "WARNING: Update .env with production JWT_SECRET_KEY and AWS credentials."
fi

docker compose up -d --build
docker compose ps
echo "=== Deployment Complete: Frontend on :5173 | FastAPI Docs on :8000/docs ==="