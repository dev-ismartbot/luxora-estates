# Step 11 — Favorites and actions

Status: implemented locally; review/commit checkpoint is open. No migration was needed because the favorites table and unique `(user_id,property_id)` constraint already exist.

## Changes

- Added authenticated `GET`, `POST`, and `DELETE /api/v1/favorites` endpoints. A save is scoped to the verified principal, only publicly available properties can be saved, duplicate saves return the existing record, and removing a missing favorite returns `FAVORITE_NOT_FOUND`.
- The collection returns safe property cards for available listings. Soft-deleted, moderated, or otherwise unavailable listings become `{property:null, unavailable:true}` markers that remain removable.
- Added a shared favorites provider and save control to property cards and property detail. The control redirects visitors to sign-in, updates optimistically, restores prior state on mutation failure, and reloads the collection after changes.
- Added the saved homes section to `/profile`, including empty/loading/error states and removable unavailable markers. No `/favourites` route was added.
- Added canonical property sharing through `navigator.share` with clipboard and legacy copy fallback, a browser print layout for existing listing details, and a WhatsApp deep link to the builder's public phone when available.
- The shared property-card control can also be used by chat cards when their route is implemented in Step 15; this step does not implement chatbot behavior.

## Verification

- `pnpm check` — passed: workspace lint, typecheck, formatting, 12 API HTTP/auth tests, and 13 shared/client tests. The client suite exercises optimistic rollback after a failed request and retains committed UI state if only the collection refresh fails.
- `pnpm test:db` — passed: 15 local PostgreSQL/HTTP tests, including favorites uniqueness/idempotency, account isolation, available listing serialization, unavailable markers, removal, and missing-delete errors.
- `pnpm --filter @luxora/web exec next build --webpack` — passed: production compilation, type validation, static generation, and route collection.
- `git diff --check` — passed.
- The isolated API test fixture now copies the pre-existing favorites table and its user/property foreign keys into its temporary schema. No local application data or migration journal was changed.

## Manual work and limits

Manual work now: none, per the user's request to do manual work at project end. Real-device/browser checks for native share, clipboard fallback, print rendering, and WhatsApp handoff remain in that final pass. These do not block local Step 12 implementation. No hosted service, provider dashboard, migration, deployment, commit, or push was used.
