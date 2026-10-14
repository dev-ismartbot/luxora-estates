# Decision register

Status vocabulary: **CONFIRMED** = explicit visible user instruction; **RECOVERED_ACCEPTED** = accepted earlier choice recovered with limited transcript evidence; **WORKING_DESIGN** = proposed/selected implementation direction, not asserted blanket user approval; **OPEN** = conflict or missing fact. Source IDs are in SOURCE_REGISTER.md.

| ID | Decision | Status | Source / gate |
|---|---|---|---|
| D01 | Fresh clean rebuild; preserve functional scope and approved corrections; no new product workflows | CONFIRMED | S1/S3 |
| D02 | Next.js App Router + TypeScript; NestJS + TypeScript; PostgreSQL; Drizzle ORM + Drizzle Kit | CONFIRMED | S3 |
| D03 | One repository, apps/web, apps/api, packages/contracts; separate app deployments | WORKING_DESIGN | S6, selected roadmap |
| D04 | pnpm workspaces, shared Zod contracts, Tailwind, modular domain services | WORKING_DESIGN | S6; versions selected in Step 2 |
| D05 | Frontend Vercel; backend Render; database Supabase; isolated dev and prod | CONFIRMED | S3 explicit hosting request |
| D06 | develop/main; two Vercel projects, two Render services, two Supabase projects and isolated storage | WORKING_DESIGN | S6; implement in Step 3 |
| D07 | Hosted dev and prod both NODE_ENV=production; APP_ENV distinguishes environment | WORKING_DESIGN | S6 |
| D08 | Completely new graphite/amber cinematic design, no old-screen matching, restrained realistic 3D | CONFIRMED | S3 |
| D09 | R3F/Three/GSAP, Blender asset workflow, static fallback, home-only live scene, tokens in UI spec | WORKING_DESIGN | S5/S6; retain accessible flat data UI |
| D10 | LinkedIn sign-in, self-account deletion, direct admin update stay API-only | RECOVERED_ACCEPTED | S4 |
| D11 | Sale-only submission UI; persist supported submitted listing type; no new rental UI | RECOVERED_ACCEPTED | S4 |
| D12 | Hide deletion-pending originals from all public paths | RECOVERED_ACCEPTED | S4 |
| D13 | Derived count of undeleted originals including pending/rejected; exclude revisions; free slot only on deletion | RECOVERED_ACCEPTED | S4 |
| D14 | One configured FREE allowance; paid expiry and plan deletion use it; excess listings remain | RECOVERED_ACCEPTED | S4; numeric initial value open Q05 |
| D15 | Persist existing viewing, appointment and newsletter forms; no automatic assignment/calendar/email product | RECOVERED_ACCEPTED | S4 |
| D16 | Complete Share and Print Brief with existing property data | RECOVERED_ACCEPTED | S4 |
| D17 | Drop unused property_views; no view analytics; remove dead role-update call and /favourites middleware reference | RECOVERED_ACCEPTED / WORKING_DESIGN | property_views S4; dead-call cleanup S2/S6 |
| D18 | Reject public admin signup; backend builder guard; authenticated owned uploads; server-set payment amount and verified paid entitlement | WORKING_DESIGN security baseline | S1 defects, S2/S6 correction plan; never intentionally reintroduce vulnerabilities |
| D19 | Stable plan FK; real original-property FK; transactional allowance/moderation and payment application | WORKING_DESIGN | S2 + recovered C–D summary |
| D20 | Cookie session rotation/reuse revocation/CSRF and server logout | OPEN | C–D proposal conflicts with E–F; Q01 |
| D21 | Property media maximum 15 including image; profile photo <5 MB; unified <=30 MB new property files | Source + WORKING_DESIGN | 15/<5 and edit 30 from S1; creation 30 unification S2, Q06 |
| D22 | Reject deletion while edit pending; restore saved prior status; reject conflicting direct update | WORKING_DESIGN | E–F explicitly proposed conflict policy; Q07 |
| D23 | Retire /subscription/upgrade with 410; once-only payment application and server/provider verification | WORKING_DESIGN | S2/S6 payment repair |
| D24 | Replace different active plan immediately, no carryover/proration; current-plan repurchase disabled | WORKING_DESIGN | E–F edge policy; Q08 |
| D25 | Checkout honors price/duration snapshot but latest allowance; blocks plan/user deletion until reconciliation | WORKING_DESIGN | E–F; Q08 |
| D26 | On-demand reconciliation only; no new webhook/background worker | WORKING_DESIGN scope boundary | S2/S6; abandoned-payment limitation retained |
| D27 | /api/upload in Next as thin authenticated adapter; Nest owns validation/storage | WORKING_DESIGN | S6 later boundary clarification; Q09 |
| D28 | No Supabase Auth substitution; Nest owns existing auth and uses Supabase PostgreSQL/Storage | WORKING_DESIGN consistent architecture | S3/S6 |
| D29 | Restore bedroom URL filter and browser zoom; no theme toggle | WORKING_DESIGN approved-defect direction | S2/S5/S6 |
| D30 | No vector search, external model tools, human handoff, email campaigns, inbox, calendar engine or role editor | Scope exclusion | S1/S2 |
| D31 | Complete one numbered step and stop; report actual verification and manual tasks | CONFIRMED | S3: user requests next after each step |
| D32 | Store opaque refresh sessions as hashes in the database; access tokens are short-lived. Soft-delete accounts and listings; use restrictive FKs for referenced records. No permanent record/file cleanup before retention rules are defined. Auth transport, exact token lifetime and retention remain open. | CONFIRMED | Current user schema decision; Q01/Q02 partially resolved |
| D33 | Inspect available legacy source before selecting property enums, limits, formats or price/search rules. Do not invent missing values. Document currency semantics for any normalized numeric search price. | CONFIRMED | Current user schema decision; Q03/Q04 remain open where source is missing |
| D34 | Reference plans by stable IDs; store immutable purchase snapshots; verified provider events are payment authority; reject zero-price checkout. Do not seed or invent FREE allowance, paid terms or currency. | CONFIRMED | Current user schema decision; Q05/Q08 partially resolved |
| D35 | Track media ownership through existing `property_media.owner_id` and upload status through nullable text `upload_status`; do not add another owner/uploader reference or infer status values/transitions. Retain unreferenced files until a retention period is defined. Store edit/deletion requests separately with requester, target, prior state and request status. Concurrent transitions remain open where unspecified. | CONFIRMED | User clarification of approved media schema; Q02/Q06/Q07 partially resolved |
| D36 | Pending or failed replacement payment preserves current entitlement; process payment callbacks idempotently; reconcile uncertainty against verified provider records and never grant without verified success. | CONFIRMED | Current user schema decision; Q08 partially resolved |
| D37 | Normalize email and phone for saved public forms; store appointment date/time with explicit timezone; require an idempotency key against duplicate submissions. | CONFIRMED | Current user schema decision; Q11 partially resolved |
| D38 | Keep property type and moderation status as unconstrained text; retain only audit-required submission fields, integer bedroom/bathroom counts without new bounds, separate unnormalized address fields, and JSON string-array features without amenity search. Store nullable paired numeric(9,6) coordinates within geographic ranges. Store fixed, starting, range, or contact price in INR/USD/EUR/GBP/AED as unconstrained-precision numeric amounts where applicable: positive, at most two decimals, and ordered range bounds. Preserve legacy display-price text. Cross-currency INR budget matching and price sorting remain undecided. | CONFIRMED | Current user property-schema instruction; Q03/Q04 partially resolved |
| D39 | Give each persisted edit and deletion request its own UUID ID; deletion endpoints still identify the target property by property ID. Store a JSONB snapshot of the full properties row at request creation in `prior_state`, including moderation state but excluding related media/users. Keep separate edit proposals and deletion reasons; do not encode status allowlists/defaults, pending uniqueness, concurrency rules or automatic property transitions. | CONFIRMED | Current user moderation-schema instruction; Q07 partially resolved |
| D40 | Add subscription-plan foundations with stable IDs, name, price, property allowance, duration and active state, plus key/value system settings for `FREE_PROPERTY_LIMIT`. Store duration without choosing a unit. Do not seed FREE allowance or paid terms, choose plan currency, or add payment/entitlement behavior. | CONFIRMED | Current user plan-schema instruction; Q05 remains open |
| D41 | Configure each plan's currency explicitly and charge only in that currency without FX. Snapshot the full plan row and exact charged numeric amount/currency on each order, immutably. A replacement begins only on verified payment success, ends the prior entitlement then, and carries no unused time. Deduplicate callbacks by provider plus provider-event ID, retain provider-payment ID for correlation, reject zero-price checkout, and never grant without verified success. | CONFIRMED | Current user payment-schema instruction; Q05/Q08 partially resolved |
| D42 | Persist public-form emails trimmed/lowercased and phones without formatting separators, preserving country-code digits and any leading `+` without inferring a country code. Require unique idempotency keys. Store required appointment date as DATE and optional time as nullable TIME, without an IANA timezone or instant conversion. This supersedes D37's appointment-timezone clause; interpretation remains open. | CONFIRMED | Current user public-form schema instruction; Q11 partially resolved |
| D43 | Persist one chat context per server-generated UUID conversation ID and exactly one server-derived owner: restrictive authenticated user FK or visitor-cookie-derived session hash, never a raw cookie/token. A signed token binds the conversation to its owner for future server verification. Store the approved JSONB filters, messages, result-history turns, focus IDs and locality shapes; cap messages at 12, history at four turns/eight IDs each, and focus at two IDs. Separate 30-minute context expiry from paired nullable UUID turn-lock token/expiry; atomic acquisition and token-matched release belong in server code, with no guessed lease duration. | CONFIRMED | Current user chatbot schema contract; Q10 partially resolved |

