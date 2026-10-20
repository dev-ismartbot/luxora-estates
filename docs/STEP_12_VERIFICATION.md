# Step 12 verification — plans and entitlements

## Implemented

- Admin-only endpoints create, list, update, deactivate and retire stable-ID plans. Public plan listing contains configured active plans only.
- Plan input is strict and validates trimmed/case-folded unique names, explicit supported currency, nonnegative price and allowance, positive whole-day duration, and active state.
- Admins can read and configure only `FREE_PROPERTY_LIMIT`. It remains unset in the repository and local demo seed.
- Plan retirement checks unresolved payment orders and requires a valid configured FREE allowance. It keeps the referenced plan row, ends active entitlements, and preserves payment and entitlement history.
- Effective listing allowance uses the latest configured plan allowance. Expiry uses the immutable purchase snapshot duration and server time. Expired access falls back to the configured FREE setting. Over-limit listings remain; further submission is rejected by existing transactional quota checks.
- Own profile includes effective plan/allowance/expiry and a configuration status. The subscription page displays only real configured plans and provides no checkout action; paid access cannot be granted by these routes.
- Captured-but-unapplied orders are treated as unresolved by plan and account deletion guards.

## Verification

- `pnpm check` — passed workspace lint, TypeScript checks, formatting, 12 API HTTP/auth tests and 13 shared/client tests. Required elevated local loopback access; the sandbox attempt alone fails with `EACCES`.
- `pnpm test:db` — passed all 18 local PostgreSQL/HTTP tests, including plan authorization/CRUD/pending-order guards, snapshot expiry/current allowance, and FREE setting cases. Tests use temporary schemas and local disposable accounts.
- `git diff --check` — passed.
- `pnpm --filter @luxora/web exec next build --webpack` — passed production compilation, TypeScript, prerendering and route generation. The sandbox blocked writes under `.next`; the elevated workspace build passed. The default Turbopack CSS worker limitation remains documented from earlier steps.

## Limits and manual work

No migration was needed, and none was run. No plan, currency or FREE allowance value was invented or seeded. No provider dashboard, hosted database, deployment, checkout, or payment provider was accessed. Payment creation and verification remain Step 13. Real plan values and FREE allowance are needed before configuring or selling plans; per the user's instruction, manual actions are deferred until the project-end pass. Visual/browser review is also deferred.

Status: **implemented locally; external/business configuration and browser review deferred**.
