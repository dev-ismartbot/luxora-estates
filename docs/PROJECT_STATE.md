# Project state

Updated: 2026-10-14. Latest completed task: **Step 2 — monorepo initialization**.

Hosting decision (2026-10-14): Initial release uses `main`, one Vercel frontend project, one Render NestJS service and one Supabase project. A second hosted environment is deferred until after project completion. Local development remains supported; existing `APP_ENV` values remain valid. Hosted release values are `APP_ENV=prod` and `NODE_ENV=production`.

Deployment configuration update (2026-10-14): Render is set to Singapore and deploys `main` after CI checks pass once connected. Vercel Git deployments are enabled for `main` only; its Production branch must be set to `main` in project settings. Local development continues on `localhost` with local PostgreSQL when database access is implemented. No provider resources or database connections were created by this change.

Render plan update (2026-10-14): The `luxora-api` Blueprint web service now specifies `plan: free`. The Blueprint defines no Render database; hosted PostgreSQL remains assigned to Supabase. No provider resources or deployments were created.

## Status
Steps 1 and 2 are complete within their scopes. Step 3 local preparation is recorded; GitHub push and cloud provisioning remain pending. Steps 4–20 remain pending. The product is still a skeleton; domain features are not implemented.

## Current implementation
One pnpm workspace with apps/web (Next App Router/TypeScript/Tailwind), apps/api (Nest TypeScript ESM) and packages/contracts (shared Zod schemas/types). Health is served at GET /api/v1/health. Minimal homepage uses the shared schema for its connection indicator. Root scripts support development, lint/type/format/test/build and runtime verification. Dependencies are pinned and lockfile installed successfully.

## Actual checks
See STEP_2_VERIFICATION.md. Lint, types, formatting, four foundation tests, both production builds, frozen install and peer checks pass. Actual dev/prod startup, shared health response, frontend HTML/CSS/CORS/404 checks pass. No Chromium browser QA was run.

## Evidence boundaries
- No PostgreSQL/Drizzle schema, connection or migration executed; implementation is Step 4.
- No authentication/provider/API domain workflow/payment/chat/3D implementation.
- Local `.git` initialized on empty `main`; `.git/index.lock` write was denied, so no files were staged or committed and `develop` was not created. No GitHub remote/repository or cloud resource created. Existing local `.env` files remain ignored.
- Step 3 adds Vercel monorepo build configuration, a single Render service blueprint and an actual/pending resource inventory. The latest repository configuration enables future Git deployment from `main` (Render after CI checks pass); no deployment was started.
- No Vercel/Render/Supabase deployment, checkout or live payment.
- Source audit stays unchanged. Concept boards are visual references, not inventory or GLB models.

## Remaining gates
OPEN_QUESTIONS Q01–Q15 remain. Resolve applicable values before the relevant feature; do not pretend Step 2 settled session/logout, retention, property enums, price matching, upload limits or payment/chat parity.

## Step 3 outcome

Partial. Local hosting configuration and single-environment inventory are ready. `develop` is no longer required for the initial release. Render's Singapore region and `free` web service plan are selected; Supabase region/plan, billing approval, secure secret entry, actual resource URLs and provisioning remain manual. Future automatic deployment from `main` is configured but cannot occur without provider resources and GitHub connection. No database tables, migrations, authentication policies or Step 4 work were started.

## Next action — Step 4 only after Step 3 manual blockers are resolved
```text
Read AGENTS.md and docs/PROJECT_STATE.md. Complete Step 3 from
IMPLEMENTATION_PLAN.md: inspect Git/provider access, prepare the single
repository on main and the single Vercel/Render/Supabase resource
inventory. Preserve the working Step 2 code and documentation. Use authorized
integrations when available and provide exact dashboard actions for missing
access. Never invent resource IDs/URLs or commit secrets. Do not begin Step 4
or deploy incomplete functionality to production. Update state and report
actual results, manual actions and blockers.
```

## Manual work
If working locally, extract the latest Step 2 source ZIP, install Node 24/pnpm 11.25.0, install frozen dependencies and follow GETTING_STARTED.md. No provider credentials are needed to run the skeleton. Step 3 requires GitHub/hosting account authorization and region/plan choices. A second hosted environment is deferred until after project completion.

## Completion log
| Step | Status | Evidence |
|---|---|---|
| 1 | Documentation complete | VALIDATION_REPORT.md |
| 2 | Foundation complete | STEP_2_VERIFICATION.md |
| 3 | Partial: single-environment local configuration complete; local Git write blocked | `docs/ENVIRONMENTS.md`, `render.yaml`, `apps/web/vercel.json`; stage/commit, provider provisioning and remote push pending |
| 4–20 | Pending | No implementation/deployment evidence |
