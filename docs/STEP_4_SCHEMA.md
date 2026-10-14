# Step 4 schema and local migrations

Status: partial schema coverage because policy gates remain open. Migrations `0000`–`0006` were applied to and verified in `localhost/luxora_estates_local`. No hosted database was contacted.

## Implemented tables

| Table | Fields and relationships |
|---|---|
| `users` | UUID ID; unique name/email; optional password hash for OAuth users; role; optional phone/bio/company; creation and last-login timestamps; nullable `deleted_at` soft-delete marker. |
| `refresh_sessions` | Unique token hash primary key (no raw refresh token), restrictive user FK with user-ID index, creation/expiry timestamps and nullable revocation timestamp. No transport, rotation, device metadata or cleanup policy is encoded. |
| `properties` | UUID ID; owner FK; title, description, text property/listing type and moderation status; separate street/city/country/ZIP; integer bedrooms/bathrooms; nullable paired `latitude`/`longitude` numeric(9,6); nullable JSON string-array `features`; nullable structured `price_mode`, `price_currency`, `price_amount`, `price_minimum`, `price_maximum`; nullable `legacy_price_text` for display fallback; creation/update timestamps; nullable `deleted_at` soft-delete marker. |
| `property_media` | UUID ID; existing restrictive, required `owner_id` user FK; optional property FK for uploaded media awaiting attachment; URL, kind, nullable text `upload_status`, optional room type/thumbnail/order; creation timestamp. |
| `property_edit_requests` | UUID request ID; restrictive requester and target-property FKs; full-property JSONB `prior_state` snapshot and JSONB `proposed_state` copy; unconstrained text status; creation timestamp. |
| `property_deletion_requests` | UUID request ID; restrictive requester and target-property FKs; full-property JSONB `prior_state` snapshot; optional reason; unconstrained text status; creation timestamp. |
| `subscription_plans` | Stable UUID ID; name text; arbitrary-precision numeric price without assigned currency semantics; integer property allowance; PostgreSQL interval duration without selected unit; boolean active state; timezone-aware creation timestamp. No values or defaults. |
| `system_settings` | Text key primary key, JSONB value and timezone-aware creation timestamp. `FREE_PROPERTY_LIMIT` is an intended setting key but no row/value is seeded. |
| `favorites` | UUID ID; user and property FKs; unique user/property pair; creation timestamp. |

No seed data or plan prices/allowances were invented. `property_views` is absent. PostgreSQL's default `NO ACTION` FK behavior preserves related rows until deletion policy is resolved; no cascade or retention policy is encoded.

This is a conservative foundation, not a complete domain schema. Q01/Q02/Q03/Q04/Q05/Q06/Q07/Q08/Q11 remain for auth transport, deletion/retention, unproven property rules, cross-currency search/sort semantics, moderation, plans, payments, chat, public forms and media. Text status/type fields deliberately lack unverified enum constraints; application mutations must not treat that as approval for arbitrary values. No domain feature or API persistence is implemented yet.

`0003_cloudy_prism.sql` adds coordinate pair/range checks; a JSON array-of-strings check; structured price shapes for fixed/starting (`price_amount`), range (`price_minimum`/`price_maximum`) and contact (no amount); the five approved currencies; positive, at-most-two-decimal amounts; and maximum >= minimum. Price columns are nullable to preserve existing/unstructured records, while new submission validation belongs in the future API. Numeric price amounts remain in `price_currency`; there is no normalized INR price, exchange rate, budget conversion or price-sort rule. No amenity-search behavior, new bedroom/bathroom bounds, address limits, property-type allowlist or optional-field rule is encoded.

`0004_fixed_rhino.sql` adds only nullable text `property_media.upload_status`. Existing `owner_id` remains the media ownership reference. No status vocabulary, default, index, transition, retention or cleanup policy is encoded; ownership edge cases remain Q06.

`0005_large_captain_flint.sql` adds separate edit/deletion request records because edits submit a proposed property copy while deletions can carry a reason and target property-based moderation endpoints. Each request has its own UUID ID. Future API code must capture all columns of the target `properties` row in `prior_state` at request creation, including status, but not media or user rows. This schema does not snapshot automatically or change a property state. Request statuses have no default/allowlist; no pending uniqueness or concurrent-transition policy is encoded.

`0006_aromatic_gideon.sql` adds only `subscription_plans` and `system_settings`. A PostgreSQL interval preserves a duration without assuming days or another fixed unit; converting it to an API term or entitlement expiry remains Q05. Plan `price` has no currency or minor/major-unit rule yet and must not authorize checkout. The JSONB setting value allows a future typed `FREE_PROPERTY_LIMIT` value without inventing one. No plan/settings rows, currency values, payment records, or business defaults were added.

D32–D40 approve hashed opaque refresh-session persistence, soft-deleted accounts/listings, restrictive referenced FKs, stable plan IDs and storage, immutable purchase snapshots, verified provider payment authority, media owner/upload status, separate moderation requests, normalized/idempotent public form storage with appointment timezone, and the property/price fields above. Account `deleted_at` and refresh-session storage were added by `0001_melted_luckman.sql`; listing `deleted_at` by `0002_complex_radioactive_man.sql`; property/price fields by `0003_cloudy_prism.sql`; media status by `0004_fixed_rhino.sql`; request records by `0005_large_captain_flint.sql`; plan/settings tables by `0006_aromatic_gideon.sql`. The other approved domains remain unimplemented. Retention durations, unproven property/search rules, FREE/paid values and moderation concurrency remain open. Preserve all applied migrations and add reviewed follow-on migrations only after their relevant gates are resolved.

## Local migration procedure

1. Create or verify a PostgreSQL database named `luxora_estates_local` on the same machine. Put its local-only connection string in ignored `apps/api/.env` with `APP_ENV=local` and `NODE_ENV=development`. Do not put credentials in Git or documentation.
2. From the repository root, run `pnpm --filter @luxora/api db:generate` only after editing the Drizzle schema. Review generated SQL in `apps/api/drizzle` and commit it with the schema.
3. Run `pnpm --filter @luxora/api db:migrate:local`. The runner accepts only localhost/loopback, the exact database name, and local/development environment values; it applies committed migration files, never schema push. It does not print `DATABASE_URL`.
4. Run `pnpm --filter @luxora/api db:verify:local` to verify the nine tables, soft-delete columns, indexes, property checks, media upload status, moderation-request columns/FKs, plan/settings columns and Drizzle migration journal in that local database. Do not point either command at Supabase.

Local verification found nine tables, ten foreign keys, nine primary keys, three additional unique constraints and seven Drizzle migration journal entries. Both `users.deleted_at` and `properties.deleted_at` are nullable timestamps. `refresh_sessions.token_hash` is unique through its primary key; `refresh_sessions.user_id` has an index and `NO ACTION` FK. The initial credential issue was previously resolved. No seed records were inserted.
