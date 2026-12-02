# Robotics Hub — separate studio deployments

The repository now builds three independent Cloudflare Pages applications:

| Application | Cloudflare Pages project | Build command | Build output |
| --- | --- | --- | --- |
| Main dashboard | `robotics-hub` | `bash build.sh build` | `dist` |
| Program | `robotics-hub-program` | `bash build.sh build-program` | `dist` |
| Advanced | `robotics-hub-advanced` | `bash build.sh build-advanced` | `dist` |

## Create the two studio Pages projects

Create two additional Pages projects from the same GitHub repository, `hehebacon/saas-1`, branch `main`.

For **both** projects:
- Root directory: `/`
- Framework preset: `None`
- Build command: use the command from the table above.
- Build output directory: use the `dist`.
- Keep the `functions/` directory at the repository root so the Pages API routes are deployed with each app.

Project names are intentionally set to:
- `robotics-hub-program` → `https://robotics-hub-program.pages.dev`
- `robotics-hub-advanced` → `https://robotics-hub-advanced.pages.dev`

The dashboard links use these addresses. If Cloudflare assigns different project URLs, update `src/studioUrls.ts` and commit the change.

## Attach the shared D1 database

In **each** new Pages project, open Settings → Functions → D1 database bindings and add:

- Variable name: `DB`
- Database: `robotichub`
- Database ID: `ff7a2fd1-7487-41e4-b731-9065a968f8f4`

The existing migrations are shared; do not create a new database for either studio.

## Sign-in behavior

Program and Advanced use the same account records and project data in D1. Because each `pages.dev` app has its own browser origin, sign in once in each app with the same Robotics Hub account. Each app keeps its own secure session cookie.

## Shared project data

Both studios open `/project/<projectId>` on their own domain and use the same `/api/project` Pages Function backed by the shared D1 database. Saved CAD and firmware changes are polled every 2.5 seconds, so the other open studio refreshes saved changes automatically. Unsaved local edits are not overwritten by polling.

## Optional CLI deployment

After authenticating Wrangler, run:

- `bash build.sh deploy-program`
- `bash build.sh deploy-advanced`

The normal GitHub → Cloudflare Pages auto-deploy workflow can also be used. Each Pages project builds in its own isolated environment, so reusing the `dist` folder is safe.
