# Project state

Updated: 2026-10-15. Latest completed task: **Step 2 — monorepo initialization**.

Hosting decision (2026-10-14): Initial release uses `main`, one Vercel frontend project, one Render NestJS service and one Supabase project. A second hosted environment is deferred until after project completion. Local development remains supported; existing `APP_ENV` values remain valid. Hosted release values are `APP_ENV=prod` and `NODE_ENV=production`.

Deployment configuration update (2026-10-14): Render is set to Singapore and deploys `main` after CI checks pass once connected. Vercel Git deployments are enabled for `main` only; its Production branch must be set to `main` in project settings. Local development continues on `localhost` with local PostgreSQL when database access is implemented. No provider resources or database connections were created by this change.

Render plan update (2026-10-14): The `luxora-api` Blueprint web service now specifies `plan: free`. The Blueprint defines no Render database; hosted PostgreSQL remains assigned to Supabase. No provider resources or deployments were created.

Schema decision update (2026-10-14): D32–D37 record approved refresh-session hashing, soft deletion/restrictive references, plan IDs and verified payment evidence, media/request records, and normalized/idempotent public forms. The repository contains the product audit and source register but no legacy project/source tree to extract missing property rules from. This update is documentation only; the applied initial migration and local database are unchanged.

Account schema update (2026-10-14): `0001_melted_luckman.sql` adds nullable `users.deleted_at` and `refresh_sessions` with a unique token-hash primary key, restrictive user FK, user lookup index, and created/expiry/revocation timestamps. It was applied only to `luxora_estates_local`; the earlier `0000` migration was preserved. Auth transport, rotation, retention and permanent cleanup remain open.

Listing schema update (2026-10-14): `0002_complex_radioactive_man.sql` adds nullable `properties.deleted_at`. It was applied and verified only in `luxora_estates_local`; migrations `0000` and `0001` remain unchanged. Public visibility filtering, permanent deletion, retention and file cleanup are not implemented.

Property schema update (2026-10-14): D38 and `0003_cloudy_prism.sql` add approved property coordinates, JSON string-array features, structured prices in their stated currency, and legacy display-price text. It was applied and verified only in `luxora_estates_local`; prior migrations remain unchanged. Cross-currency INR budget matching and price sorting remain open; no API or UI was added.

Media schema update (2026-10-14): `0004_fixed_rhino.sql` adds nullable text `property_media.upload_status`; existing `owner_id` remains the ownership reference. It was applied only to `luxora_estates_local`. No values, defaults, transitions, cleanup, retention or authorization behavior were added.

Moderation-request schema update (2026-10-14): D39 and `0005_large_captain_flint.sql` add separate property edit/deletion request tables with UUID request IDs, restrictive requester/property FKs, full-property JSONB prior-state snapshots, unconstrained text statuses, and edit proposal/deletion reason fields. Applied only to `luxora_estates_local`; no request workflow or automatic state change is implemented.

Plan/settings schema update (2026-10-15): D40 and `0006_aromatic_gideon.sql` add unseeded `subscription_plans` and `system_settings` foundations. Plan duration uses a unit-neutral PostgreSQL interval; plan currency/price semantics, FREE allowance and paid values remain open. Applied only to `luxora_estates_local`; no payment, purchase or entitlement schema was added.

Payment schema update (2026-10-15): D41 and `0007_luxuriant_bedlam.sql` add required plan currency, immutable full-plan/charged-term order snapshots, verified provider-event evidence and entitlement history linked to successful events. Local plans had zero rows before the migration, so no currency backfill was needed. Applied only to `luxora_estates_local`; no provider integration, endpoint or checkout was added.

Public-form schema update (2026-10-15): D42 and `0008_nervous_maddog.sql` add viewing requests, appointments and newsletter subscriptions with normalized-value checks and unique idempotency keys. Required appointment DATE and optional TIME are stored without timezone conversion; interpretation remains open. Applied and verified only in `luxora_estates_local`; no API/UI workflow or cleanup was added.

Chat-context schema update (2026-10-15): D43 and `0009_bent_microbe.sql` add owner-bound `chat_filter_state` with JSONB context, documented history caps, separate context expiry and paired expiring lock fields. Applied and verified only in `luxora_estates_local`; no chatbot endpoint, provider integration or cleanup behavior was added.

## Status
Steps 1 and 2 are complete within their scopes. Step 3 local preparation is recorded; cloud provisioning remains pending. Step 4 has a locally applied and verified foundational schema, with domain coverage partial while policy gates remain open. Steps 5–20 remain pending. The product is still a skeleton; domain features are not implemented.

## Current implementation
One pnpm workspace with apps/web (Next App Router/TypeScript/Tailwind), apps/api (Nest TypeScript ESM) and packages/contracts (shared Zod schemas/types). Health is served at GET /api/v1/health. Minimal homepage uses the shared schema for its connection indicator. Root scripts support development, lint/type/format/test/build and runtime verification. Dependencies are pinned and lockfile installed successfully.

Step 4 adds pinned Drizzle ORM/Kit and `pg` to the API, sixteen partial-domain tables, generated versioned migration files, and a localhost-only migration runner. Schema coverage and deferred decisions are in `STEP_4_SCHEMA.md`. No database-backed API route is added.

## Actual checks
See STEP_2_VERIFICATION.md. Lint, types, formatting, four foundation tests, both production builds, frozen install and peer checks pass. Actual dev/prod startup, shared health response, frontend HTML/CSS/CORS/404 checks pass. No Chromium browser QA was run.

