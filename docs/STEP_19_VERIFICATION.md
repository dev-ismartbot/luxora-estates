# Step 19 — Release readiness and acceptance

Date: 2026-10-20. Status: complete locally; pending this step's review/commit checkpoint. No provider dashboard, hosted service, production database, migration or deployment was accessed or changed. The first GitHub Actions run is pending the later authorized push/PR.

## Changes

- Added `.github/workflows/ci.yml`. Pull requests and pushes to `main` use Node 24.15.0, pnpm 11.25.0 and an ephemeral PostgreSQL 16 service. The workflow installs from the frozen lockfile, installs Chromium, runs `pnpm check`, applies migrations to the guarded local-named CI database, runs all DB/HTTP integration tests, and runs production/development runtime and browser checks. CI receives no production secrets.
- Added exact 30 MiB acceptance and 30 MiB + 1 byte rejection coverage for builder property-media uploads.
- Extended `pnpm verify:runtime` to use headless Chromium at a 390×844 reduced-motion viewport. It checks the mobile menu, account-creation navigation, horizontal overflow, uncaught browser errors and the same flows in production and webpack development. The runtime verifier now starts Next development with webpack, matching the reload workaround in the web package script.
- Updated the getting-started and project-state records. No application schema or migration changed.

## Verification evidence

- `pnpm install --frozen-lockfile` — passed; lockfile is current.
- `pnpm check` — passed: lint, API/web/contracts/tooling typechecks, formatting, 18 API unit/HTTP tests and 24 workspace/client tests.
- `pnpm test:db` — passed all 42 isolated PostgreSQL/HTTP tests. This includes auth and mock OAuth, 30 MiB media boundary, listing lifecycle and ownership, Razorpay mocked recovery/idempotency, chat ownership/stream/deadline and public forms.
- `pnpm verify:runtime --api-port=14101 --web-port=13101` — production build passed; the finalized runtime verifier passed HTTP/contract/CSS/CORS/404 checks plus Chromium mobile menu/signup/overflow flows in both production and webpack development modes.
- `pnpm --filter @luxora/api db:verify:local` — passed read-only: 19 application tables, 19 foreign keys, 19 primary keys, 12 unique constraints and 16 migration-journal entries. No local migration was needed or run.
- `pnpm format:check` and `git diff --check` — passed.

## Configuration and release review

- API CORS and cookie-write Origin checks compare against the configured exact frontend origin. Hosted cookie names use the `__Host-` prefix and Secure/HttpOnly attributes; hosted auth requires an explicit SameSite choice. Tests cover these rules. Real origin topology, OAuth callback registration and browser cookie behavior are not verified.
- Hosted configuration validation requires HTTPS frontend origins and Supabase storage settings for production. Supabase credentials remain backend-only; the storage adapter uses the server service-role key, private object URLs and non-overwriting uploads. No secret or local environment file was read into this report.
- The only migration path in CI is `db:migrate:local`, which rejects non-local hosts and any database name except `luxora_estates_local`. In CI that database belongs to the disposable PostgreSQL service. Production migration remains one controlled, separately authorized action.
- `render.yaml` specifies `autoDeployTrigger: checksPass`. `apps/web/vercel.json` enables Git deployment from `main`, but this file does not prove that Vercel waits for required CI checks. The actual GitHub branch-protection/required-check and Vercel deployment-protection settings need verification before connecting or pushing a release commit. No provider settings were queried.
- The repo documents non-atomic Vercel/Render rollout. Release sequence: verify the existing project identities/settings and backup/recovery readiness; apply reviewed backward-compatible migrations once; deploy the API; smoke-check health/auth/uploads/listing/payment recovery/chat; deploy the frontend; verify old/new client-server compatibility and rollback options. Validate Render free-tier limits for the 30 MiB upload path and long chat stream before release.

## Deferred release gates

The user-reported Vercel, Render and Supabase identities, plans, URLs, runtime health, connection state, and actual deployment controls are unverified. Real Google/LinkedIn OAuth, hosted cookie topology, Supabase Storage, Razorpay live/test account behavior, Groq quality/latency, chat buffering/deadlines, real upload limits, representative-device performance/accessibility and approved legal/model content are unverified. OAuth, payment, inference and storage checks in this step are local/mock/configuration evidence only. The CI workflow has not run on GitHub because no push or provider access was authorized here.

Manual work: none now, per the request to defer manual work until project end. Before Step 20 release, verify the listed provider/branch-protection gates and provide any required provider authorization through the provider UI; never send secrets in chat. Step 19 is complete locally and stops at its review/commit checkpoint. Step 20 remains pending.
