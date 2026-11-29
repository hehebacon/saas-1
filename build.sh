#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

DB_NAME="${CF_D1_DATABASE_NAME:-robotics-hub-db}"
PAGES_PROJECT="${CF_PAGES_PROJECT:-robotics-hub}"

usage() {
  cat <<'EOF'
Robotics Hub · build helper

Usage:
  bash build.sh install       Install dependencies
  bash build.sh build         Type-check and create dist/
  bash build.sh dev           Start local development server
  bash build.sh preview       Preview the production build
  bash build.sh d1-setup      Automatically create/bind D1 and apply migrations
  bash build.sh d1-migrate    Apply pending migrations to remote D1
  bash build.sh deploy        Setup D1, migrate, build and deploy Pages

Environment:
  CF_D1_DATABASE_NAME   D1 database name (default: robotics-hub-db)
  CF_D1_DATABASE_ID     Existing D1 database ID (optional)
  CF_PAGES_PROJECT      Pages project name (default: robotics-hub)
  AUTO_SETUP_D1=1       Also set up D1 when running the build command

Cloudflare setup requires: npx wrangler login
EOF
}

ensure_d1() {
  echo "==> Checking Cloudflare D1 configuration..."
  local db_id="${CF_D1_DATABASE_ID:-}"

  if [[ -z "$db_id" && -f wrangler.toml ]]; then
    db_id="$(node -e "const fs=require('fs');const t=fs.readFileSync('wrangler.toml','utf8');const m=t.match(/^database_id\\s*=\\s*[\"']([^\"']+)[\"']/m);if(m&&m[1]!=='REPLACE_WITH_YOUR_D1_DATABASE_ID')process.stdout.write(m[1])")"
  fi

  if [[ -z "$db_id" ]]; then
    echo "==> Creating D1 database: $DB_NAME"
    local output
    output="$(npx wrangler d1 create "$DB_NAME" 2>&1)" || {
      echo "$output"
      echo
      echo "D1 creation failed. If the database already exists, set CF_D1_DATABASE_ID to its ID and retry."
      exit 1
    }
    echo "$output"
    db_id="$(printf '%s' "$output" | grep -Eo '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}' | head -n 1 || true)"
  fi

  if [[ -z "$db_id" ]]; then
    echo "Could not detect the D1 database ID. Set CF_D1_DATABASE_ID and retry."
    exit 1
  fi

  export RH_D1_ID="$db_id" RH_D1_NAME="$DB_NAME"
  node <<'NODE'
const fs = require('fs')
const file = 'wrangler.toml'
let text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 'name = "robotics-hub"\ncompatibility_date = "2026-11-29"\npages_build_output_dir = "./dist"\n'
text = text.replace(/\n?# D1 is optional[\s\S]*$/, '').trimEnd()
const block = `\n\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "${process.env.RH_D1_NAME}"\ndatabase_id = "${process.env.RH_D1_ID}"\n`
if (/^\[\[d1_databases\]\]/m.test(text)) {
  text = text.replace(/^database_name\s*=\s*".*"$/m, `database_name = "${process.env.RH_D1_NAME}"`)
  text = text.replace(/^database_id\s*=\s*".*"$/m, `database_id = "${process.env.RH_D1_ID}"`)
  if (!/^binding\s*=\s*"DB"$/m.test(text)) text = text.replace(/^\[\[d1_databases\]\]$/m, '[ [d1_databases] ]')
} else {
  text += block
}
fs.writeFileSync(file, text + '\n')
console.log('D1 binding written to wrangler.toml')
NODE
}

migrate_d1() {
  ensure_d1
  echo "==> Applying D1 migrations..."
  npx wrangler d1 migrations apply "$DB_NAME" --remote
}

command="${1:-build}"
case "$command" in
  install)
    npm install
    ;;
  build)
    if [[ "${AUTO_SETUP_D1:-0}" == "1" ]]; then migrate_d1; fi
    npm install
    npm run typecheck
    npm run build
    ;;
  dev)
    npm run dev
    ;;
  preview)
    npm run preview
    ;;
  d1-setup|d1-create)
    migrate_d1
    ;;
  d1-migrate)
    migrate_d1
    ;;
  deploy)
    migrate_d1
    npm install
    npm run typecheck
    npm run build
    npx wrangler pages deploy dist --project-name "$PAGES_PROJECT"
    ;;
  *)
    usage
    exit 1
    ;;
esac
