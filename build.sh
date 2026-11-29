#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

usage() {
  cat <<'EOF'
Robotics Hub · build helper

Usage:
  ./build.sh install       Install dependencies
  ./build.sh build         Type-check and create dist/
  ./build.sh dev           Start local development server
  ./build.sh preview       Preview the production build
  ./build.sh d1-create     Create a Cloudflare D1 database
  ./build.sh d1-migrate    Apply SQL migrations to remote D1
  ./build.sh deploy        Build and deploy dist/ to Cloudflare Pages

Environment:
  CF_D1_DATABASE_NAME   D1 database name (default: robotics-hub-db)
  CF_PAGES_PROJECT      Pages project name (default: robotics-hub)
  CLOUDFLARE_ACCOUNT_ID Optional; configure Wrangler login or CLOUDFLARE_API_TOKEN.
EOF
}

command="${1:-build}"
case "$command" in
  install)
    npm install
    ;;
  build)
    npm ci
    npm run typecheck
    npm run build
    ;;
  dev)
    npm run dev
    ;;
  preview)
    npm run preview
    ;;
  d1-create)
    npx wrangler d1 create "${CF_D1_DATABASE_NAME:-robotics-hub-db}"
    ;;
  d1-migrate)
    npx wrangler d1 migrations apply "${CF_D1_DATABASE_NAME:-robotics-hub-db}" --remote
    ;;
  deploy)
    npm ci
    npm run typecheck
    npm run build
    npx wrangler pages deploy dist --project-name "${CF_PAGES_PROJECT:-robotics-hub}"
    ;;
  *)
    usage
    exit 1
    ;;
esac
