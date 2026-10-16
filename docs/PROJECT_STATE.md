# Project state

Updated: 2026-10-16. Steps 13–14 are implemented locally and remain uncommitted at this review checkpoint. Branch `codex/steps-5-8-auth-profile-media`; HEAD remains `503a7b1 feat: add plans and entitlements`. Append-only migrations 0014–0015 are applied and verified only on local `luxora_estates_local` (19 application tables, 19 foreign keys, 16 migration journal entries). Step 13 uses provider mocks; Step 14 uses isolated local PostgreSQL/HTTP tests. No provider transaction, hosted access, deployment, commit or push occurred. Plan/FREE values remain unseeded. Prior real OAuth, hosted cookies, Supabase Storage and hosted upload transport remain unverified external gates.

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
Steps 1, 2, 5–14 are complete within their local implementation scopes. Step 6 email/password/session behavior is complete locally; OAuth is implemented with simulated-provider and cryptographic tests, but real provider and hosted-cookie verification remain pending. Step 3 local preparation is complete; the user confirms deployed frontend/backend and Supabase creation, while hosted configuration is unverified here. Step 4 foundational schema is locally verified and extended by migrations 0010–0015. Steps 9–14 evidence is in their verification reports. Steps 15–20 remain pending.

## Current implementation
One pnpm workspace with apps/web (Next App Router/TypeScript/Tailwind), apps/api (Nest TypeScript ESM) and packages/contracts (shared Zod schemas/types). Health is served at GET /api/v1/health. Steps 7–10 provide the design system, profile/media workflows, listing/moderation, and public discovery. Root scripts support development, lint/type/format/test/build and runtime verification. Dependencies are pinned and lockfile is up to date.

Step 13 adds authenticated Razorpay order creation and verification, immutable checkout snapshots, per-user idempotency, unresolved-order recovery, server-side capture/amount/currency/order checks, and once-only transactional entitlement replacement. `/subscription` starts Razorpay Checkout for configured paid plans; the legacy direct upgrade endpoint returns 410. Append-only migration 0014 adds provider order/receipt and idempotency references. No plan values or payment credentials are configured. Razorpay test/live behavior and browser purchase remain unverified until the project-end manual pass. See `STEP_13_VERIFICATION.md`.

Step 14 adds public enquiry, appointment, and newsletter persistence routes with shared Zod validation, normalized email/phone, literal appointment DATE/TIME, availability checks, same-payload idempotency replay and conflict handling, and configurable per-endpoint socket-IP write limits. Property detail has a working viewing-request dialog; newsletter forms are connected on home/footer. The reusable appointment form saves requests and is ready for Step 15 chat-card integration. Migration 0015 stores endpoint-scoped payload hashes and replay references. No email is sent, appointment confirmed, or assignment made. See `STEP_14_VERIFICATION.md`.

Step 4 established Drizzle ORM/Kit and `pg` with the initial partial-domain schema, versioned migrations and a localhost-only migration runner. The schema now has nineteen application tables; Steps 6, 8, 13 and 14 added append-only auth/profile/payment/public-form migrations through 0015. Schema coverage and deferred decisions are in `STEP_4_SCHEMA.md`.

Step 5 adds immutable validated configuration, a managed lazy Drizzle/pg pool with transaction/shutdown support, a nonsecret database-connectivity readiness route, strict-validation and response-allowlist helpers, consistent safe errors/request-ID logs, default-deny authentication/role/ownership infrastructure, exact-origin credentialed CORS, JSON/request receive limits and bounded configurable process-local IP throttling. Production auth/owner adapters deny access until later feature modules supply real implementations. See `STEP_5_VERIFICATION.md` for defaults and reverse-proxy/distributed-limit boundaries.

Step 6 adds strict registration/login, salted scrypt password storage, JOSE access JWTs, database-authoritative roles/session revocation, hashed opaque refresh rotation/reuse handling, CSRF/Origin protection, server logout and browser-bound OAuth state/identity/exchange infrastructure. Auth pages use memory-only tokens and coordinated refresh/retry; `/sell` and `/admin` contain minimal role landing shells only. Append-only 0010 adds unique session IDs, OAuth identities and one-use flows; eighteen tables/eleven journal entries are verified locally. No plan values were seeded. See `STEP_6_VERIFICATION.md`.

