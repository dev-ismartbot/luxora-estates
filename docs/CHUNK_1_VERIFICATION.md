# Chunk 1 — home and public navigation

Status: **complete locally, ready for user review** (2026-10-20). D56 limits this shadcn/ui pass to Chunk 1. Later chunks and numbered Step 19 remain pending.

## Review and changes

- Simplified the desktop header to the wordmark, Properties, Agencies, currency and one account entry. Builder accounts also see a bronze “Submit a property” action in the desktop navbar and mobile menu. Individual, signed-out and admin accounts do not see it, matching the existing builder-only `/sell` route. The footer remains unchanged.
- The signed-in header account link now uses the user's saved profile photo through the shadcn Avatar component, with an initial fallback when no photo is saved. Its destination remains the profile page (admin dashboard for admins).
- Follow-up navbar review right-aligns the desktop links with currency/account actions while keeping the wordmark left-aligned. It keeps desktop links visible down to 900px, aligns the mobile Menu control to the right, uses a Lucide menu icon, and prevents transient account-restoration text from stretching the header.
- Replaced the custom mobile drawer with shadcn Sheet. The overlay dismisses on outside tap, Escape closes it, route links close it, and focus returns to the menu trigger. The sheet is narrow enough to leave a clear backdrop tap area at 390px.
- Replaced Chunk 1's replaceable controls with shadcn Button, Input, Label, Native Select, Skeleton and Alert. Hero composition, semantic links, property inventory cards and data behavior remain purpose-built. Shared components used by later chunks were not migrated.
- Kept the D55 warm architectural palette by mapping it into shadcn's theme tokens. Renamed the existing secondary-text/surface CSS tokens where they collided with shadcn's utility names; the existing chat stylesheet references were updated to preserve its prior color. The generated hero remains explicitly labeled illustrative.
- Replaced raw home fetch-error wording with user-facing availability messages. No inventory or provider state was fabricated.

## Actual checks

- `pnpm --filter @luxora/web typecheck`: passed.
- `pnpm --filter @luxora/web lint`: passed.
- `pnpm --filter @luxora/web exec next build --webpack`: passed outside the sandbox, including compilation, TypeScript and 20 static routes. The initial sandbox build could not write a generated `.next` directory (`EPERM`); the approved retry passed.
- `node scripts/verify-home-navigation.mjs`: passed against the local web app. It checks the reduced desktop header, mobile outside tap/Escape/route close/focus return, visible currency placement, hero search parameters and 320px horizontal fit. Screenshots are `verification/chunk-1-home-desktop.png` and `verification/chunk-1-menu-mobile.png`.
- The screenshots were inspected after the sheet animation settled. The mobile panel is opaque with clear navigation and a tappable overlay.

## Remaining checks and manual work

Native screen-reader/keyboard review, 200% zoom and representative-device performance remain final release checks. The local checks do not verify hosted providers or deployment. No migration, production data or hosted service was changed.

Manual work now: none. User review of Chunk 1 can request specific visual/interaction adjustments before moving to the next chunk. That review does not block the next numbered implementation step.
