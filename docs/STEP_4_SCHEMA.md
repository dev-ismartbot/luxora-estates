# Step 4 schema and local migrations

Status: partial schema coverage because policy gates remain open. Migrations `0000`–`0002` were applied to and verified in `localhost/luxora_estates_local`. No hosted database was contacted.

## Implemented tables

| Table | Fields and relationships |
|---|---|
| `users` | UUID ID; unique name/email; optional password hash for OAuth users; role; optional phone/bio/company; creation and last-login timestamps; nullable `deleted_at` soft-delete marker. |
| `refresh_sessions` | Unique token hash primary key (no raw refresh token), restrictive user FK with user-ID index, creation/expiry timestamps and nullable revocation timestamp. No transport, rotation, device metadata or cleanup policy is encoded. |
| `properties` | UUID ID; owner FK; title, description, property/listing type, moderation status; street/city/country/ZIP; bedrooms/bathrooms; creation/update timestamps; nullable `deleted_at` soft-delete marker. |
| `property_media` | UUID ID; owner FK; optional property FK for uploaded media awaiting attachment; URL, kind, optional room type/thumbnail/order; creation timestamp. |
| `favorites` | UUID ID; user and property FKs; unique user/property pair; creation timestamp. |

No seed data or plan prices/allowances were invented. `property_views` is absent. PostgreSQL's default `NO ACTION` FK behavior preserves related rows until deletion policy is resolved; no cascade or retention policy is encoded.

This is a conservative foundation, not a complete domain schema. Q01/Q02/Q03/Q05/Q06/Q07/Q08/Q11 remain for auth transport, account-deletion behavior, property revisions/deletion requests, structured prices and precise property constraints, plans/settings/entitlements, payments, chat state, public forms and media lifecycle. Text status/type fields deliberately lack unverified enum constraints; application mutations must not treat that as approval for arbitrary values. No domain feature or API persistence is implemented yet.

D32–D37 approve hashed opaque refresh-session persistence, soft-deleted accounts/listings, restrictive referenced FKs, stable plan IDs, immutable purchase snapshots, verified provider payment authority, media owner/upload status, separate moderation requests, and normalized/idempotent public form storage with appointment timezone. Account `deleted_at` and refresh-session storage were added by `0001_melted_luckman.sql`; listing `deleted_at` was added by `0002_complex_radioactive_man.sql`. The other approved domains remain unimplemented. Retention durations, exact legacy property/search rules, FREE/paid values and moderation concurrency remain open. Preserve all applied migrations and add reviewed follow-on migrations only after their relevant gates are resolved.

## Local migration procedure

1. Create or verify a PostgreSQL database named `luxora_estates_local` on the same machine. Put its local-only connection string in ignored `apps/api/.env` with `APP_ENV=local` and `NODE_ENV=development`. Do not put credentials in Git or documentation.
2. From the repository root, run `pnpm --filter @luxora/api db:generate` only after editing the Drizzle schema. Review generated SQL in `apps/api/drizzle` and commit it with the schema.
3. Run `pnpm --filter @luxora/api db:migrate:local`. The runner accepts only localhost/loopback, the exact database name, and local/development environment values; it applies committed migration files, never schema push. It does not print `DATABASE_URL`.
4. Run `pnpm --filter @luxora/api db:verify:local` to verify the five tables, both soft-delete columns, session indexes and Drizzle migration journal in that local database. Do not point either command at Supabase.

Local verification found five tables, six foreign keys, five primary keys, three additional unique constraints and three Drizzle migration journal entries. Both `users.deleted_at` and `properties.deleted_at` are nullable timestamps. `refresh_sessions.token_hash` is unique through its primary key; `refresh_sessions.user_id` has an index and `NO ACTION` FK. The initial credential issue was previously resolved. No seed records were inserted.
