# Application UI/UX consistency audit — 2026-10-24

## Outcome

The application has a coherent warm editorial direction, but was not fully consistent. Functional workspace headings, authentication layouts, asynchronous states, dialogs, table presentation and pagination had drifted. This local refinement corrects shared issues while retaining the existing public brand, listing cards, gallery behavior and role restrictions. It does not establish that every authenticated workflow or device is release-ready.

## Changes implemented

| Area | Finding and correction |
|---|---|
| Typography | Consolidated functional headings in Geist with a restrained scale; Georgia remains on public editorial titles and the wordmark. Dialog, chat result and legal section headings now follow the functional scale. |
| Shared surfaces | Consistent empty/error descriptions, card spacing, control typography and subdued destructive buttons. Empty/error children use a block container to avoid invalid nested paragraph markup. |
| Authentication | Compact consistent panels, role-specific signup guidance, login-only recovery link, recovery instructions and replacement-link actions. Removed nested recovery cards and empty status spacing. Account flows now have a compact legal footer rather than the newsletter and advisor launcher. |
| Dialogs | Radix owns description association; browser verification found and removed a dangling description reference. Controlled dialogs capture and restore their opener, while preserving explicit focus callbacks. Close targets are 44px. |
| Admin | Purpose-specific page titles, shared labeled moderation search with page reset, mobile labels for dashboard/user table cells, loading state for settings and service checks. Plan removal uses a named confirmation dialog with persistent errors rather than browser confirm. |
| Plans | Separate loading, load-error/retry and empty states; currency-formatted plan prices, consistent card actions and clearer payment status copy. No commercial values or purchase authorization changed. |
| Pagination | Catalog and agencies now share the same generic results pagination component and responsive action treatment. Existing URL/page behavior is preserved. |
| Mobile and motion | 16px field text on narrow screens, wrapping dialog actions, readable mobile table labels, horizontally preserved edit comparisons, reduced-motion overrides for shared interactive surfaces. |
| Development reference | Corrected obsolete dark swatches, font labels, rate-service copy and account-step placeholder in the component preview. |

## Review approach and boundaries

The route and component inventories below cover every current page TSX and component TSX file. Static review considered heading/font rules, shared primitive usage, sections, loading/error/empty states, role boundaries, responsive selectors and keyboard semantics. Detailed code review focused on the changed shared primitives and their consumers; the inventory is not a claim that every state of every component was exercised.

Rendered checks used the existing local app and a guest in-app browser. At 1280px, the 14 public routes listed below had one main landmark, a page title and no document horizontal overflow. Home and the development component preview were also inspected. Geist was confirmed for authentication titles and Georgia for public editorial titles.

Desktop routes: `/login`, `/signup`, `/signup/individual`, `/signup/builder`, `/forgot-password`, `/reset-password`, `/request-verification`, `/verify-email`, `/agencies`, `/just-for-you`, `/chat`, `/terms`, `/privacy`, `/notfound`.

At 390×844px, `/`, `/just-for-you`, `/agencies`, `/chat`, `/forgot-password`, `/internal/design-system` and `/internal/property-preview` had no document horizontal overflow. Login also passed, with a 16px input font, and its full-page screenshot was visually reviewed. The shared confirmation fixture opened, associated its actual description and returned focus to its opener on Escape. Temporary viewport overrides were reset. These checks do not prove mobile table rendering with real admin data or native software-keyboard behavior.

No forms sent email, no listing/account/plan was changed, no checkout was completed and no production service was mutated. API-dependent content, signed-in role dashboards, real media uploads and provider success/failure flows were not end-to-end verified in this pass. An early route snapshot without an error is not evidence of successful data loading.

## Remaining findings and release checks

| Priority | Finding | Required follow-up |
|---|---|---|
| High | Subscription purchase is allowed for individual, builder and admin roles in the API, while submission is builder-only. Profile-load failure also currently falls back to an unknown plan. | Reconcile plan eligibility and failure handling across API, account navigation and checkout; verify existing subscriber compatibility before changing purchase rules. |
| High | Authenticated profile, organization/inventory, moderation, settings and payment states were source-reviewed but not exercised with all three roles in this pass. | Run signed-in acceptance checks on desktop and mobile, including long names, empty inventory, rejected edits, upload errors, expired sessions and entitlement boundaries. |
| High | Legal copy remains an explicitly unapproved draft and production media/inventory provenance still requires owner review. | Supply approved operator/contact/jurisdiction/retention/legal content and authorized real listing media before public release. Do not remove demo provenance from fictional records. |
| Medium | Styles include historical layered overrides across globals/chat and newer dedicated stylesheets. | Consolidate gradually by component after visual regression checks; avoid another global rewrite that breaks accepted layouts. |
| Medium | Current local preview showed currency conversion unavailable for cross-currency fixtures. Original listing prices remain readable. | Verify the configured live rate provider and failure/recovery behavior; do not substitute invented rates. |
| Medium | Native screen-reader, software-keyboard, 200% zoom and representative low-power-device checks are outstanding. | Complete a device/accessibility pass; this audit is not WCAG certification. |
| Medium | Remaining checkout refresh branches can reject without dedicated recovery UI. | Review payment failure/retry states with provider sandbox cases before release; no real payment performed here. |
| Low | Unused procedural pavilion and service-status components remain in source. | Keep excluded from active screens or remove in a separately reviewed cleanup; do not portray illustrative assets as actual listings. |

## Verification

