# Profile page redesign and listing access

Date: 2026-10-20
Status: **Implemented locally; static checks passed; authenticated visual review pending**
Decisions: D58 (overview-first profile), D59 (builder-only listing authoring; supersedes D57), D60 (single-page profile)

## Changes

- `/profile` now opens on a read-only identity overview with avatar, account type, contact details and bio. Editing is a deliberate toggle; save returns to the overview and cancel restores saved values.
- Plan allowance is presented as a separate account summary. Saved listings and owner listing management are distinct, aligned panels with collection/activity labels, counts, and contextual empty states. The saved section is titled “Saved listings” per the user's correction. Only builder profiles show and manage their own submitted listings; individual profile and saved listing access remain available. The admin moderation path is unchanged.
- The public navbar and account workspace expose “Submit a property” only to authenticated builders.
- `/sell`, `/edit-property/[id]`, listing create/edit/removal APIs, allowance lookup and authenticated property-media upload are builder-only. Existing owner checks and configured entitlement quota continue to apply.
- `/profile` now renders as a single responsive page without the account-workspace sidebar. A compact account heading sits above a two-column identity/plan row; saved listings and builder-owned activity use the full content width below.
- No plan limits or commercial values were introduced. Q05 leaves `FREE_PROPERTY_LIMIT` and paid terms unconfigured, so the submission form remains unavailable when no effective allowance exists.

## Verification

- Source review confirmed `/properties/my-properties` already returns only properties owned by the authenticated principal and the service enforces effective entitlements transactionally during create.
- Static route review confirms role guards admit builders only for submission and owner workflows; individual and admin accounts are excluded.
- No migration or provider integration was required.
- `pnpm --filter @luxora/web typecheck`: passed.
- `pnpm --filter @luxora/web lint`: passed.
- `pnpm --filter @luxora/api typecheck`: passed.
- `git diff --check`: passed.
- Authenticated browser interaction and rendered visual review were not completed. The open local tab reported the site unreachable, and the browser security policy rejected observation of the localhost URL; no alternate browser route was attempted.
- Native keyboard/screen-reader and reduced-motion checks: pending.
- Automated tests: not run in this pass.
- No production deploy or hosted request was made.

## Manual work

No manual code action is needed. Start the local web/API services and sign in to visually review the page. To make listing submission operational, configure the actual free allowance and plan values per Q05; those business values remain a later product decision and are not invented here. Hosted upload transit and browser submission remain existing release checks.
