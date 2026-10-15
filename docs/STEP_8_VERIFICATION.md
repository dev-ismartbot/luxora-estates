# Step 8 — Profile and media

Status: **implementation complete locally; runtime verification partial.** The production web build is blocked by a Turbopack CSS worker failure. Hosted storage and large-upload transit remain unverified. User review/commit checkpoint is open. No later numbered step was started.

## Implemented behavior

- `GET/PATCH /api/v1/users/profile` reads and edits the caller's own name, phone, bio and profile photo; builders can also update company and specializations. Strict shared Zod inputs reject unknown fields, empty patches, profile-photo IDs belonging to another user, non-image/unuploaded media, duplicate names and non-builder company fields. Bio is capped at the documented 500 characters.
- `GET /api/v1/users/builders` and `/builders/:id` return explicit public allowlists. Public data omits email, role, password/session data and media that is not owned and linked by the builder. `GET /users/:id` is admin-only and uses a separate safe serializer.
- `DELETE /users/profile` and admin-only `DELETE /users/:id` share one transactionally guarded soft-delete service. It blocks unresolved or unknown payment-order states, sets `deleted_at`, revokes active refresh sessions and relies on authentication/public serializers to stop account access. There is no delete-account UI. Retained media is never removed.
- Browser uploads go to the thin Next.js `POST /api/upload` adapter, which forwards the bearer token, multipart content type and request stream to Nest `POST /api/v1/media/upload`. Nest authenticates before reading multipart data, accepts one file plus one purpose field, identifies media from bytes rather than the submitted filename/MIME, derives an opaque path from server-generated UUIDs, writes the object and then inserts `property_media` with its owner and `uploaded` status.
- Selected signature/MIME allowlist: JPEG, PNG and WebP images; MP4 and WebM video. Profile photos must be images **strictly below 5 MiB**. Property media is limited to 30 MiB per file. The 15-item/one-image listing cap is an attachment-time rule for Step 9; no listing authoring or media cleanup was added here.
- Local storage is filesystem-backed under ignored `apps/api/.local-media`. Hosted configuration rejects the local storage driver and requires `MEDIA_STORAGE_DRIVER=supabase`, `SUPABASE_URL`, `SUPABASE_MEDIA_BUCKET` and server-only `SUPABASE_SERVICE_ROLE_KEY`. The storage adapter uses the private bucket API; profile media is served through a Nest route that confirms an active account still references an owned, uploaded image.
- Migration `0011_known_mockingbird.sql` adds nullable `users.photo_media_id` and non-null JSONB `users.specializations` with an empty-array default. It is append-only; migrations `0000`–`0010` remain unchanged. No data cleanup or plan seeding occurred.

## Files

- API: `apps/api/src/users/` account deletion, profile/admin serializers and endpoints; `apps/api/src/media/` bounded multipart parsing, signature detection, storage and endpoints; `apps/api/src/app.module.ts`, `apps/api/src/config/`, `apps/api/src/db/schema.ts`, `apps/api/src/http/request.ts`.
- Web/contracts: `apps/web/src/app/profile/page.tsx`, `apps/web/src/app/api/upload/route.ts`, account navigation and upload-size configuration; `packages/contracts/src/profile.ts`, `packages/contracts/src/environment.ts`.
- Database/config/tests: `apps/api/drizzle/0011_known_mockingbird.sql` and snapshot/journal; guarded local schema verifier; isolated PostgreSQL/HTTP tests in `apps/api/test/media.test.mjs`; package/lockfile and secret-free `.env.example` updates.

## Checks and evidence

- Generated migration 0011 and applied it only through the guarded local migration runner to `localhost/luxora_estates_local`.
- `pnpm --filter @luxora/api db:verify:local` passed: 18 tables, 19 foreign keys, 18 primary keys, 12 unique constraints, 143 check constraints and 12 Drizzle journal entries. It verified both new user columns.
- `pnpm --filter @luxora/api test:db` passed all eight tests on the recorded final run. Coverage includes auth/authorization, invalid signatures, unauthenticated upload rejection, photo oversize, foreign media attachment, response allowlists, public-builder fields, admin serializer, empty profile patch, builder-specific updates, unresolved payment deletion guard, session revocation and retention of a stored file after a simulated database insert failure.
- `pnpm check` passed on the final code: lint, typechecks, formatting, 12 API tests and 10 workspace tests (22 total).
- `pnpm verify:runtime --api-port=14001 --web-port=13001` built the contracts and API, then failed in `next build` when Turbopack's CSS worker exited before connecting. The same failure occurred on an approved retry outside the sandbox. Dev/prod web runtime verification therefore remains unconfirmed; this is a build-tool runtime blocker, not a reported compile/type/lint/test failure.
- `git diff --check` passed. The local schema verifier and eight database/HTTP tests passed as detailed above.

## Follow-up correction — reusable account names

The user clarified that account names need not be unique. Append-only migration `0012_flowery_zuras.sql` drops `users_name_unique`; `users_email_unique` remains. The local schema verifier expects thirteen migration journal entries and rejects the old name constraint. The registration integration test confirms two users may register with the same name and different emails. See the later project-state correction entry for current migration status.

The user also decided that one active builder account may use a given company name for now. Migration `0013_heavy_ares.sql` adds a case-insensitive, whitespace-trimmed unique index for non-deleted builder profiles. Duplicate company updates return a clear conflict; soft-deleted accounts release the company name. The local schema verifier expects fourteen migration journal entries and verifies the index. The media/profile integration test confirms normalized duplicate company names are rejected.
- Local filesystem storage and local PostgreSQL/HTTP were exercised. Supabase Storage API compatibility, configured bucket MIME/size policies, deployed Vercel request handling and Render transit were not exercised.

## Manual work and boundaries

**Now:** restart `pnpm dev`, sign in locally as an individual and builder, then review `/profile` and upload a small photo. Report any desired adjustments at the review/commit checkpoint.

**Before hosted uploads:** create a **private** Supabase Storage bucket, allow JPEG/PNG/WebP/MP4/WebM, keep the service-role key in Render/backend secrets only, and verify profile-photo and 30 MiB property-file transit through the actual Vercel-to-Render route. Provider identities and host limits are not in repository evidence. This does not block local Step 9 work, but hosted large uploads must remain disabled/unclaimed until verified. No secrets are requested here.

No OAuth/provider calls, hosted dashboard access, deployment, commit or push occurred. Earlier uncommitted Step 5–7 work was preserved. The local migration is applied and must not be rerun manually.
