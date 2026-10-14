# Implementation plan — sequential 20 steps

Current request: Step 1 only. Complete one step and report results before continuing. Prompts below are ready to paste into Codex with the project folder open.

## Common instruction (use once in a new Codex session)
```text
Read AGENTS.md and docs/PROJECT_STATE.md, then the source specification, decision register, open questions and relevant API/UI/workflow docs. Implement only the requested step. Preserve scope and accepted corrections; keep proposals/unknowns labeled. Inspect existing files and preserve user work. Finish independent authorized work before asking about a narrow blocker. Never expose secrets or claim unrun tests/deployments passed. Do not touch prod without release authorization. At completion report changed files, actual checks/results, manual actions and blockers; update project state and parity statuses; stop before the next step.
```

## Step 1 — Baseline documents

```text
Complete Step 1: Baseline documents.
Read the full product audit and available accepted decisions. Create AGENTS.md and the documentation set listed in README. Preserve source text, classify acceptance versus proposals, inventory pages/endpoints/states and map all source items to implementation and verification. Record missing A–D evidence and conflicts. Do not initialize applications or execute SQL.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** All source items traceable; documents cross-linked; honest project state; no implementation claimed.

**Manual work:** Supply missing exact A–D text or legacy constants when relevant; no credentials needed now.

## Step 2 — Monorepo initialization

```text
Complete Step 2: Monorepo initialization.
Initialize pnpm workspaces with apps/web (Next App Router/TypeScript/Tailwind), apps/api (Nest/TypeScript) and packages/contracts (Zod/types). Check current official docs and pin mutually compatible stable versions. Configure workspace imports, environment validation/examples, lint/format/type/build/dev scripts and lockfile. Add minimal UI and /api/v1/health. Verify contracts imports in production builds. Do not settle unresolved auth/schema policies prematurely.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Both apps run locally and production builds/typechecks pass; scripts and prerequisites documented.

**Manual work:** Install Node/Git/package manager on the user's computer if absent. No provider secrets required for a clearly labeled skeleton.

## Step 3 — Git and infrastructure inventory

```text
Complete Step 3: Git and infrastructure inventory.
Inspect before creating resources. Prepare one repository on main and inventory one Vercel frontend project, one Render NestJS service and one Supabase project in ENVIRONMENTS. Record actual IDs/URLs only when created. Configure secrets ownership and preview isolation without committing credentials. Keep automatic deployment disabled. Defer a second hosted environment until after project completion; do not provision or deploy in this preparation step.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Repository/resource inventory with actual or explicitly pending configuration; environment ownership clear.

**Manual work:** Account sign-in, provider/Git permissions, region/plan/billing decisions and secure credential entry.

## Step 4 — Drizzle schema and migrations

```text
Complete Step 4: Drizzle schema and migrations.
Resolve Q02/Q03/Q05 and session-schema consequences of Q01. Implement Drizzle tables/constraints/indexes for users, identities/sessions if selected, plans/settings, original properties/revisions/requests, media, favorites, orders/payments/applications, chat state, enquiries/appointments/newsletter. Drop dead property_views per decision D17. Define decimal/minor-unit/date-only rules, FK actions/retention and derived usage. Generate reviewed migrations and safe dev seed. Apply only to verified local/dev database and test clean creation.
Apply confirmed D32–D37: hashed opaque refresh sessions, soft-deleted accounts/listings, restrictive referenced FKs, stable plan IDs, immutable purchase snapshots, media ownership/upload status, separate edit/deletion requests, and normalized/idempotent public forms with explicit appointment timezone. Preserve the locally applied initial migration and add only reviewed follow-on migrations. Inspect available legacy source before exact property/search rules; this repository currently contains the audit, not a legacy source tree. Keep missing enums/limits, normalized-price currency semantics, FREE/paid values, retention durations and moderation concurrency open. Do not seed unknown plan values or delete records/files before retention is defined.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Reviewed schema, migrations and dev fixtures reproduce a clean database; retention and uniqueness explicit.

