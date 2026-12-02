# Robotics Hub — one Cloudflare Pages deployment

Robotics Hub is deployed as **one Cloudflare Pages project**: `robotics-hub`.

All three experiences are served by the same build, origin, Pages Functions, and D1 binding:

| Experience | URL path | Build |
| --- | --- | --- |
| Public landing page | `/` | `bash build.sh build` |
| Dashboard | `/dashboard/` | same build |
| Program Studio | `/program/project/:projectId` | same build |
| Advanced Studio | `/advanced/project/:projectId` | same build |

## Cloudflare Pages settings

Use the existing Pages project `robotics-hub` connected to `hehebacon/saas-1`, branch `main`.

- Root directory: `/`
- Build command: `bash build.sh build`
- Build output directory: `dist`
- Keep the root `functions/` directory enabled.

The `public/_redirects` file provides SPA fallback routing so direct visits and refreshes on `/program/...` and `/advanced/...` load the main app. Pages Functions continue to handle the `/api/*` endpoints.

## Shared data and authentication

All routes use the same origin, so they share the existing secure session cookie and the same D1 binding:

- Variable name: `DB`
- Database: `robotichub`
- Database ID: `ff7a2fd1-7487-41e4-b731-9065a968f8f4`

Program and Advanced remain separate editing experiences and URLs, but both read and write the same project records. The main Pages project is the only one that needs to build and deploy.