Step 8 adds `/profile`, own-profile read/edit, builder company/specializations, explicit public-builder/admin-user serializers and API-only self/admin soft deletion through one service. Uploads use the authenticated Next `/api/upload` streaming adapter and Nest-owned multipart/signature/size/owner checks; local storage is ignored under `apps/api/.local-media`, while hosted configuration requires a private Supabase bucket and backend-only service key. Profile photos are strictly below 5 MiB; listing media accepts the selected JPEG/PNG/WebP/MP4/WebM signatures up to 30 MiB. No file cleanup runs. Append-only 0011 adds profile-photo media reference and specializations. User decisions D53 are applied through 0012 (reusable personal names) and 0013 (one active builder per normalized company name); fourteen journal entries verify locally. Real Supabase Storage and Vercel/Render transit remain unverified under Q09. See `STEP_8_VERIFICATION.md`.

## Actual checks

Step 7: `pnpm check` passed lint/types/formatting and twenty-one tests; `pnpm verify:runtime --api-port=14001 --web-port=13001` passed both builds and local production/development HTTP checks, including preview exclusion in production. Actual desktop/tablet/mobile browser checks covered modal keyboard containment/return, drawer/menu, validation retention, toast dismissal, currency persistence and 320px reflow. Reduced-motion CSS was inspected; native preference/200% zoom and human screen-reader coverage remain release checks. See STEP_7_VERIFICATION.md. No migration, hosted call, deployment, commit or push was performed.

Step 8: append-only `0011_known_mockingbird.sql` applied only to guarded local `luxora_estates_local`; read-only verifier passed with eighteen tables, nineteen foreign keys, twelve journal entries, `users.photo_media_id` and `users.specializations`. Final `pnpm check` passed lint, typechecks, formatting and 22 API/workspace tests. `pnpm --filter @luxora/api test:db` passed eight tests, including unauthenticated upload rejection, invalid signature, exact photo size limit, foreign media rejection, public serializer allowlists, profile edits, builder fields, pending-payment deletion protection, session revocation and retained orphan file after a simulated database failure. `git diff --check` passed. `pnpm verify:runtime --api-port=14001 --web-port=13001` built contracts/API but Next's Turbopack CSS worker exited before connecting during the web production build, including on an approved outside-sandbox retry; web runtime verification remains unconfirmed. Local filesystem storage and real PostgreSQL/HTTP were exercised; Supabase/host transit were not. See STEP_8_VERIFICATION.md.

Step 9: `pnpm check` passed lint, types, formatting and all 26 unit/HTTP tests. `pnpm --filter @luxora/api test:db` passed all 13 DB tests, including the allowance preflight and five listing/moderation cases. `git diff --check` passed. The web production build again failed in Next.js 16.4 Turbopack's CSS worker on `globals.css`, so production web rendering/browser QA remain unverified. No migration was needed or run; the Drizzle journal remains fourteen entries through `0013_heavy_ares`. Step 9 behavior and manual/release gates are recorded in `STEP_9_VERIFICATION.md`.

Step 10: `pnpm check` passed lint, types, formatting and 23 unit/HTTP tests. `pnpm --filter @luxora/api test:db` passed all 14 local DB/HTTP tests, including discovery filters, INR budget conversion, paging, visible-only detail, agencies, stats and exchange-rate overrides. `pnpm --filter @luxora/web exec next build --webpack` passed production compilation, TypeScript and prerendering; default `pnpm --filter @luxora/web build` hit the known Turbopack CSS worker panic on `globals.css`. The seed command populated and verified fixtures in all 18 application tables of local `luxora_estates_local`; a second run inserted no rows. No migration, provider access, deployment, commit or push occurred. See `STEP_10_VERIFICATION.md`.

Step 6: `pnpm check` passed eighteen tests plus lint/types/formatting. `pnpm test:db` passed five local DB/HTTP tests. `pnpm verify:runtime --api-port=14001 --web-port=13001` passed both builds and dev/prod startup/HTTP checks. The local verifier passed eighteen tables, nineteen FKs and eleven journal entries after 0010. Browser QA passed signup/login/logout/reload, role redirects, error recovery, keyboard flow and mobile no-overflow checks using disposable accounts. OAuth evidence is simulated-provider/cryptographic only. Local auth was enabled with a generated or preserved secret in ignored configuration; restart the existing API to load it. No hosted deployment, commit or push was performed.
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