**Manual work:** Dev DB connection; unresolved business/schema values. Never production access by default.

**Current boundary:** The four-table initial migration is applied only to local PostgreSQL. D32–D37 are documentation decisions, not implemented schema or provider verification.

## Step 5 — Backend foundations

```text
Complete Step 5: Backend foundations.
Implement modular config/Drizzle access, shared validation, response allowlists/envelopes, safe request-ID logging, exceptions, auth/role/owner guard infrastructure, exact-origin CORS, request limits and configurable rate limits. Use transactions for critical invariants. Keep health/readiness nonsecret. Test validation, error serialization, unauthorized boundaries and absence of secret fields.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Reusable backend infrastructure with meaningful integration checks.

**Manual work:** Resolve unknown numeric settings at affected feature gate.

## Step 6 — Authentication

```text
Complete Step 6: Authentication.
Use hashed opaque refresh-session persistence and short-lived access tokens (D32). Resolve the remaining Q01 transport, rotation, lifetime, logout, CSRF and OAuth details before implementation.
Resolve Q01 first, then implement role choice, registration/login/refresh/logout, Google and API-only LinkedIn callbacks using one documented transport. Preserve name/email/password validation and duplicates; reject admin signup. Add coordinated single refresh/retry, role redirects, authoritative backend guards, secure OAuth state and existing-role preservation. Build accessible forms/callback/error/loading. Test expiry, refresh failure/reuse if selected, CSRF if cookies, ownership, role escalation and callback errors.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Real local/dev auth flows pass; provider verification distinguished from mock-only tests.

**Manual work:** Provider app credentials/callbacks; exact session topology decision if still unresolved.

## Step 7 — Design system

```text
Complete Step 7: Design system.
Implement UI_UX_SPEC tokens/fonts, reusable accessible controls/cards/tables/dialogs/drawers/toasts/skeletons/empty/errors; public/mobile navigation/footer, account/admin shells, currency/price formatting. Use static hero initially. Add internal component preview for QA, not a new public product feature. Check keyboard/focus/modal return, responsive layouts and reduced motion.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Consistent reusable components and layout foundations with visual/interaction QA.

**Manual work:** User visual review; licensed font/asset access if needed.

## Step 8 — Profile and media

```text
Complete Step 8: Profile and media.
Track media ownership and upload status. Retain unreferenced files until a retention policy is approved (D35); resolve remaining Q06/Q09 transport and format details.
Resolve Q06/Q09 and applicable Q02. Build profile read/edit, builder fields, explicit public/admin serializers and API-only self-delete via shared deletion service. Implement /api/upload thin authenticated adapter and Nest-owned content/size/ownership/path/storage logic. Respect <5MB photos, <=15 listing media and proposed unified <=30MB rule once settled. Keep storage isolated and secrets server-only; safe unreferenced cleanup. Test unauthorized/invalid/oversize/foreign media and partial failure.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Profiles and real upload integration verified; retention/payment guards cannot silently be bypassed.

**Manual work:** Supabase buckets/storage credentials and actual hosting upload-transport resolution.

## Step 9 — Listings and moderation

```text
Complete Step 9: Listings and moderation.
Use separate edit/deletion request records with requester, target, prior state and request status (D35). Resolve Q03/Q07 before encoding exact property limits or concurrent transitions.
Resolve Q03/Q07. Build sale-only authoring, structured prices/lakh-crore, geocoding, uploads/progress and atomic effective allowance check. Create pending originals; own profile statuses. Implement linked edit proposals, saved delete reasons/prior state, duplicate/conflict rules, and full admin review actions. Keep direct-update API-only. Enforce hidden deletion-pending listings and media reference safety. Test concurrent quota, stale admin actions, owner access, revision exclusion and deletion slot release.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Submit->review->publish/edit/delete works with valid state transitions.

**Manual work:** Geocoder credentials, admin bootstrap, exact property rules.

## Step 10 — Discovery

```text
Complete Step 10: Discovery.
Resolve Q04/Q15. Implement home seven-day geolocation cache/250km/city/general fallback and independent sections. Catalog country/city/type/budget/bedrooms/sort/currency/URL restoration, skeleton/no-match/error. API coordinates and optional both-page-and-limit paging, no pagination UI. Details gallery/video/facts/amenities/builder/same-type similar. Agencies newest-first/local name filter/profile. Persist currency; hourly rate refresh/fallback. Check visibility everywhere.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Real approved inventory is searchable and rendered accurately; hidden originals cannot leak.