- Web TypeScript and ESLint passed after the main changes; final rerun results are recorded in PROJECT_STATE.md.
- Browser checks and limitations are stated above. Mobile login screenshot: `../.artifacts/ui-audit/login-mobile.png` (local review artifact).
- No new dependency, database migration, production deployment, commit or push.

## Route inventory

| Page group | Sections and interactions considered | Coverage limits |
|---|---|---|
| Global shell | Wordmark, active navigation, display currency, role-aware avatar/submit action, mobile sheet, newsletter, legal footer, advisor launcher, skip link | Guest header/footer rendered; authenticated menu rules source-reviewed. |
| Home | Illustrative hero, search, featured cards, brand note, agencies, statistics, newsletter | Desktop structure and narrow layout checked; real inventory quality not verified. |
| Property search | Search/filter/sort toolbar, filter drawer, active filters, cards, save control, pagination, empty/loading/error | Shared card/pager source review and narrow overflow check; all filter combinations not rerun. |
| Property detail | Gallery arrows/lightbox/provenance, facts, description, amenities, location, price/contact/sidebar, enquiries/viewing/WhatsApp/share/print, related cards | Development preview checked at narrow width; real listing and contact success flows not exercised. Accepted sticky card and gallery alignment behavior preserved. |
| Agencies | Directory search/cards/pagination; agency identity/contact, inventory/cards/pagination and missing/unavailable states | Directory guest checks; dynamic agency records source review. |
| Profile | Identity/avatar/edit dialog, contact details, saved listings, builder-only allowance/listings/actions | Role branches source review; all role sessions not available in this browser. |
| Builder | Listing details/price/location/media, validation, preview/save/resume/delete draft; organization/member/inventory sections and lifecycle actions | Source review; multi-file upload, membership and moderation mutations not executed. |
| Administration | Metrics, registrations, active/new/request queues, search/tabs/pagination/reason dialogs, user management, settings/free allowance/plans, security and service checks | Source review; shared confirmation fixture tested. No admin action or financial setting changed. |
| Authentication | Role selection, signup, login/OAuth, callback, verification and password recovery | Guest form structure and mobile login reviewed; valid token/provider completion not repeated. |
| Plans | Current plan, price/allowance/duration, loading/retry/empty, unresolved orders, purchase/verification/recovery | Source review only; role eligibility and payment-state gaps remain recorded above. |
| Advisor | Full-page/popup chrome, welcome/prompts, history, composer/send/stop/retry, results/details/comparison, filters, saved actions and appointment form | Shared typography and narrow route layout checked; model reasoning and provider stream not evaluated in this UI pass. |
| Legal/error/internal | Terms/privacy sections, missing page actions, component/color/type/control/table/overlay fixtures and property preview | Guest legal/missing pages and internal fixtures checked; legal accuracy remains owner-controlled. |

All entries below received source/structure review. Browser coverage is only as explicitly recorded above. Dynamic routes require representative valid and unavailable records in a later authenticated/data review; callback and recovery routes require real valid/expired tokens to verify completion.

- `/admin`
- `/admin/properties`
- `/admin/security`
- `/admin/settings`
- `/admin/users`
- `/agencies/[id]`
- `/agencies`
- `/auth/callback`
- `/chat`
- `/edit-property/[id]`
- `/forgot-password`
- `/internal/design-system`
- `/internal/property-preview`
- `/inventory`
- `/just-for-you`
- `/login`
- `/notfound`
- `/`
- `/privacy`
- `/profile`
- `/property/[id]`
- `/request-verification`
- `/reset-password`
- `/sell`
- `/signup/[role]`
- `/signup`
- `/subscription`
- `/terms`
- `/verify-email`

Special surfaces: root layout, admin layout, catch-all not-found; API auth/upload adapters have no product UI.

## Component inventory

Includes domain components, providers and shared primitives. Test files are excluded. Stateful flows remain subject to the verification boundaries above.

- `account-recovery.tsx`
- `admin-security.tsx`
- `agency-directory.tsx`
- `agency-profile-page.tsx`
- `appointment-request-form.tsx`
- `area-editor.tsx`
- `auth-form.tsx`
- `auth-provider.tsx`
- `chat-advisor.tsx`
- `chat-provider.tsx`
- `currency.tsx`
- `design-preview.tsx`
- `enquiry-dialog.tsx`
- `exchange-rate-provider.tsx`
- `favorites.tsx`
- `home-discovery.tsx`
- `inventory-workspace.tsx`
- `legal-content.tsx`
- `listing-lifecycle.tsx`
- `listing-media-manager.tsx`
- `newsletter-form.tsx`
- `not-found-content.tsx`
- `oauth-callback.tsx`
- `operational-checks.tsx`
- `pagination-controls.tsx`
- `pavilion-hero.tsx`
- `pavilion-scene.tsx`
- `property-cards.tsx`
- `property-catalog.tsx`
- `property-detail-page.tsx`
- `property-form.tsx`
- `property-image.tsx`
- `property-type-select.tsx`
- `public-builder-avatar.tsx`
- `role-gate.tsx`
- `service-status.tsx`
- `site-shell.tsx`
- `static-hero.tsx`
- `ui.tsx`
- `ui/alert.tsx`
- `ui/avatar.tsx`
- `ui/button.tsx`
- `ui/dropdown-menu.tsx`
- `ui/input.tsx`
- `ui/label.tsx`
- `ui/native-select.tsx`
- `ui/sheet.tsx`
- `ui/skeleton.tsx`
- `ui/textarea.tsx`
