#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"
DB_NAME="${CF_D1_DATABASE_NAME:-robotichub}"
PAGES_PROJECT="${CF_PAGES_PROJECT:-robotics-hub}"

usage() {
  cat <<'EOF'
Robotics Hub build helper
  bash build.sh install
  bash build.sh build
  bash build.sh dev
  bash build.sh preview
  bash build.sh d1-setup
  bash build.sh d1-migrate
  bash build.sh deploy

Environment:
  CF_D1_DATABASE_NAME   D1 database name (default: robotichub)
  CF_D1_DATABASE_ID     Reuse an existing D1 database ID
  CF_PAGES_PROJECT      Pages project name (default: robotics-hub)
  AUTO_SETUP_D1=1       Explicitly run remote D1 setup/migrations during "build"
Cloudflare authentication: npx wrangler login (local) or CLOUDFLARE_API_TOKEN (CI)
EOF
}

ensure_d1() {
  echo "==> Checking Cloudflare D1 configuration..."
  local db_id="${CF_D1_DATABASE_ID:-}"
  if [[ -z "$db_id" && -f wrangler.toml ]]; then
    db_id="$(node -e 'const fs=require("fs");const t=fs.readFileSync("wrangler.toml","utf8");const m=t.match(/^database_id\s*=\s*["\x27]([^"\x27]+)["\x27]/m);if(m&&m[1]!=="REPLACE_WITH_YOUR_D1_DATABASE_ID")process.stdout.write(m[1])')"
  fi
  if [[ -z "$db_id" ]]; then
    echo "==> Creating D1 database: $DB_NAME"
    local output
    output="$(npx wrangler d1 create "$DB_NAME" 2>&1)" || {
      echo "$output"
      echo "If this database already exists, set CF_D1_DATABASE_ID and retry."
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
const block = "\n\n[[d1_databases]]\nbinding = \"DB\"\ndatabase_name = \"" + process.env.RH_D1_NAME + "\"\ndatabase_id = \"" + process.env.RH_D1_ID + "\"\n"
if (/^\[\[d1_databases\]\]/m.test(text)) {
  text = text.replace(/^binding\s*=\s*".*"$/m, 'binding = "DB"')
  text = text.replace(/^database_name\s*=\s*".*"$/m, 'database_name = "' + process.env.RH_D1_NAME + '"')
  text = text.replace(/^database_id\s*=\s*".*"$/m, 'database_id = "' + process.env.RH_D1_ID + '"')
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

case "${1:-build}" in
  install) npm install ;;
  build)
    npm install
    if [[ "${AUTO_SETUP_D1:-0}" == "1" || -n "${CLOUDFLARE_API_TOKEN:-}" ]]; then
      if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
        echo "AUTO_SETUP_D1=1 requires CLOUDFLARE_API_TOKEN in CI."
        exit 1
      fi
      migrate_d1
    else
      echo "Skipping remote D1 migrations: CLOUDFLARE_API_TOKEN is not configured."
      echo "Add CLOUDFLARE_API_TOKEN to Cloudflare Pages environment variables to enable automatic migrations."
    fi
    npm run typecheck
    npm run build
    ;;
  dev) npm run dev ;;
  preview) npm run preview ;;
  d1-setup|d1-create|d1-migrate) npm install; migrate_d1 ;;
  deploy)
    npm install
    migrate_d1
    npm run typecheck
    npm run build
    npx wrangler pages deploy dist --project-name "$PAGES_PROJECT"
    ;;
  *) usage; exit 1 ;;
esac