Step 4 checks: Drizzle Kit generated and checked the initial migration; workspace lint, typecheck and production builds pass; four foundation tests pass outside the sandbox. After correcting the local credential, the guarded migration and read-only schema verification passed against `luxora_estates_local`: four tables, five foreign keys, three unique constraints and one journal entry. See `STEP_4_SCHEMA.md`.

Account schema check: `0001_melted_luckman.sql` generated and passed Drizzle Kit check; local migration and schema verification passed with five tables, six foreign keys, five primary keys, three additional unique constraints and two journal entries. API lint/typecheck/build and formatting are checked for this change; no provider integration or auth behavior is claimed.

Listing schema check: `0002_complex_radioactive_man.sql` generated and passed Drizzle Kit check; local migration and schema verification passed with nullable `properties.deleted_at` and three journal entries. API lint, typecheck and build, four foundation tests, formatting and `git diff --check` pass. The first test attempt hit a sandbox `tsx` system error; the rerun outside the sandbox passed.

Property schema check: `0003_cloudy_prism.sql` generated; local migration and verification passed with the new property columns/checks and four journal entries. API and formatting results are in the completion report.

Media schema check: `0004_fixed_rhino.sql` generated; local migration and verification passed with nullable `upload_status`, unchanged `owner_id` and five journal entries. API and formatting results are in the completion report.

Moderation-request schema check: `0005_large_captain_flint.sql` generated; local migration and verification passed with seven tables, ten restrictive FKs and six journal entries. API and formatting results are in the completion report.

Plan/settings schema check: `0006_aromatic_gideon.sql` generated; local migration and verification passed with nine tables and seven journal entries. API and formatting results are in the completion report.

Payment schema check: `0007_luxuriant_bedlam.sql` generated; local migration and verification passed with twelve tables, fifteen restrictive FKs and eight journal entries. API and formatting results are in the completion report.

Public-form schema check: `0008_nervous_maddog.sql` generated; local migration and verification passed with fifteen tables, seventeen restrictive FKs and nine journal entries. API and formatting results are in the completion report.

Chat-context schema check: `0009_bent_microbe.sql` generated; local migration and verification passed with sixteen tables, eighteen restrictive FKs and ten journal entries. API and formatting results are in the completion report.

## Evidence boundaries
- Drizzle schema and initial migration were generated, applied and verified only on local PostgreSQL. The earlier `28P01` credential error was resolved. No hosted database was contacted.
- No authentication/provider/API domain workflow/payment/chat/3D implementation.
- Local `main` and GitHub remote exist; recent hosting configuration was pushed. No cloud resource was created. Existing local `.env` files remain ignored.
- Step 3 adds Vercel monorepo build configuration, a single Render service blueprint and an actual/pending resource inventory. The latest repository configuration enables future Git deployment from `main` (Render after CI checks pass); no deployment was started.
- No Vercel/Render/Supabase deployment, checkout or live payment.
- Source audit stays unchanged. Concept boards are visual references, not inventory or GLB models.

## Remaining gates
Phase 1 documentation pass (2026-10-15): D44–D52 select reversible technical defaults for search conversion, plan validation, Razorpay recovery, moderation conflicts, media lifecycle, literal form dates, auth transport, chat token/lock/expiry and no destructive cleanup. Q01/Q04/Q06/Q07/Q08/Q10/Q11 are resolved for implementation, not declared legacy parity. Q03 remains an evidence gap; Q09 and Q12–Q15 require feature/deployment checks. Business inputs are actual FREE/paid plan values and a retention/anonymization schedule; authorized Razorpay test-account access is needed for provider verification. No code, migration, database, resource or provider setting changed in this pass.

Documentation checks for this pass: `pnpm format:check` and `git diff --check` pass. No tests, migrations, provider calls or deployment were run for this documentation-only update.

## Step 3 outcome

Partial. Local hosting configuration and single-environment inventory are ready. `develop` is no longer required for the initial release. Render's Singapore region and `free` web service plan are selected; Supabase region/plan, billing approval, secure secret entry, actual resource URLs and provisioning remain manual. Future automatic deployment from `main` is configured but cannot occur without provider resources and GitHub connection. No database tables, migrations, authentication policies or Step 4 work were started.

## Next action — Step 5 on separate request
```text
Apply D32–D52 in the relevant later steps, using local or mocked evidence until
provider accounts and business values are supplied. Do not connect to Supabase,
deploy, or begin Step 5 without a separate request.
```

## Manual work
If working locally, extract the latest Step 2 source ZIP, install Node 24/pnpm 11.25.0, install frozen dependencies and follow GETTING_STARTED.md. No provider credentials are needed to run the skeleton. Step 3 requires GitHub/hosting account authorization and region/plan choices. A second hosted environment is deferred until after project completion.

## Completion log
| Step | Status | Evidence |
|---|---|---|
| 1 | Documentation complete | VALIDATION_REPORT.md |
| 2 | Foundation complete | STEP_2_VERIFICATION.md |
| 3 | Partial: single-environment local configuration complete; local Git write blocked | `docs/ENVIRONMENTS.md`, `render.yaml`, `apps/web/vercel.json`; stage/commit, provider provisioning and remote push pending |
| 4 | Partial schema coverage: account/session, property/media/moderation, plan/settings, payment/entitlement, public-form and chat-context migrations verified locally; policy gates open | `docs/STEP_4_SCHEMA.md`; sixteen tables and ten journal entries verified |
| 5–20 | Pending | No implementation/deployment evidence |
