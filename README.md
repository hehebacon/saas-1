# Robotics Hub MVP

A maker-focused robotics workspace prototype: projects, a sample component library, a draft BOM/compatibility checklist, CAD concept preview, firmware editor, and early marketplace/funding surfaces.

## Current scope

- **Dashboard & projects:** create projects in the current browser session.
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
- Optional: Cloudflare account and Wrangler authentication for deployment/D1.

## Local development

```bash
bash build.sh install
bash build.sh dev
```

Open the local URL printed by Vite.

## Production build

```bash
bash build.sh build
```

The static site is generated in `dist/`.

## Deploy to Cloudflare Pages

1. Authenticate Wrangler: `npx wrangler login`.
2. Create a Pages project named `robotics-hub` in the Cloudflare dashboard, or set `CF_PAGES_PROJECT` to an existing project.
3. Run `bash build.sh deploy`.

Build settings if configuring Pages from the Git repository:
- Build command: `npm run build`
- Build output directory: `dist`
- Node version: 20+

## Optional D1 setup

D1 is intentionally not required for the current front-end prototype. The SQL schema is provided for the next persistence milestone.

```bash
bash build.sh d1-create
```

Copy the returned database ID into `wrangler.toml`, uncomment the `[[d1_databases]]` binding, then run:

```bash
bash build.sh d1-migrate
```

The current UI does not yet read/write D1; browser-local project/code state is temporary and device-specific. Add authenticated API routes and ownership checks before persisting user data.

## Architecture notes

- React + TypeScript + Vite.
- Cloudflare Pages static output.
- Optional Cloudflare D1 schema for projects, components, project BOM rows and versioned project files.
- Compatibility results must eventually carry evidence/provenance (manufacturer datasheet, community submission, inferred, or unverified).
- Keep sponsored placement separate from compatibility scoring.
- Add real CAD/physics engines, secure authentication, marketplace payment provider, dispute handling, and legally reviewed crowdfunding flows as separate milestones.