**Manual work:** Integration keys and legacy price/filter fixtures.

## Step 11 — Favorites and actions

```text
Complete Step 11: Favorites and actions.
Implement favorites in catalog/detail/profile/shared chat cards: unique add, remove errors, optimistic update/rollback/refetch, visitor prompt and hidden-item removable markers. Complete canonical native share/copy fallback, Print Brief and WhatsApp. Do not create /favourites. Test failed network operations, unavailable listings, share fallback and print layout.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Save/remove/share/print/contact behavior verified.

**Manual work:** Real-device/browser sharing, print and WhatsApp handoff check.

## Step 12 — Plans and entitlements

```text
Complete Step 12: Plans and entitlements.
Reference plans by stable IDs and leave actual FREE and paid values/currency unseeded until supplied (D34/Q05).
Resolve Q05 and relevant Q08. Build active plans/admin plan settings with stable IDs, validation, one FREE limit and effective expiry. Apply name/allowance edits, preserve purchased price/duration, deactivate new checkout and handle deletion fallback/pending-order guards. Retain excess listings and block additional submission. Fallback cards informational only. No paid entitlement without verified payment.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Plan management and quota/expiry integration pass without payment bypass.

**Manual work:** Real plan values and free allowance; approve unresolved user-visible policies before coding.

## Step 13 — Payments

```text
Complete Step 13: Payments.
Store immutable purchase snapshots, reject zero-price checkout, use verified provider authority and idempotent callbacks, and preserve current entitlement through pending/failed replacement (D34/D36). Reconcile uncertain outcomes against provider records; resolve remaining Q08 edges before implementing them.
Resolve full Q08 including unknown provider-create outcomes and owned-order discovery after browser loss. Implement create-order idempotency, server snapshots/amounts, stored-order signature check plus provider captured status/amount/currency/association, once-only transaction/application. Retire direct upgrade 410. Build checkout/pending/error/recovery and preserve role after purchase. Test retries, duplicate capture callbacks, mismatches, foreign order, DB failure, plan changes and unsettled deletion. No unapproved worker/webhook.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Test-mode purchase and interrupted recovery activate exactly once; limitations documented.

**Manual work:** Razorpay test credentials/test interaction; later live KYC/activation.

## Step 14 — Public form persistence

```text
Complete Step 14: Public form persistence.
Normalize email/phone, store appointment date/time with explicit timezone, and require idempotency keys (D37). Resolve remaining Q11 normalization, date/time and rate-limit details.
Resolve Q11. Implement existing enquiry/appointment/newsletter forms against approved new persistence routes with validation, property availability, idempotency and public write rate limits. Preserve date-only/local requested time; reject past appointments; normalize email and duplicate-safe success. Retain input on retry. Success means request received; no email/confirmed-slot promise, inbox or agent assignment.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Forms save real requests/subscribers and handle errors/duplicates.

**Manual work:** No email service required; decide missing date/phone/timezone/limits.

## Step 15 — Chat backend

