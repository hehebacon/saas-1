# Robotics Hub MVP

A maker-focused robotics workspace prototype with account sign-in, projects, a sample component library, a draft BOM/compatibility checklist, CAD concept preview, firmware editor, and early marketplace/funding surfaces.

## Current scope

- **Accounts:** email/password sign-up, sign-in, session lookup and sign-out using Cloudflare Pages Functions + D1.
- **Sessions:** random opaque session token in an HttpOnly, Secure, SameSite=Lax cookie; only its SHA-256 hash is stored in D1.
- **Passwords:** PBKDF2-HMAC-SHA-256 with a unique random salt (120,000 iterations). Minimum 10 characters.
- **Dashboard & projects:** create projects in the current browser session. Project persistence/ownership APIs are a later milestone.
- **Component library:** search/filter six sample components, add/remove them from a draft BOM, and see an indicative total.
- **Compatibility checklist:** basic demo rules only. Missing data is shown as unverified rather than treated as a pass.
- **CAD Studio:** illustrative assembly preview, not a parametric CAD kernel or an exportable engineering model.
- **Code Studio:** editable Arduino-style sample, saved to browser local storage.
- **Simulation:** reserved workspace; no physics engine is connected.
- **Marketplace, auctions and funding:** UI prototypes only. No payments, orders, bidding, escrow, or investment transactions.

All component specifications and prices are sample data. Verify manufacturer datasheets and real hardware before building.

## Requirements

- Node.js 20+
- npm
- Cloudflare account, Wrangler authentication and permission to create D1 databases for deployment.

## Local development

```bash
bash build.sh install
bash build.sh dev
```

The UI can be previewed locally, but authentication requires the Cloudflare Pages Functions runtime and a configured D1 database. For a local end-to-end auth test, use `npx wrangler pages dev dist` after building and configuring a local/remote D1 binding.

## Production build

```bash
bash build.sh build
```

The static assets are generated in `dist/`. This command intentionally does not contact Cloudflare or run remote migrations, so it works in Cloudflare Pages CI without exposing an API token. Run `bash build.sh d1-setup` separately from an authenticated terminal to create/configure D1 and apply migrations. Only set `AUTO_SETUP_D1=1` when you deliberately want the build command to run remote migrations and have configured Cloudflare authentication.

## Deploy — automatic D1 setup

The existing D1 database is configured as `robotichub` with ID `ff7a2fd1-7487-41e4-b731-9065a968f8f4`; the deploy script reuses this binding and applies pending migrations.

1. Authenticate once: `npx wrangler login`.
2. Run:

```bash
bash build.sh deploy
```

The deploy command automatically:
1. Reuses the configured D1 database named `robotichub`.
2. Applies pending SQL migrations from `migrations/`.
3. Installs dependencies, type-checks and builds the frontend.
4. Deploys the site and Pages Functions to Cloudflare Pages.

For a Git-connected Cloudflare Pages build, use `bash build.sh build`; apply migrations separately with `bash build.sh d1-setup` from an authenticated terminal. Do not put a Cloudflare API token in source code or commit it to GitHub.

Optional environment variables:

- `CF_D1_DATABASE_NAME`: database name (default `robotichub`).
- `CF_D1_DATABASE_ID`: reuse an existing D1 database ID instead of creating a new one.
- `CF_PAGES_PROJECT`: Pages project name (default `robotics-hub`).

If you connect the repository directly to Cloudflare Pages instead of using `bash build.sh deploy`, configure a D1 binding named **DB** in the Pages project settings and point it at the database created by the script. Keep the Pages build command as `bash build.sh build` and output directory as `dist`.

## Auth API

- `POST /api/auth/signup` — `{ "name": "...", "email": "...", "password": "..." }`
- `POST /api/auth/login` — `{ "email": "...", "password": "..." }`
- `GET /api/auth/me` — returns the current session user.
- `POST /api/auth/logout` — revokes the current session.

Migration `0002_auth.sql` creates the `users` and `sessions` tables. The app does not yet include email verification, password reset, MFA, or production-grade abuse/rate-limit controls; add those before opening registration broadly. Do not use this MVP as the sole authentication control for sensitive or financial operations.

## Architecture notes

- React + TypeScript + Vite.
- Cloudflare Pages static output and Pages Functions API routes.
- Cloudflare D1 for account/session storage and the initial project/component schema.
- Project records, BOM, CAD files and firmware still need authenticated APIs with strict per-user ownership checks before being moved from browser-local state into D1.
- Compatibility results must eventually carry evidence/provenance (manufacturer datasheet, community submission, inferred, or unverified).
- Keep sponsored placement separate from compatibility scoring.
- Add real CAD/physics engines, marketplace payment provider, dispute handling, and legally reviewed crowdfunding flows as separate milestones.
