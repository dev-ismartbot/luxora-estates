# Step 7 — design system

Completed locally 2026-10-16. User visual review remains at the review/commit checkpoint. Step 8 and all later numbered steps remain pending.

## Implementation

| Area | Files / behavior |
|---|---|
| Tokens and type | `apps/web/src/app/globals.css`, `layout.tsx`, `src/fonts/`: exact graphite/secondary/panel/raised, ivory/muted/amber, divider/control outline, spacing, radii, shadows, focus and motion tokens from UI_UX_SPEC. Locally hosted Space Grotesk and Geist variable fonts, `display: swap`, adjacent SIL OFL notices and source links. No new dependency or runtime font service. |
| Primitives | `src/components/ui.tsx`: primary/secondary/quiet/destructive buttons, disabled/loading, labeled input/select/textarea/checkbox, hints and associated errors, cards, text/icon status badges, skeletons, empty/error states and retry. Auth forms adopt shared fields/buttons without changing auth transport. |
| Overlays | Native `dialog.showModal()` creates a modal/inert background. Explicit Tab/Shift+Tab containment, initial close-button focus, Escape, scroll locking and return to opener. Drawer uses the same behavior. Dismissible bounded toasts announce through a polite live region; persistent form/page errors remain separate. Toasts enter document flow when another keyboard control has visible focus, avoiding obscured focused content. |
| Tables | Caption, column headers and semantic rows/cells. On narrow viewports, labeled stacked rows preserve full values without horizontal scrolling or truncated prices. |
| Shells | `site-shell.tsx`: public desktop navigation, mobile drawer, footer, skip link and display currency selector; builder/account and admin sidebar/content shells. Workspace navigation collapses on tablet/mobile. Only implemented destinations are links; future destination labels are unavailable. No fabricated legal/contact content, newsletter action, statistics, inventory or domain management controls. |
| Home | `page.tsx` and `static-hero.tsx`: responsive editorial hero with original static SVG pavilion. Explicitly illustrative architecture, not a listing, photo, GLB or finished Step 18 scene. Home CTAs use existing auth routes. |
| Currency | `lib/price.ts`, `components/currency.tsx`: INR/USD/EUR/GBP/AED validated persisted preference, cross-tab storage updates and in-memory fallback if storage is blocked. Decimal strings/BigInt preserve large amounts; native currency grouping, tabular figures, fixed/starting/range/contact/legacy labels. Conversion requires an explicitly supplied direct rate and rounds once to two decimals; missing rates show an unavailable state. Rate retrieval and actual search/inventory integration remain Step 10 under D44. |
| Internal QA | `/internal/design-system`: development-only, unlinked and noindex. Production responds 404. All records/prices/actions are explicitly QA fixtures and do not mutate application data. Includes both workspace shells for review without creating a privileged account. |

## Actual automated checks

- `pnpm check`: passed lint, workspace/tool typechecks, formatting and twenty-one tests (twelve API; nine foundation/client/price). Three new price tests cover all supported currencies, beyond-Number precision, labels, unavailable rates, explicit conversion rounding and invalid numeric inputs.
- `pnpm verify:runtime --api-port=14001 --web-port=13001`: passed contracts/API/Next production builds, local production and development startup, shared health contract, HTML/CSS, exact CORS and 404. Also asserts internal preview 200 in development and 404 in production. The temporary Step 2 CSS-class assertion was updated to the actual shared hero selector.
- First checks caught two strict TypeScript errors in fixture indexing/decimal parsing; fixed before final passing checks. A runtime attempt encountered the active QA dev-server lock; stopping the QA server and rerunning passed both modes. These were local tool/server issues, not hosted checks.
- No DB checks were rerun for this frontend-only step; the prior five local database/auth tests remain Step 6 evidence. No schema or migration changes were made in Step 7.

## Browser and accessibility evidence

Actual Chromium in-app browser checks used isolated frontend port 13000, without a hosted provider or production database:

- Desktop 1440px home: two-column editorial/pavilion composition, loaded Geist/Space Grotesk, shared nav/footer and no horizontal overflow.
- Tablet 768px and mobile 390px home/auth layouts checked. At 320px, sign-in remained within viewport and zoom remained enabled by `width=device-width, initial-scale=1` (no maximum-scale/user-scalable restriction).
- Confirmation: initial close focus, last-to-first Tab, first-to-last Shift+Tab, Escape dismissal and focus return to the original confirmation button verified. Drawer apply/close and mobile menu Escape/focus return verified.
- Example form retains its typed value after inline validation, exposes `aria-invalid` and associated error. Auth Email-to-Password Tab order and visible focus checked.
- Success toast displayed its message and dismissed through its named control. Persistent error/skeleton/empty states and mobile labeled table cells inspected.
- Display currency changes propagate to both selectors and persist through reload; cross-currency fixtures show unavailable rates rather than a guessed conversion. No real rate provider is queried.
- Global reduced-motion CSS removes animation/transitions/scroll motion; the hero is already static. Native OS reduced-motion emulation, actual browser 200% zoom, assistive speech output and a complete screen-reader pass were not performed; do not treat CSS inspection or AX snapshots as full accessibility certification.
- Final fresh-browser check confirmed tablet workspace disclosures open correctly, reduced-motion rules are present in the rendered stylesheet, and the browser reported no JavaScript errors. A temporary hot-reload server/client markup mismatch during editing was resolved by restarting the isolated preview before this check.

## Manual work and boundaries

Now: run `pnpm dev` from the repository and visually review `http://localhost:3000/`, `/login`, `/signup` and `/internal/design-system` before the review/commit checkpoint. Report any desired visual adjustments. No font purchase, asset upload, environment editing, provider setup or migration is required for Step 7.

Before release: human screen-reader review, actual 200% browser zoom/reduced-motion checks and representative browser/device coverage remain required. These do not block Step 8 implementation. Existing real OAuth/hosted cookie gates also remain external and do not block Step 8. Fonts include redistribution licenses; production inventory, legal/contact content and the live pavilion remain their assigned later steps.

Earlier uncommitted work is preserved. No deployment, hosted service/dashboard access, migration, commit or push was performed. User review/commit checkpoint remains pending; Step 8 starts only on a separate request.