## Approval boundary
“Use all recommendations” covers the earlier recovered recommendation list, not every later assistant-generated detail. Step 1 documentation does not grant blanket approval to payment edge policies, cookie topology or unrecovered retention DDL. Technical implementation choices can use engineering judgment within confirmed constraints, but changed user-visible policies must remain identifiable.

## Missing exact A–D deliverables
Do not label any table definition here “the approved D SQL.” Exact DDL, retention durations, complete FK actions, cookie attributes/endpoints and some supporting-library choices were not recovered verbatim. Step 4 must reconcile them; Step 6 must settle Q01. No recovered A–D SQL was executed.

The current user decisions D32–D37 supersede conflicting working proposals only for the matters they explicitly settle. They do not approve the remaining cookie transport, payment replacement/proration, retention duration, moderation concurrency or legacy constants. The initial four-table Drizzle migration was later applied only to local PostgreSQL; preserve it and use a new migration for future schema changes.

## Step 2 engineering selections (implemented, not product-scope additions)
- Node 24 / pnpm 11, native ESM API/shared package, dependency-ordered builds.
- TypeScript 5.9.3 for supported lint compatibility; ESLint 10 + TypeScript/React Hooks rules directly, no incompatible Next lint preset.
- Tailwind v4 PostCSS plugin; system font in temporary skeleton (final fonts Step 7).
- Shared exports resolve import/require for Node 24 consumers, with compiled declarations.
- No provider credentials required by the skeleton; hosted environment URL/build validation remains strict when APP_ENV dev/prod is selected.
- Liveness endpoint does not imply database/provider readiness. Native script allowBuilds and exact versions are in workspace manifests/lockfile.
