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

## Approval boundary
“Use all recommendations” covers the earlier recovered recommendation list, not every later assistant-generated detail. Step 1 documentation does not grant blanket approval to payment edge policies, cookie topology or unrecovered retention DDL. Technical implementation choices can use engineering judgment within confirmed constraints, but changed user-visible policies must remain identifiable.

## Missing exact A–D deliverables
Do not label any table definition here “the approved D SQL.” Exact DDL, retention durations, complete FK actions, cookie attributes/endpoints and some supporting-library choices were not recovered verbatim. Step 4 must reconcile them; Step 6 must settle Q01. No SQL has been executed.

## Step 2 engineering selections (implemented, not product-scope additions)
- Node 24 / pnpm 11, native ESM API/shared package, dependency-ordered builds.
- TypeScript 5.9.3 for supported lint compatibility; ESLint 10 + TypeScript/React Hooks rules directly, no incompatible Next lint preset.
- Tailwind v4 PostCSS plugin; system font in temporary skeleton (final fonts Step 7).
- Shared exports resolve import/require for Node 24 consumers, with compiled declarations.
- No provider credentials required by the skeleton; hosted environment URL/build validation remains strict when APP_ENV dev/prod is selected.
- Liveness endpoint does not imply database/provider readiness. Native script allowBuilds and exact versions are in workspace manifests/lockfile.
