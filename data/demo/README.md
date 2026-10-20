# Fictional full-table demo dataset

The expanded `full-300-properties-19-tables.sql` contains 300 fictional properties (100 India / 200 international) and fixture rows in all 19 tables. It extends the base six-property dataset and labels property titles as DEMO. It is separate from the real-development research dataset. It was executed against local PostgreSQL with the final COMMIT replaced by ROLLBACK; SQL parsing and constraints passed without committing rows. Existing local fixture rows may have been skipped by conflict handling; this was not a fresh-database reproduction. It retains the local database guard. Any future hosted demo import must target a separately verified demo project and must not masquerade as live inventory or actual customer/payment activity.

```bash
psql -h localhost -U postgres -d luxora_estates_local -f data/demo/full-300-properties-19-tables.sql
```

`all-19-tables-demo.sql` contains explicit INSERTs for all 19 application tables, plus related profile-photo updates. It includes four fictional accounts, six fictional properties, eight placeholder media records, moderation examples, expired/revoked authentication examples, an inactive plan and fictional payment evidence, favorites, forms and chat state. These are fixtures, not real transactions or customer activity. Accounts have no password; this is not a login credential package. The existing schema migrations must already be applied.

The SQL is transaction-wrapped, uses fixed fixture IDs with conflict handling, and refuses databases other than `luxora_estates_local`. It must not be used in the live Supabase project. It is not a database dump and does not contain real secrets, production records or the researched 300 developments. The seeder intentionally does not supply an approved FREE limit or paid commercial values. An additional demo-version setting is included. Media URLs reference local placeholder files: use the local seeder if those files are needed.

From Git Bash at the repository root, with local PostgreSQL running and the schema applied:

```bash
psql -h localhost -U postgres -d luxora_estates_local -f data/demo/all-19-tables-demo.sql
```

Enter your local PostgreSQL password at its prompt. For the seeder including placeholder media, use the existing `pnpm --filter @luxora/api db:seed:demo:local` command with explicitly local development configuration. Do not reuse the hosted migration terminal's exported DATABASE_URL.

Regenerate SQL without contacting any database:

```bash
pnpm --filter @luxora/api exec node --import tsx scripts/seed-demo-local.ts --export-sql
```

Verification: export completed without a database connection; table coverage, unresolved parameters, transaction boundary and local-database guard checked; API TypeScript and targeted lint passed. This exported SQL has not been executed in a clean local database during this follow-up. The prior 18-table fixture version was tested locally; the new idempotency fixture is not provider-integration evidence.
