# Implementation plan — sequential 20 steps

Explicit user override, 20 October 2026: autonomous implementation of the audit/enterprise proposal is now authorized without numbered-step/chunk checkpoints. The historical 20-step baseline remains below for traceability; current work and acceptance evidence are tracked in ENTERPRISE_IMPLEMENTATION_STATUS.md. This does not authorize hosted data mutation or deployment.

Baseline locked 2026-10-15. Complete one numbered step at a time and report results before continuing. Steps 3–4 have sufficient local preparation for the later backend steps, with their remaining hosted and domain checks assigned to the relevant later gates. Current completion and next-step status are in PROJECT_STATE.md. Prompts below define scope and acceptance, not permission to start a later step.

## Plan change control

The 20-step sequence, product scope and architecture are the project baseline. Do not add a new phase, move unfinished work to an ever-growing prerequisite, or rewrite completed-step history to make a later step appear blocked. At each review/commit checkpoint, record actual evidence and carry a specific remaining check to its existing feature or release gate.

Change this plan only when the user explicitly changes scope, or when implementation evidence shows a concrete security, correctness or provider constraint that the current step cannot safely handle. In the latter case, document the evidence and smallest proposed adjustment, then obtain the user's decision before changing the numbered scope or sequence. Routine implementation choices delegated by the user belong in the relevant step and decision record; they do not create new phases. Documentation status updates and corrections of stale facts may continue without changing the baseline.

The user reports deployed Vercel and Render services and a created Supabase project. Treat that as user-reported, not independently verified. Later hosted checks should inspect existing resources when authorized; do not create duplicates. Do not deploy, connect to hosted services or mutate production data without the applicable authorization.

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
Inspect before creating resources. Prepare one repository on main and inventory one Vercel frontend project, one Render NestJS service and one Supabase project in ENVIRONMENTS. Record actual IDs/URLs only when verified. Configure secrets ownership and preview isolation without committing credentials. Document actual Git deployment behavior rather than assuming it from repository configuration. Defer a second hosted environment until after project completion; do not provision or deploy in this preparation step.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Repository/resource inventory with actual or explicitly pending configuration; environment ownership clear.

**Manual work:** Account sign-in, provider/Git permissions, region/plan/billing decisions and secure credential entry.

## Step 4 — Drizzle schema and migrations

```text
Complete Step 4: Drizzle schema and migrations.
Implement reviewed Drizzle tables/constraints/indexes for the documented domains; drop dead property_views per D17. Preserve all applied migrations and use only guarded local migration runs. D32–D43 now cover hashed refresh sessions, soft deletion/restrictive FKs, structured prices, plan/payment evidence, moderation/media, public forms with required DATE/optional TIME, and chat context. D44–D52 are documentation-only Phase 1 implementation defaults; do not encode them by rewriting migrations. The repository contains the audit, not a legacy source tree. Keep missing legacy constants and actual FREE/paid values unseeded; do not permanently delete records/files before retention is supplied.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Reviewed schema, migrations and dev fixtures reproduce a clean database; retention and uniqueness explicit.

**Manual work:** Dev DB connection; unresolved business/schema values. Never production access by default.

**Current boundary:** Ten append-only migrations and sixteen partial-domain tables were applied only to local PostgreSQL. D32–D43 have schema coverage; D44–D52 select later application behavior, not implemented provider verification.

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
Apply D32/D50: hashed opaque refresh, in-memory short-lived bearer access, protected refresh cookie, rotation/reuse revocation, server logout and one-use OAuth exchange. Implement role choice, registration/login/refresh/logout, Google and API-only LinkedIn callbacks. Preserve name/email/password validation and duplicates; reject admin signup. Add coordinated single refresh/retry, role redirects, authoritative backend guards, secure OAuth state and existing-role preservation. Build accessible forms/callback/error/loading. Test expiry, refresh failure/reuse, CSRF/Origin, ownership, role escalation and callback errors; verify hosted cookie topology before release.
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
Apply D35/D48/D52: track media owner/status and retain unreferenced files until retention is approved. Build profile read/edit, builder fields, explicit public/admin serializers and API-only soft deletion via shared service. Implement /api/upload thin authenticated adapter and Nest-owned signature/size/ownership/path/storage logic. Respect <5MB photos, <=15 listing media with an image, and selected <=30MB new property files; verify Q09 hosting transport and actual supported MIME list before enabling each format. Keep storage isolated and secrets server-only; do not perform unreferenced cleanup. Test unauthorized/invalid/oversize/foreign media and partial failure.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Profiles and real upload integration verified; retention/payment guards cannot silently be bypassed.

**Manual work:** Review `/profile` locally after restarting `pnpm dev`. Before hosted uploads, configure a private Supabase bucket and backend-only service key, then verify the actual Vercel/Render 30 MiB transport. Hosted checks do not block local Step 9 work.

## Step 9 — Listings and moderation

```text
Complete Step 9: Listings and moderation.
Apply D35/D38/D39/D47 without inventing unrecovered property enums or limits. Build sale-only authoring, structured prices/lakh-crore, geocoding, uploads/progress and atomic effective allowance check. Create pending originals; own profile statuses. Implement linked edit proposals, saved delete reasons/prior state, one-at-a-time conflict rules and full admin review actions. Keep direct-update API-only. Enforce hidden deletion-pending listings and media reference safety. Test concurrent quota, stale admin actions, owner access, revision exclusion and deletion slot release.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Submit->review->publish/edit/delete works with valid state transitions.

**Manual work:** Geocoder credentials, admin bootstrap, exact property rules.

## Step 10 — Discovery