Pre-Step-5 check (2026-10-15): `git status --short --branch` showed a clean local `main` tracking `origin/main`; HEAD was `4b56e64fe9f8b0033e0e91f1c195ec70e314a187` (`docs: finalize phase one decisions`). The configured `origin` is `https://github.com/dev-ismartbot/luxora-estates.git`; no remote request was made. The guarded read-only `pnpm --filter @luxora/api db:verify:local` passed against `luxora_estates_local`, reporting sixteen expected tables, eighteen foreign keys, sixteen primary keys, eleven additional unique constraints and ten migration journal entries. No migrations were run.

Step 5 checks: `pnpm check` passed (lint, types, formatting, eight backend tests plus four existing foundation tests). `pnpm test:db` passed two local PostgreSQL tests, including temporary-table commit/rollback, constraint rollback, statement timeout and real HTTP readiness. `pnpm verify:runtime` passed both production builds and dev/prod local startup/HTTP/CSS/CORS/404 checks. `git diff --check` passed. No migrations, permanent application-data changes, provider calls, deployment, commit or push were performed. Earlier uncommitted documentation edits were preserved.

## Evidence boundaries
- Drizzle schema and initial migration were generated, applied and verified only on local PostgreSQL. The earlier `28P01` credential error was resolved. No hosted database was contacted.
- Authentication is implemented locally; real OAuth/hosted-cookie behavior remains unverified. Profile/listing/payment/chat/3D workflows remain pending.
- Local `main` and a GitHub `origin` remote exist. This check did not query the remote or hosted providers. The user confirms frontend/backend deployment and Supabase project creation; their exact identities, settings, runtime health and hosted migration state are unverified here. Existing local `.env` files remain ignored.
- Step 3 adds Vercel monorepo build configuration, a single Render service blueprint and an actual/pending resource inventory. The latest repository configuration enables future Git deployment from `main` (Render after CI checks pass); no deployment was started.
- No Vercel/Render/Supabase runtime, checkout or live payment is independently verified by this repository review.
- Source audit stays unchanged. Concept boards are visual references, not inventory or GLB models.

## Remaining gates
Phase 1 documentation pass (2026-10-15): D44–D52 select reversible technical defaults for search conversion, plan validation, Razorpay recovery, moderation conflicts, media lifecycle, literal form dates, auth transport, chat token/lock/expiry and no destructive cleanup. Q01/Q04/Q06/Q07/Q08/Q10/Q11 are resolved for implementation, not declared legacy parity. Q03 remains an evidence gap; Q09 and Q12–Q15 require feature/deployment checks. Business inputs are actual FREE/paid plan values and a retention/anonymization schedule; authorized Razorpay test-account access is needed for provider verification. No code, migration, database, resource or provider setting changed in this pass.

The user delegates remaining technical implementation choices to Codex and expects to adjust them later if needed. Use the documented reversible defaults and make module-specific choices with tests and explicit evidence; do not infer unknown legacy constants, seed commercial plan values, set a retention schedule, or claim hosted/provider behavior without verification. This delegation creates no new migration or prerequisite for Step 5.

Plan baseline locked 2026-10-15 at twenty numbered steps. The user requests a review/commit checkpoint after each step. `IMPLEMENTATION_PLAN.md` defines change control: do not add phases or repeatedly move work into new prerequisites; numbered scope changes require an explicit user request or an evidenced constraint and user decision. Status corrections may continue. Steps 9–11 are represented in HEAD; Step 12 is complete in this checkpoint. Later steps remain pending.

Documentation checks for this pass: `pnpm format:check` and `git diff --check` pass. No tests, migrations, provider calls or deployment were run for this documentation-only update.

## Step 3 outcome

Partial by verification evidence. Local hosting configuration and a single-environment inventory are ready. Git `main` and `origin` exist locally. `develop` is no longer required for the initial release. Render's Singapore region and `free` web service plan are specified in the Blueprint. The user confirms that frontend and backend were deployed and Supabase was created using the documented guidance. Actual project IDs/URLs, Supabase region/plan, runtime health, provider settings, database state and automatic-deployment behavior have not been independently checked. Step 3 itself did not implement domain features.

