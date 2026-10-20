# Step 13 verification — payments

Updated: 2026-10-16. Status: implemented and verified locally. The Razorpay provider and browser payment flow are not live-verified.

## Implemented

- `POST /subscription/create-order` requires an authenticated account and a valid `Idempotency-Key`. The API reads price and terms from an active plan, rejects zero or unrepresentable minor-unit prices, stores a full immutable plan snapshot, and reserves the order before contacting Razorpay. Replays return the existing order. A different payload for the same key conflicts. Any unresolved order blocks a second checkout.
- `POST /subscription/verify` is owner-bound. It verifies Checkout's HMAC signature when callback fields are supplied, then fetches the payment and order from Razorpay and checks captured payment status, paid order status, order association, exact minor-unit amount and currency. The recovery form accepts only an order ID and checks provider records server-side.
- A captured payment, verified event, replacement of the prior entitlement and new entitlement are committed in one transaction under a per-user lock. Provider payment identity and the entitlement source constraints prevent duplicate application. Failed and mismatched replacement attempts preserve current access.
- `GET /subscription/orders/unresolved` returns only the caller's unresolved order records. Provider-create timeouts remain unresolved and prevent a new charge. If Razorpay's result cannot be correlated to a stored provider order, the UI displays the order reference for operator reconciliation.
- `POST /subscription/upgrade` is authenticated and returns 410 `DIRECT_UPGRADE_DISABLED` without changing entitlements.
- `/subscription` shows configured active plans, disables free/current plans, loads Razorpay Checkout only when purchase starts, verifies callback data, and offers server-side status recovery. It does not invent plan records or commercial prices.
- API configuration accepts server-only `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, explicit `RAZORPAY_MODE=test|live`, and optional `RAZORPAY_API_TIMEOUT_MS` (default 8000). The key ID prefix must match the configured mode. Missing credentials disable checkout; no secrets are sent to the browser except the public key ID returned for a configured order.
- Append-only migration `0014_daffy_jane_foster.sql` adds provider order/receipt and idempotency references with unique indexes. It is applied only to the guarded local `luxora_estates_local` database. `verify-local.ts` checks the 0014 fields and indexes.

## Verification evidence

- `pnpm --filter @luxora/api db:verify:local` passed after migration 0014: eighteen application tables, nineteen foreign keys, and fifteen migration journal entries.
- `pnpm --filter @luxora/api test:db` passed all 22 local PostgreSQL/HTTP tests, including four payment tests for auth/410 behavior, idempotency and snapshots, foreign ownership, pending-to-captured verification, exactly-once grant, DB rollback/retry, zero-price rejection, unknown provider creation, mismatches and failed replacements.
- `pnpm --filter @luxora/web exec next build --webpack` passed compilation, TypeScript, prerendering and build tracing on an outside-sandbox retry. The sandbox attempt compiled and type-checked but Windows returned `EPERM` while creating a Next.js prerender directory.
- `pnpm check` passed lint, all workspace typechecks, Prettier and 26 unit/HTTP tests (12 API and 14 shared/client tests). Its first sandbox run was denied ephemeral localhost connections; the outside-sandbox retry passed.
- API build, lint/typecheck, web typecheck and contracts build passed. `pnpm --filter @luxora/api test:db` passed all 22 local PostgreSQL/HTTP tests after the final payment checks.
- `git diff --check` passed as the final whitespace/conflict-marker check.

## Boundaries and manual work

No Razorpay credentials were configured and no provider request, test payment, webhook, hosted database, dashboard, deployment, commit or push was performed. Provider behavior, browser checkout callback behavior and hosted cookies remain unverified. There is no webhook or background worker. An unknowable order-create outcome is safely locked for operator review; no automatic provider search or admin reconciliation screen is in scope.

Manual work: none now, per the user's instruction to defer manual actions until the project-end pass. At that pass, configure test-mode credentials and run a Razorpay test transaction/recovery. Provide real plan/FREE values before enabling purchasable plans. Live KYC/activation and a real-money test require the later release authorization in Step 20.
