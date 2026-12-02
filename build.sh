#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"
DB_NAME="${CF_D1_DATABASE_NAME:-robotichub}"
PAGES_PROJECT="${CF_PAGES_PROJECT:-robotics-hub}"
PROGRAM_PAGES_PROJECT="${CF_PROGRAM_PAGES_PROJECT:-robotics-hub-program}"
ADVANCED_PAGES_PROJECT="${CF_ADVANCED_PAGES_PROJECT:-robotics-hub-advanced}"

usage() {
  cat <<'EOF'
Robotics Hub build helper
  bash build.sh install
  bash build.sh build
  bash build.sh build-program
  bash build.sh build-advanced
  bash build.sh deploy-program
  bash build.sh deploy-advanced
  bash build.sh dev
  bash build.sh preview
  bash build.sh d1-setup
  bash build.sh d1-migrate
  bash build.sh deploy

Environment:
  CF_D1_DATABASE_NAME   D1 database name (default: robotichub)
  CF_D1_DATABASE_ID     Reuse an existing D1 database ID
  CF_PAGES_PROJECT      Pages project name (default: robotics-hub)
Cloudflare authentication for manual D1/deploy commands:
  npx wrangler login (local) or CLOUDFLARE_API_TOKEN (CI)
EOF
}

ensure_d1() {
  echo "==> Checking Cloudflare D1 configuration..."
  local db_id="${CF_D1_DATABASE_ID:-}"
  if [[ -z "$db_id" && -f wrangler.toml ]]; then
    db_id="$(node -e 'const fs=require("fs");const t=fs.readFileSync("wrangler.toml","utf8");const m=t.match(/^database_id\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]/m);if(m&&m[1]!=="REPLACE_WITH_YOUR_D1_DATABASE_ID")process.stdout.write(m[1])')"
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
let text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 'name = "robotics-hub"\\ncompatibility_date = "2026-11-29"\\npages_build_output_dir = "./dist"\\n'
text = text.replace(/\\n?# D1 is optional[\\s\\S]*$/, '').trimEnd()
const block = "\\n\\n[[d1_databases]]\\nbinding = \\"DB\\"\\ndatabase_name = \\"" + process.env.RH_D1_NAME + "\\"\\ndatabase_id = \\"" + process.env.RH_D1_ID + "\\"\\n"
if (/^\\[\\[d1_databases\\]\\]/m.test(text)) {
  text = text.replace(/^binding\\s*=\\s*".*"$/m, 'binding = "DB"')
  text = text.replace(/^database_name\\s*=\\s*".*"$/m, 'database_name = "' + process.env.RH_D1_NAME + '"')
  text = text.replace(/^database_id\\s*=\\s*".*"$/m, 'database_id = "' + process.env.RH_D1_ID + '"')
} else {
  text += block
}
fs.writeFileSync(file, text + '\\n')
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
    echo "==> Building Pages application (D1 migrations are managed separately)..."
    npm run typecheck
    npm run build
    ;;
  build-program)
    npm install
    npm run typecheck
    echo "==> Building standalone Robotics Hub Program app..."
    npx vite build --config vite.program.config.ts
    ;;
  build-advanced)
    npm install
    npm run typecheck
    echo "==> Building standalone Robotics Hub Advanced app..."
    npx vite build --config vite.advanced.config.ts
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
  deploy-program)
    npm install
    npm run typecheck
    npx vite build --config vite.program.config.ts
    npx wrangler pages deploy dist-program --project-name "$PROGRAM_PAGES_PROJECT"
    ;;
  deploy-advanced)
    npm install
    npm run typecheck
    npx vite build --config vite.advanced.config.ts
    npx wrangler pages deploy dist-advanced --project-name "$ADVANCED_PAGES_PROJECT"
    ;;
  *) usage; exit 1 ;;
esac