## Next action — Step 15
```text
Complete Step 15: Chat backend, following the locked prompt in IMPLEMENTATION_PLAN.md. Stop after that step and retain its review/commit checkpoint.
```

## Manual work
Manual work: none now, per the user's request to defer manual actions until project end. At that pass, supply real FREE and paid plan values/currency before configuring or selling plans, provide Razorpay test credentials and complete a test transaction, review the browser checkout and payment recovery, and verify provider/hosted behavior. Live KYC/activation remains a later release action. No business values were seeded. A second hosted environment remains deferred until after project completion.

## Completion log
| Step | Status | Evidence |
|---|---|---|
| 1 | Documentation complete | VALIDATION_REPORT.md |
| 2 | Foundation complete | STEP_2_VERIFICATION.md |
| 3 | Partial by verification: repository configuration present; user confirms frontend/backend deployment and Supabase creation; hosted identity/settings/runtime unverified | `docs/ENVIRONMENTS.md`, `render.yaml`, `apps/web/vercel.json`; local `main` at `4b56e64` with `origin` configured before this documentation update |
| 4 | Partial schema coverage: account/session, property/media/moderation, plan/settings, payment/entitlement, public-form and chat-context migrations verified locally; policy gates open | `docs/STEP_4_SCHEMA.md`; current local schema has nineteen tables and sixteen journal entries |
| 5 | Complete locally: reusable backend foundation | `docs/STEP_5_VERIFICATION.md`; HTTP/authorization/serialization tests, real local transaction/readiness checks, workspace/runtime checks |
| 6 | Implemented and verified locally; real OAuth/hosted-cookie checks pending | `docs/STEP_6_VERIFICATION.md`; eighteen tests, five local DB tests, build/runtime and browser QA; 0010 local only |
| 7 | Complete locally; user visual review at checkpoint | STEP_7_VERIFICATION.md; reusable components, local fonts, responsive shells, static hero, precise currency display, internal preview and visual/keyboard QA |
| 8 | Implementation complete locally; runtime verification partial due to Turbopack CSS worker failure; hosted storage and large-upload transport unverified | `docs/STEP_8_VERIFICATION.md`; migration 0011 and local PostgreSQL/filesystem/HTTP checks |
| 9 | Implemented locally; final workspace/DB checks and manual gates recorded | `docs/STEP_9_VERIFICATION.md`; listing lifecycle, concurrent quota, owner/media visibility and moderation tests; no migration |
| 10 | Implemented locally; local fixtures verified across all application tables; browser/provider checks deferred | `docs/STEP_10_VERIFICATION.md`; discovery API/UI, 14 DB tests, workspace checks, webpack build; no migration |
| 11 | Complete and committed locally as `c30715c`; not pushed | `docs/STEP_11_VERIFICATION.md`; favorites API/UI, unavailable markers, 15 local DB tests, workspace checks, webpack build; no migration |
| 12 | Complete locally; checkpoint committed for this request | `docs/STEP_12_VERIFICATION.md`; plan/settings API and UI, quota/expiry integration and local DB tests; no migration or seeded business values |
| 13 | Complete locally; Razorpay test flow not exercised | `docs/STEP_13_VERIFICATION.md`; migration 0014 and 22 local DB/HTTP tests |
| 14 | Complete locally; appointment chat integration is Step 15; retention and hosted checks remain release gates | `docs/STEP_14_VERIFICATION.md`; migration 0015, 26 local DB/HTTP tests, workspace checks and schema verifier |
| 15–20 | Pending | No later domain implementation/deployment evidence |

## Step 7 outcome

UI_UX_SPEC tokens and self-hosted SIL OFL Space Grotesk/Geist fonts are implemented. Shared controls, cards, semantic statuses, responsive tables, native modal dialogs/drawers, dismissible live-announced toasts, skeletons and persistent empty/errors support later screens. Auth forms use shared fields/buttons. Public/mobile navigation/footer and account/admin shells expose current pages; later destinations are visibly unavailable. A static original SVG architectural study is clearly illustrative. Currency preference persists locally; decimal/BigInt presentation preserves amounts, labels and explicit unavailable rates. The development-only component preview returns 404 in production. Details, checks and limitations are in STEP_7_VERIFICATION.md.