```text
Complete Step 10: Discovery.
Apply D44 and reconcile Q15 response fields against fixtures. Implement home seven-day geolocation cache/250km/city/general fallback and independent sections. Catalog country/city/type/INR-budget/bedrooms/sort/currency/URL restoration, skeleton/no-match/error. API coordinates and optional both-page-and-limit paging, no pagination UI. Details gallery/video/facts/amenities/builder/same-type similar. Agencies newest-first/local name filter/profile. Persist currency; hourly rate refresh from the audited source or configured override, with explicit rate-unavailable behavior instead of invented fallback constants. Check visibility everywhere.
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
Reference plans by stable IDs and leave actual FREE and paid values/currency unseeded until supplied (D34/D45/Q05).
Apply D45 and the relevant payment safeguards. Build active plans/admin settings with stable IDs, validation, one configured FREE limit and effective expiry. Apply name/allowance edits, preserve purchased price/duration, deactivate new checkout and handle FREE fallback/pending-order guards while retaining referenced history. Retain excess listings and block additional submission. Missing business configuration fails closed for quota/payment mutations; fallback cards are informational only. No paid entitlement without verified payment.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Plan management and quota/expiry integration pass without payment bypass.

**Manual work:** Provide real plan values and FREE allowance before configuring or selling plans; implementation may proceed without seeded values.

## Step 13 — Payments

```text
Complete Step 13: Payments.
Apply D34/D36/D41/D46. Store immutable snapshots, reject zero-price checkout, verify Razorpay captured state and order/amount/currency association server-side, and apply entitlement once in a transaction. Pending/failed replacement preserves current entitlement. Reconcile unknown outcomes before another charge; expose only caller-owned unresolved order recovery and require operator reconciliation when provider state stays unknowable. Retire direct upgrade 410. Test retries, duplicate callbacks, mismatches, foreign orders, DB failures, plan changes and unsettled deletion. No worker/webhook or live payment without authorization.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Test-mode purchase and interrupted recovery activate exactly once; limitations documented.

**Manual work:** Razorpay test credentials/test interaction; later live KYC/activation.

## Step 14 — Public form persistence

```text
Complete Step 14: Public form persistence.
Apply D42/D49: normalize email/phone, keep required appointment DATE and optional TIME literal without timezone conversion, and require idempotency keys.
Implement existing enquiry/appointment/newsletter forms against approved persistence routes with validation, property availability, same-payload replay/conflict handling and configurable public write rate limits. Reject past appointment dates using the documented UTC-date default; normalize email and return duplicate-safe newsletter success. Retain input on retry. Success means request received, not a confirmed slot, email, inbox or agent assignment.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Forms save real requests/subscribers and handle errors/duplicates.

**Manual work:** No email service or timezone decision is needed for literal preferences. Retention policy is required before irreversible cleanup or production-data release.

## Step 15 — Chat backend

```text
Complete Step 15: Chat backend.
Apply D43/D51 and test against available fixtures. Implement owner-bound visitor/login sessions, signed token/sliding context expiry, rule responses/reset/attack handling, structured filter merge/location checks/clarification, SQL retrieval/amenity checks/rerank/references and visibility recheck. Preserve 500 chars, 90s server deadline, 24h token, 30m context, 12 messages, four history turns, eight IDs/turn, two focus IDs and eight results. Use a token-matched recoverable 100s turn lock; do not purge expired rows until retention is approved, despite the audited every-50-turn cleanup. Stream cards then grounded text/suggestions. Add Groq/Ollama, configurable limits/cancel/readiness. No vector/external tools/automatic leads. Use deterministic mocked tests plus bounded real-provider check; unknown exact legacy literals/numbers are not parity-verified.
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
Prepare the main-branch release for the existing user-reported Vercel frontend project, Render NestJS service and Supabase project after their identities are verified. Add CI for lint/types/builds and critical integration/browser flows. Test auth, max uploads, listing lifecycle, test payments/recovery, chat stream/deadline and mobile using local or approved nonproduction fixtures. Review secure origins/callbacks/env/storage, controlled migration, provider hosting limits and rollout order. Record check evidence and unresolved live-provider gates. Do not provision or deploy the hosted release in this step.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Release readiness checks pass or blockers are explicit; mock/provider/deployment-not-run boundaries are recorded.

**Manual work:** Provider authorization, secrets, hosting plan choices, callback updates and user acceptance.

## Step 20 — Production release and operations

```text
Complete Step 20: Production release and operations.
Run release/parity checks and report blockers. Review the main commit, backward-compatible migrations, coordinated backend/frontend rollout, backup/recovery/rollback and ops runbook. Validate release data/storage/secrets, plans/content/OAuth/live-payment readiness. After explicit release authorization, verify and use the existing user-reported Vercel/Render/Supabase resources, configure APP_ENV=prod and NODE_ENV=production as needed, perform one controlled migration, deploy and smoke-test. Review and control actual automatic-deployment behavior before release. Obtain separate approval for real-money testing. Document on-demand payment recovery and operator ownership. Defer a second hosted environment until after project completion.
Follow the common instruction and record actual verification evidence. Stop at this step.
```

**Acceptance:** Authorized production release verified with operational handoff and known limitations.

**Manual work:** Release approval, live-provider activation/billing, optional domain DNS, real-money test authorization.

## Completion semantics
A step may be documentation-complete while downstream gates remain open. Feature-complete requires implemented behavior and meaningful checks. Provider mocks are not live integration evidence. A prepared deployment is not a deployed service. A successful build is not full parity. Carry remaining limitations forward instead of erasing them.
