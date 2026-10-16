# Step 9 — Listings and moderation verification

Updated: 2026-10-16. Scope is local sale listing authoring, owned listing requests, moderation, and listing-media visibility. No hosted service was contacted or changed.

## Implemented

- Shared Zod listing/price contracts use the documented required listing fields, sale-only authoring, the five supported currencies, structured fixed/starting/range/contact pricing, and INR rupee/lakh/crore input. They do not invent property-type enums or bedroom/bathroom limits.
- Nest listing endpoints require the builder role for create/edit/delete requests; private listing reads verify ownership. New originals are pending, and strict DTO allowlists reject caller-supplied owner, moderation, and revision fields.
- Builder `/sell` first displays the read-only effective allowance (`used`, `limit`, `remaining`) and blocks upload/submission when the allowance is unavailable or exhausted. `GET /properties/my-allowance` reports an active plan interval or configured `FREE_PROPERTY_LIMIT`; missing or invalid configuration returns 503.
- Create still uses a per-builder transaction advisory lock, rechecks the effective allowance, counts undeleted original properties (including pending/deletion-pending), validates owner-controlled uploaded media and an image, and attaches media atomically. No allowance or plan values are seeded.
- `/profile` shows owned listing statuses and request reasons. `/edit-property/[id]` submits proposals without mutating the original. `/sell` uploads in sequence with progress, geocodes the complete address through the optional public Geoapify key, and submits only after successful geocoding.
- Admin review tabs cover active listings, pending originals, proposed edits, and deletion requests. Admin actions recheck locked state, reject stale actions with 409, preserve the original moderation status on edit approval, and restore the full captured row on deletion rejection. Direct update remains API-only. Admin direct removal is a soft delete.
- Listing media is readable publicly only for available, undeleted listings. Owners and admins can preview private moderation media. No media files are deleted.
- No schema migration was needed: the existing schema already contains structured property columns, media references, and edit/deletion request snapshots. Drizzle journal remains append-only through `0013_heavy_ares` (14 journal entries); no migration ran during Step 9.

## Verification

- `pnpm check`: passed lint, typecheck, Prettier and all workspace unit/HTTP tests (26 tests).
- `pnpm --filter @luxora/api test:db`: passed all 13 database tests. Step 9 cases cover concurrent allowance use, allowance preflight/configuration failure, original/revision accounting, foreign-owner access, pending-media privacy, submit/approve/edit/reject/delete/restore transitions, reason persistence, exact prior-state restoration, stale action conflicts, and deletion slot release.
- `pnpm --filter @luxora/web build`: failed in the existing Next.js 16.4 Turbopack CSS worker while processing `globals.css`; the worker exited before connecting. This is the same known production-build failure recorded after Step 8. Web lint and TypeScript checks pass, but production build and browser rendering are not verified.
- `git diff --check`: passed after final edits.
- Tests run only against temporary isolated schemas on localhost; no hosted database was used. Existing OAuth provider tests remain mock-only.
- Browser visual QA and live Geoapify behavior were not run. A boolean-only environment check found no local `NEXT_PUBLIC_GEOAPIFY_API_KEY`; no environment values were printed.

## Deferred manual work and gates

- At the project-end manual pass, set the public `NEXT_PUBLIC_GEOAPIFY_API_KEY` value in `apps/web/.env.local` and restart the web app to exercise `/sell`. This key is intended for browser use and must be restricted in Geoapify by allowed origins/usage. Without it, address lookup fails with an actionable message.
- `FREE_PROPERTY_LIMIT` intentionally remains unseeded under D45. Step 12 must configure the actual value before an ordinary user can create a listing; until then the API fails closed. No commercial value was inferred.
- The user previously completed local admin promotion. Admin availability was exercised through a promoted test user; the user's own local admin sign-in and browser review are deferred to the project-end manual pass.
- Legacy property-type options and unrecovered optional-field/size limits remain an evidence gap under Q03; no invented enum or limit is claimed.
- Hosted Geoapify, Supabase storage, Vercel/Render upload transit, production data, deployment, commit, and push were not used.