Manual work now: none, per the user's request to defer manual checks until project end. Home, login/signup, internal preview, screen-reader and release-browser checks are in that final review pass. Existing OAuth/hosted-cookie gates do not block subsequent local implementation.

## Step 8 outcome

`/profile` now reads and edits name, phone and bio; builders can also edit company and specializations. Profile photo uploads go through the Next adapter to Nest, where the file signature, size, purpose and owner are checked before a media record is stored. Public builders and admin user details use explicit serializers. Self/admin deletion shares a transactionally guarded soft-delete service that blocks unknown/unsettled orders and revokes refresh sessions. Local media uses filesystem storage; hosted mode requires a private Supabase bucket and server-only service-role credentials. Unassigned/shared files remain retained.

Manual work now: none, per the user's request to defer manual checks until project end. Profile review, hosted private-bucket configuration, Vercel/Render upload transit, OAuth and hosted-cookie checks remain in that final pass and do not block later local steps.

## User correction — account names

The user clarified that multiple people may share the same name. The initial schema's `users_name_unique` constraint was an inherited implementation mistake. Append-only migration `0012_flowery_zuras.sql` drops it; unique email remains. D53 also records that, for now, one active builder account may use a company name: migration `0013_heavy_ares.sql` creates a partial unique index over `lower(btrim(company))` for non-deleted builder accounts. A duplicate-company update returns a clear conflict; a soft-deleted builder releases the name. The local verifier checks the index and absence of the old constraint. Verification: migrations applied only to `luxora_estates_local`; schema verifier passed with eighteen tables, nineteen FKs, eleven unique constraints and fourteen journal entries; `pnpm --filter @luxora/api test:db` passed eight tests; `pnpm check`, `pnpm format:check` and `git diff --check` passed. Existing migrations were not edited. This correction does not change the numbered plan.

## Step 9 outcome

`/sell` now submits builder-owned sale listings with structured prices, optional INR lakh/crore entry, media upload progress and Geoapify address lookup. Builder profile listing rows expose moderation status, owner-authorized edits create linked proposals, and deletion requests retain their reason plus full prior property state. The admin property page handles active listings, new submissions, edits, deletions and soft-removal. APIs enforce media ownership, one image and a 15-file total, pending-only actions, conflict checks, public media visibility only for approved/available originals, and transactional quota counting with per-builder concurrency locking. Unknown property-type enums and property field limits remain unspecified under Q03.

No schema migration was needed; the schema already supported the Step 9 request and pricing records, and the migration journal remains at fourteen entries through `0013_heavy_ares`. Step 9 DB tests use temporary schemas and cover concurrent quota, fail-closed missing allowance, original-versus-revision counts, owner access, private listing media, submission, approval, edit approval/rejection, deletion reason/prior-state restore, stale actions and slot release. No hosted database, storage, provider dashboard, deployment, commit or push was used.

Manual work now: none, per the user's request to defer manual checks until project end. Geoapify setup, local admin sign-in and review of `/sell`, `/profile`, `/edit-property/[id]` and `/admin/properties` remain in that final pass. `FREE_PROPERTY_LIMIT` remains unseeded as D45 requires; ordinary listing submissions fail closed until actual business values are configured during Step 12. Hosted upload/geocoder checks remain release gates. See `STEP_9_VERIFICATION.md`.

## Step 10 outcome

Public discovery now spans home, catalog, listing detail and builder directory/profile pages. The API uses strict shared contracts and public-field allowlists, searches only approved available listings, supports the D44 INR budget and price rules, optional coordinates/radius and paired paging, and returns explicit rate-unavailable results. The currency service uses audited open.er-api.com retrieval or configured overrides and adds no fallback constants. No testimonials or commercial plan values were fabricated.

The idempotent local demo seeder populated all 18 application tables in `luxora_estates_local`, and verified the fixtures twice. Its inactive plan/payment rows are explicit demo records; `FREE_PROPERTY_LIMIT` remains unset. No migration was needed. The workspace and local DB checks passed, and the webpack production build passed. The default Turbopack build still panics on its `globals.css` worker; visual/browser/provider checks remain deferred to the project-end manual pass. Full evidence and constraints are in `STEP_10_VERIFICATION.md`.

