# Step 10 verification — discovery

Updated: 2026-10-16. Step 10 is implemented locally. The changes remain uncommitted with the earlier Step 9 work for the current review/commit checkpoint. No migration, hosted service, provider dashboard, deployment, commit or push was used.

## Delivered

- Public discovery contracts and API routes cover available property cards/details, search filters, optional coordinate radius and paired page/limit paging, country/city choices, maximum INR budget, public statistics, builder listings, and exchange-rate status.
- Discovery serializers expose allowlisted public fields only. Search, direct detail, similar properties, and builder listing results exclude non-builder owners, deleted accounts/properties, pending listings, and deletion-pending listings.
- Search applies trimmed case-insensitive exact city/country/type matching, minimum bedrooms, and INR budget conversion using D44. Fixed/starting amounts and the lower bound of ranges are comparable; contact/legacy amounts do not match a numeric budget. No fallback rate is invented.
- The home page caches optional browser coordinates for seven days, tries a 250 km search, then city/country, then general results. Listings, builder cards, and statistics have independent loading, error, and empty states. Geoapify reverse lookup is optional.
- The catalog restores filters from the URL, applies country/city/type/INR budget/bedrooms, sorts by newest or converted price, validates budget input, and has loading, error, and no-match states. API paging is supported without a pagination control.
- Property details render facts, features, image/video gallery, builder information and same-type suggestions. Agency directory/profile pages use newest-first builders, local name filtering, and available listings.
- Currency preference remains persisted from Step 7. Frontend rates refresh hourly; the Nest service refreshes at startup and after its cache expires, uses configured INR overrides first, and reports missing currencies explicitly.
- `db:seed:demo:local` inserts deterministic, clearly labeled demo rows into all 18 application tables and verifies every fixture. It is idempotent and restricted to `APP_ENV=local`, `NODE_ENV=development`, local media, loopback PostgreSQL and the exact `luxora_estates_local` database. It creates no account passwords, does not set `FREE_PROPERTY_LIMIT`, and creates only an inactive demo plan and fake demo payment evidence. Demo media stays under ignored `apps/api/.local-media`.

## Verification

- `pnpm check` — passed lint, typecheck, formatting, API/workspace tests (23 tests total).
- `pnpm --filter @luxora/api test:db` — passed all 14 DB/HTTP integration tests, including visible-only discovery, filters, price conversion, coordinates, paging, detail, builder listings, statistics and configured rate overrides.
- `pnpm --filter @luxora/web exec next build --webpack` — passed compilation, TypeScript, prerendering and production route generation.
- `pnpm --filter @luxora/web build` — did not complete: Next.js 16.4 Turbopack panicked while processing `globals.css` because its CSS worker exited before connecting. The webpack build succeeded, so this failure is isolated to the configured Turbopack build path in this environment.
- `pnpm --filter @luxora/api db:seed:demo:local` — first run inserted fixtures and verified all 18 tables in the local database; second run inserted no rows and verified all 18 tables again. The command environment forced `MEDIA_STORAGE_DRIVER=local` for that process only after detecting the shell's configured storage driver was not local. No database URL or secret was printed.
- `git diff --check` — passed after the implementation and documentation updates.

The DB integration tests use configured exchange-rate overrides; no live rate-provider request is claimed. No browser visual/keyboard review, Geoapify credential check, hosted OAuth/cookie/storage/upload test, or production deployment was performed. The user asked to defer manual work until project end; these checks do not block Step 11 local implementation.

## Manual work

Manual work: none now. At the project-end manual-work pass, visually review `/`, `/just-for-you`, `/property/[id]`, `/agencies`, `/agencies/[id]` and the Step 9 seller/admin pages; verify Geoapify and live exchange-rate behavior; then complete the remaining OAuth, hosted-cookie, Supabase Storage, upload-transit and hosted-resource checks. Do not configure actual plan values until the Step 12 business inputs are supplied.

## Next

After the current review/commit checkpoint for Steps 9–10, proceed to Step 11 — Favorites and actions. Keep Steps 12–20 pending.