```text
Complete Step 15: Chat backend.
Resolve Q10 via fixtures. Implement owner-bound visitor/login sessions, signed token/context expiry, rule responses/reset/attack handling, structured filter merge/location checks/clarification, SQL retrieval/amenity checks/rerank/references and visibility recheck. Preserve 500 chars, 90s deadline,24h token,30m context,12 messages,4 history turns,8 IDs,2 focus,8 results,cleanup every50 turns. Stream cards then grounded text/suggestions. Add Groq/Ollama, limits/locks/cancel/readiness. No vector/external tools/automatic leads. Use deterministic mocked tests plus bounded real-provider check.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Documented conversation fixtures, ownership and streaming behavior pass; exact unknowns not claimed complete.

**Manual work:** Provider access and exact legacy literals/defaults/algorithms.

## Step 16 — Chat UI

```text
Complete Step 16: Chat UI.
Build full-page/floating chat with no duplicate on /chat, owner sessionStorage, welcome/quick prompts, safe SSE rendering, status/partial response/cards/suggestions/retry/error, 100s client timeout and 500-char text-only composer. Integrate favorites/detail/WhatsApp/appointment form. Handle auth owner change, expired context, throttle/disconnect/hidden listings. Check mobile keyboard, focus and sensible screen-reader chunks.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Both advisor surfaces operate against real backend with honest failure states.

**Manual work:** Review conversation quality and representative real-provider scenarios.

## Step 17 — Remaining admin/content/parity

```text
Complete Step 17: Remaining admin/content/parity.
Complete admin metrics/fixed-price value/six new users, user name/email search/detail/confirmed deletion, shared retention/pending-payment checks. Remove dead role call. Complete legal alias/footer/newsletter placements/notfound/metadata; restore zoom. Audit every parity row for controls, states, dummy data and API-only boundaries; resolve gaps without inventing product features.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Functional inventory complete or exact blockers enumerated; no misleading full-completion claim.

**Manual work:** Production legal/contact content and missing source facts.

## Step 18 — 3D and visual finish

```text
Complete Step 18: 3D and visual finish.
Implement the home pavilion asset/render boundary with R3F/Three/GSAP per UI spec. Use licensed/provenance-recorded assets, Draco/KTX2 where suitable, poster-first lazy loading, reserved dimensions, on-demand/offscreen suspension, bounded camera/tilt and exact easing. Provide mobile/reduced-motion/WebGL/performance fallback. If model tools insufficient, document asset handoff rather than claiming a toy placeholder complete. Measure performance and finish responsive/accessibility QA.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Cinematic hero and full UI finish meet measured budgets or documented remaining fixes.

**Manual work:** Final visual review and potentially production model/3D artist handoff.

## Step 19 — Release readiness and acceptance

```text
Complete Step 19: Release readiness and acceptance.
Prepare the main-branch release for one Vercel frontend project, one Render NestJS service and one Supabase project. Add CI for lint/types/builds and critical integration/browser flows. Test auth, max uploads, listing lifecycle, test payments/recovery, chat stream/deadline and mobile using local or approved nonproduction fixtures. Review secure origins/callbacks/env/storage, controlled migration, provider hosting limits and rollout order. Record check evidence and unresolved live-provider gates. Do not provision or deploy the hosted release in this step.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Release readiness checks pass or blockers are explicit; mock/provider/deployment-not-run boundaries are recorded.

**Manual work:** Provider authorization, secrets, hosting plan choices, callback updates and user acceptance.

## Step 20 — Production release and operations

```text
Complete Step 20: Production release and operations.
Run release/parity checks and report blockers. Review the main commit, backward-compatible migrations, coordinated backend/frontend rollout, backup/recovery/rollback and ops runbook. Validate release data/storage/secrets, plans/content/OAuth/live-payment readiness. After explicit release authorization, provision the single Vercel/Render/Supabase set, configure APP_ENV=prod and NODE_ENV=production, perform one controlled migration, deploy and smoke-test. Keep automatic deployment disabled until this step authorizes its configuration. Obtain separate approval for real-money testing. Document on-demand payment recovery and operator ownership. Defer a second hosted environment until after project completion.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Authorized production release verified with operational handoff and known limitations.

**Manual work:** Release approval, live-provider activation/billing, optional domain DNS, real-money test authorization.

## Completion semantics
A step may be documentation-complete while downstream gates remain open. Feature-complete requires implemented behavior and meaningful checks. Provider mocks are not live integration evidence. A prepared deployment is not a deployed service. A successful build is not full parity. Carry remaining limitations forward instead of erasing them.