Manual work now: none, as requested. Step 11 browser share/print/WhatsApp checks are deferred to the project-end manual pass. No migration, hosted-service access, deployment, commit or push was performed for Step 11.

## Step 11 outcome

Authenticated favorites now use the existing unique database constraint and expose own-collection, idempotent save and absent-delete behavior. Favorites include safe cards for public listings and unavailable markers after a listing is hidden; the markers remain removable. Catalog/detail property cards have a shared optimistic save control with rollback and refetch, and visitors are sent to sign-in. `/profile` shows saved homes, loading/error/empty states and removable unavailable items. Detail actions use canonical URLs for native share or copy fallback, browser printing of existing listing information, and WhatsApp contact to a builder's public number when present. No `/favourites` page, chatbot workflow or schema migration was added. The shared property-card control is available for the Step 15 chat surface.

`pnpm check` passed workspace lint, typecheck, formatting, 12 API HTTP/auth tests and 13 shared/client tests, including optimistic rollback after a network failure. `pnpm test:db` passed all 15 local PostgreSQL/HTTP tests, including duplicate and cross-account favorite behavior, unavailable markers and removal. `pnpm --filter @luxora/web exec next build --webpack` passed; `git diff --check` passed. Real browser/device sharing, print and WhatsApp checks remain deferred to the final manual pass. See `STEP_11_VERIFICATION.md`.

Manual work now: none, per the user's request to defer manual checks until project end. No migration, hosted-service access, deployment or push was performed.

## Step 12 outcome

Stable-ID plan administration and the `FREE_PROPERTY_LIMIT` setting are implemented behind admin authorization. Plan validation enforces nonempty case-folded unique names, explicit supported currency, nonnegative price/allowance, positive whole-day duration and strict request fields. Public plan listing includes only configured active plans. The admin screen supports creating, editing, activating/deactivating and deleting plans. Missing FREE configuration fails closed for quota mutations and plan deletion. Deletion checks unresolved orders, retains the plan row and linked history, ends active entitlements, and moves effective access to the configured FREE allowance.

The profile includes an entitlement summary. Current allowance follows the plan's latest limit, while expiry follows the immutable purchased-duration snapshot. Existing over-limit listings remain and further submissions are blocked at the effective quota. Account and plan deletion treat captured-but-unapplied orders as unresolved. Subscription cards are informational; checkout and paid entitlement grants remain Step 13. No migration or business-value seed was added.

Manual work now: none, per the user's request to defer all manual actions until project end. Real FREE/paid values and currency must be supplied before configuring or selling plans; this does not block Step 13 implementation using fixtures/mocks. Browser review is deferred to the project-end manual pass. See `STEP_12_VERIFICATION.md`.

## Step 14 outcome

Enquiry, appointment, and newsletter routes now validate with shared contracts and persist to PostgreSQL. Public property availability is checked on requests; appointment dates are validated against the UTC calendar day while DATE/TIME remain literal preferences. Idempotency is scoped per endpoint and records payload hashes/response references so retries replay and changed payloads conflict. Newsletter duplicates receive a generic success without email sending. Home/footer newsletter inputs and the property-detail viewing dialog are connected; the appointment form is prepared for the chat integration in Step 15. Append-only migration 0015 was applied and verified only on local `luxora_estates_local`.

`pnpm check` passed. `pnpm --filter @luxora/api test:db` passed all 26 local PostgreSQL/HTTP tests. `pnpm --filter @luxora/api db:verify:local` verified nineteen tables, nineteen FKs, nineteen PKs, twelve unique constraints and sixteen journal entries. The webpack Next production build passed on the approved retry after a sandbox Windows `EPERM` on generated `.next` output. A local browser review confirmed the newsletter locations and viewing dialog render; request persistence is covered by HTTP/database tests. No provider, hosted environment, deployment, commit or push was used. See `STEP_14_VERIFICATION.md`.

Manual work now: none. The Q02 retention/anonymization policy and hosted form/runtime verification remain release gates and do not block Step 15. Continue with Step 15 only after this review/commit checkpoint.
