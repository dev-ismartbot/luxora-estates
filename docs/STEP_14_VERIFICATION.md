# Step 14 — Public form persistence

## Result

Complete locally. The public form routes use shared Zod contracts and Nest-owned PostgreSQL persistence. No hosted service, email provider, deployment, commit or push was used.

## Implemented behavior

- `POST /api/v1/enquiries` validates and normalizes the required contact data, checks that the property is still publicly available, persists the request and returns a saved-request receipt.
- `POST /api/v1/appointments` accepts site visits and video tours, keeps the required date and optional time literal, rejects dates before the server's UTC calendar date, and returns a saved-request receipt.
- `POST /api/v1/newsletter/subscriptions` stores normalized addresses once and returns the same nonrevealing success for an existing address. It does not send email.
- All endpoints require an `Idempotency-Key`. A same-payload retry returns the original result; reuse with changed content returns 409. A separate endpoint-scoped ledger retains the payload hash, response reference and original response status, including duplicate newsletter submissions.
- Public writes have a configurable process-local limit per endpoint and socket address. `PUBLIC_WRITE_RATE_LIMIT` defaults to 10 per `RATE_LIMIT_WINDOW_MS` (60 seconds by default); forwarded headers are not trusted. This is a reversible safety default, not a recovered legacy limit (D54).
- The property detail page has an accessible private-viewing dialog. Home and footer newsletter forms are connected. Inputs remain in place after failures. The appointment form component is ready for Step 15 chat-card integration; the chat UI does not exist yet.
- Receipts mean only that a request was saved. They do not promise a confirmed time, an email, an inbox or an agent assignment. No email, calendar or handoff integration was added.

## Schema

Append-only migration `0015_violet_saracen.sql` adds `public_form_idempotency`. It was applied only to guarded local `luxora_estates_local`. The read-only local verifier passed with 19 application tables, 19 foreign keys, 19 primary keys, 12 unique constraints and 16 journal entries. No retention cleanup was added; D52/Q02 remain gates before irreversible cleanup or production-data release.

## Verification evidence

- `pnpm --filter @luxora/api db:migrate:local` — passed against local `luxora_estates_local`.
- `pnpm --filter @luxora/api db:verify:local` — passed; 19 tables and 16 migration entries.
- `pnpm --filter @luxora/api test:db` — passed all 26 local PostgreSQL/HTTP tests, including the four public-form tests for normalization, replay/conflict, DATE/TIME, past-date rejection, unavailable listings, newsletter duplicate behavior and configurable rate limits.
- `pnpm check` — passed workspace lint, TypeScript checks, Prettier and all 26 unit/HTTP tests.
- `pnpm --filter @luxora/web exec next build --webpack` — passed compilation, TypeScript and static page generation. The first sandboxed build hit Windows `EPERM` while creating generated `.next` output; the approved local retry passed.
- Browser review on the running local site confirmed the home/footer forms and the property-detail viewing dialog render and open. No form was submitted in the browser; persisted behavior is covered by isolated local integration tests.
- `git diff --check` — passed. Line-ending notices were informational.

## Manual work and limits

Manual work now: none. Defer the retention/anonymization schedule and any hosted runtime checks to the project-end/release pass. They do not block Step 15. Step 15 owns connecting the appointment form to chat cards. Step 17 still owns legal page/content parity. No provider credentials are needed for Step 14.
