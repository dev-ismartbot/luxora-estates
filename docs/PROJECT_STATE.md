# Project state

## Account creation entry — 2026-11-02

Made the create-account link more prominent on sign-in, with a corresponding sign-in link on registration. Scoped web typecheck and lint checked; browser visual review remains pending. Manual work: none.

## Google account guidance — 2026-11-02

Updated the general Google sign-in failure message to direct new users to create an account and existing users to try signing in again. Scoped web checks run; provider behavior remains unverified. Manual work: none.

## Google sign-in error page — 2026-11-02

Refined the Google sign-in error page copy and gave the sign-in and account-creation actions clearer hierarchy. Scoped web typecheck and lint checked; real provider and browser review remain pending. Manual work: none.

## Plain-language Google sign-in guidance — 2026-11-02

Simplified Google sign-in errors and actions using familiar language and clear next steps. Scoped web typecheck and lint checked; real provider verification remains pending. Manual work: none.

## Google sign-in error guidance — 2026-11-02

Improved Google sign-in and sign-up error guidance for cancellation, connection or service failures, and incomplete sessions. The callback provides retry and account-type links; unclassified account/provider failures remain nonrevealing and include practical next steps. API build, web typecheck, scoped lint and authentication client tests passed. Real Google provider and authenticated browser verification remain pending. Manual work: none now; verify Google sign-in and cancellation in the hosted environment before release, without sharing credentials. This does not block the next numbered step.

## Compact price rounding — 2026-11-02

Compact property prices now round to at most two decimal places, with an approximation marker when rounding changes the amount. Currency conversions avoid duplicate markers; stored amounts remain exact. Price tests, web typecheck and scoped lint checked. Manual work: none.

## Compact property prices — 2026-11-02

Property price displays use exact lakh/crore notation for INR and thousand/million/billion/trillion for USD, EUR, GBP and AED, including ranges and converted amounts. Builder and admin previews use the same formatter; entered and stored amounts are unchanged. Values below the smallest scale and unstructured legacy price text remain as supplied. Scoped price tests, web typecheck and lint checked; browser rendering remains pending. Manual work: none.

## Custom amenity entry — 2026-11-02

Replaced the other-amenities textarea with an Add input and removable items, including duplicate checks and Enter-key support. Drafts retain any unadded text; continuing asks the user to add it. Scoped web typecheck and lint checked; browser review remains pending. Manual work: none.

## Listing amenities input — 2026-11-02

Renamed the property form's Features field to Amenities and added selectable common options plus free-text custom amenities. Existing feature values and drafts continue to use the same shared listing field and canonicalization. Scoped web typecheck and lint checked; browser review remains pending. Manual work: none.

## Security navigation removed — 2026-11-02

Removed Security from admin workspace navigation and profile shortcuts. The security setup route remains because the existing admin MFA gate redirects accounts there when enrollment is required. Authentication and authorization enforcement remain intact. Scoped web typecheck and lint checked. Manual work: none.

## Runtime configuration UI removed — 2026-11-02

Removed the Runtime configuration panel from admin settings and its unused frontend component. The underlying diagnostics endpoint remains available to authorized operators. Scoped web typecheck and lint checked. Manual work: none.

## Configured plan layout correction — 2026-11-02

Corrected the plan card layout after the earlier shared flex rule placed the name and metrics side by side. The plan heading, metrics and actions now occupy separate rows. Scoped formatting and whitespace checks passed; browser rendering remains to be verified. Manual work: none.

## Configured plans UI — 2026-11-02

Redesigned the admin configured plans section with separate plan name, actual active status, price, listing allowance, duration, and grouped actions. No plan records or behavior changed. Scoped web typecheck and lint checked; authenticated browser review remains pending. Manual work: none.

## Admin property preview — 2026-11-02

Added listing previews with authenticated media to admin active, new and moderation request views. Active listings also link to the public detail page; proposed edits retain their existing separate change and media review. Scoped web typecheck and lint checked; authenticated browser review remains pending. Manual work: none.

## Viewing reminder login timing — 2026-11-02

Fixed a sign-in timing race by preparing the viewing reminder before publishing the authenticated session to subscribers. Password and OAuth login both use this ordering. Added an authentication client regression test; authenticated browser verification remains pending. Manual work: none.

## Unfinished viewing request reminder — 2026-11-02

The builder login reminder now counts both To contact and Contacted requests, excluding Finished. It appears after each password or OAuth login when unfinished requests exist. Scoped web typecheck and lint checked; authenticated browser verification remains pending. Manual work: none.

## Builder viewing request reminder — 2026-11-02

Added an in-app reminder after builder password or OAuth sign-in when viewing requests remain in the To contact status. The dialog shows the count and links to the existing requests page; it does not create a notification record or send a message. A session-scoped marker prevents repeated reminders on ordinary navigation and is retained for retry if the request fails. Authenticated browser verification remains pending; no provider or deployment changes. Manual work: none.

## Inventory navigation removed — 2026-11-02

Removed Organizations & inventory links from the workspace navigation, account menu and profile shortcuts. Existing inventory records, routes and draft backend remain intact. Scoped web typecheck and lint checked. Manual work: none.

## Simplify listing submission — 2026-11-02

Removed the organization and inventory selectors and their inventory lookup from the submit form at the user's request. Existing links on listings and saved drafts are retained on submission; draft management remains available. Scoped web typecheck and lint checked. Manual work: none.

## Organization and inventory selectors — 2026-11-02

Restored optional organization and asset/development selectors in the property wizard, including saved draft and edit support. The backend continues to verify access and ownership. Scoped typecheck and lint checked; authenticated browser review remains pending. Manual work: none.

## Listing drafts restored — 2026-11-02

Restored save, resume and confirmed deletion of owner-scoped listing drafts in the property wizard, using the existing versioned backend. Text fields and specifications are saved; files must be reselected after resuming. Existing draft records remain available by create/edit context. No hosted data or deployment changes. Manual work: none. Authenticated browser and hosted provider checks remain release checks and do not block the next numbered step.

## Pending listing preview — 2026-11-02

Pending listing cards now open an owner-only preview with saved details, price and authenticated media. Available listing cards continue to open the public detail page. Scoped web typecheck and lint checked; authenticated browser rendering remains unverified. Manual work: none.

## Available listing navigation — 2026-11-02

Available listings in the builder profile link to their public property detail page through the listing card and keyboard-accessible title. Management buttons remain separate. Scoped web typecheck and lint passed. Manual work: none.

## My listings redesign — 2026-11-02

Redesigned builder profile listing rows with owned property photo previews, a compact property type and location hierarchy, status, and grouped existing actions. Responsive rows stack actions beneath the property summary. TypeScript and scoped lint checked; authenticated browser rendering remains unverified. Manual work: none.

## Required listing fields — 2026-11-02

The listing wizard highlights missing required fields and shows field-specific messages after Continue or Submit. City selection, postal code, property type, gallery image and media rights receive guidance; empty bedroom or bathroom values no longer pass as zero. Web typecheck and scoped lint were run. Manual work: none.

## Submit a property workflow replacement — 2026-11-02

At the user's explicit direction, replaced the prior shared authoring form with a five-stage property, location, price, gallery and review workflow. The old draft manager, organization/asset selectors and expanded specification controls were removed from this screen; no stored records were deleted. The replacement retains builder-only access, allowance checks, owned media upload/metadata, shared price/property validation, pending creation, and proposed-edit submission. The shared contract and property persistence now accept absent coordinates as intended after the map lookup removal, while rejecting a half-coordinate pair. See `SUBMIT_PROPERTY_WORKFLOW.md` for the current requirements and UI specification. The immediately preceding presentation-only redesign note below is superseded.

Checks: contracts and API builds, web typecheck, scoped web/API lint, optimized web build, contract test (six passed), and the local database-backed property suite (18 passed, including coordinate-free creation). The first database attempt was blocked by sandbox local-socket access; the authorized local rerun passed. The first web build hit a generated-directory EPERM; its authorized local rerun passed. Rendered/authenticated browser flow, actual upload transport, and hosted behavior were not checked. Status: local implementation complete; visual and provider verification pending. No deployment or production data mutation. Manual work: none now. Before release, an authenticated builder must verify the real upload/submission and desktop/mobile layout; these are release checks, not a new numbered step.

## Submit a property form redesign — 2026-11-02

Rebuilt the builder listing form's presentation for `/sell` and the shared edit flow. The page now opens with an editorial introduction and direct preview/save actions, followed by linked section progress, clearer form panels, and a distinct submission review action. Existing drafts, organization linkage, property fields, structured pricing, canonical city selection, optional specifications, media management, allowance checks, validation, and moderation submission behavior remain in the shared form. No API, schema, inventory, or hosted data changed.

Web TypeScript, scoped ESLint, Prettier and Git whitespace checks passed. Rendered browser, authenticated submission, provider uploads, and hosted behavior were not checked in this pass. Status: local UI implementation complete; visual and end-to-end verification pending. Manual work: none now. An authenticated builder should review desktop/mobile rendering and the real upload/submit path before release; this does not block the next numbered step.

## Real-world development research and media package — 2026-10-25

Prepared `data/research/2026-10-25/` for the user's request for real inventory data, media and insertion instructions. It contains 300 development-level research candidates across the requested eight-country split (India 100 plus 200 international), 23 exact-name/site developer research groups and 93 reported location labels. These are not claimed accounts or complete available-unit listings. Retained missing facts and source links; independently recaptured source pages exposed three incorrect candidate cities, corrected from the official developer portfolios. Additional Prestige source display fields retain total project land area separately from unit area. Independent name-presence checks cover 213 candidates; 87 still require source checks, and matching names do not verify every other field. Provider rate limits and a source host returning 502 left retrieval gaps. Current price/availability/ownership and complete unit facts remain unverified.

The media catalogue contains 201 development image references and two explicitly associated Mirvac/Vimeo project video references, all permission-required. A separate Pexels manifest and downloader provide four illustrative photos and three illustrative MP4 videos, with source/credit/license information, byte-signature checks, file sizes and hashes. Those assets are unrelated to researched projects and are not assigned as real listing media. Large files and raw retrieval evidence remain ignored under `.artifacts/research-2026-10-25/`.

Generated JSON/CSV files, a coverage policy for all 35 application tables, and idempotent SQL that only populates five private research tables in `luxora_research_20261025`. The import enables RLS and revokes public/anon/authenticated access. It makes no writes to application/auth/storage tables and does not make listings visible on the website. A guarded local PostgreSQL validation applied the SQL twice inside one transaction, confirmed counts (23 developers, 93 locations, 300 candidates, 203 media references, seven illustrations), duplicate prevention, all five tables' RLS and restricted schema access, then rolled back and verified the prior schema state was restored. Initial sandbox socket EACCES was rerun with the required permission and passed. No production SQL, Storage upload, deployment, commit or push was performed. Existing functional parity statuses are unchanged.

Status: review dataset/media package complete; production inventory preparation partial. Manual work now: review source-check/missing-field flags and, if desired, run the supplied private research SQL in the intended Supabase project using the README. Before public listings: obtain authorized ownership/media, complete and verify actual unit facts and availability, match canonical cities, and submit through normal authoring/moderation. These remain publication gates. No real users, customer activity, payment evidence, plans, consent, testimonials or legal copy were invented.

## Commit and pull request checkpoint — 2026-10-25

User authorized committing all current work, pushing the branch and opening a pull request to main. The change set includes prior unpushed inventory/security/advisor/UI work and current request tracking, canonical locations, newsletter lifecycle/campaigns, plan editor/UI and complete environment examples. Real .env, .env.local and .env.temp files remain ignored; a static credential-pattern scan of the 247 candidate changed files found no matches, and example templates contain no active secret values. Rewrote newsletter subject control-character validation using equivalent character-code checks to satisfy lint; formatted the seven files flagged by the scoped formatting check.

Validation: pnpm build passed for contracts, API and optimized Next.js output; pnpm lint passed; pnpm test passed 48 tests (23 API/security/chat/hosted-target and 25 shared/client checks); formatting check passed for changed supported files. Initial sandbox-only socket and generated-directory permission failures were rerun successfully with the required access. These checks do not establish hosted provider delivery or real payment behavior. The remote main/branch owner commits must be retained when preparing the PR. Manual release work later: owner reviews/merges the PR, confirms/applies pending migrations 0016–0028 against the actual hosted migration journal through the guarded process, imports canonical location data where needed, and verifies deployments/provider integrations. No production data mutation or merge is authorized by this checkpoint.

## Complete frontend/backend environment examples — 2026-10-25

Updated apps/api/.env.example and apps/web/.env.example, added a .env.production.example to each app, and documented setup in docs/ENVIRONMENT_SETUP.md. Examples cover all API/web environment schema settings, grouped by feature, with placeholders for private values, the existing hosted URLs, same-origin hosted Google callback, Supabase media/TLS requirements, Groq/Ollama choices, live-rate override behavior and admin-managed commercial values. Geoapify guidance now matches homepage lookup instead of the removed listing geocoding workflow. Hosted examples keep Razorpay in test mode and use the Resend demo sender, explicitly restricted to the account mailbox. Git ignore rules now allow example templates while retaining real env-file exclusions.

Static template coverage and schema validation passed for all four examples. Hosted required placeholders were supplied only with synthetic in-memory values for validation; no real environment files were read or changed, provider calls made, migrations applied or deployments run. Status: complete. Manual work now: replace/uncomment needed placeholders and import the appropriate frontend/backend hosted settings before deployment; those block use of the corresponding provider features. Existing secrets must be preserved unless intentionally rotated, and previously exposed credentials replaced. Hosted migration/release checks remain separate.

## Listing city search across countries — 2026-10-25

Removed the previous country constraint from the listing form CityPicker. After choosing New York, typing Bhimavaram now queries the global city directory rather than only United States cities. Selecting a suggestion continues to replace both city identity and country through the existing handler. Existing country values remain until a new city is selected. Manual work: none.

## Plan editor rejects copied database ID — 2026-10-25

Fixed Edit plan initialization to copy only name, price, currency, propertyLimit, durationDays and active. Spreading the complete Plan object had retained id in runtime form state; the strict PlanCreateSchema then rejected every save before the API call. Database ID remains only in the PATCH URL. No plan records or commercial settings were changed. Manual work: none.

## Plans supporting-text contrast correction — 2026-10-25

Corrected four subscription CSS declarations to use --muted-foreground for text. The previous --muted token is a light background color, which made the introduction, access labels, allowance/expiry, checkout label and plan duration nearly invisible in the user's screenshot. Scope is the subscription stylesheet only. Static token audit and whitespace check passed; browser rendering was not reverified. Manual work: none.

## Listing plans UI — 2026-10-25

Redesigned /subscription with a bounded responsive pricing grid, clear price/duration hierarchy, listing allowance details, current-plan indicator, profile link and compact payment-verification guidance. Current access uses the existing profile entitlement response. Inactive plans are defensively excluded, and zero-slot plans cannot start checkout. No plan names, prices, allowances or records were changed. The existing active-plan API already filters inactive rows; an inactive label in a plan name does not establish its stored active flag. TypeScript and scoped ESLint passed; formatting completed. Live checkout and rendered browser review were not performed. Manual work: configure real commercial plans in admin settings before selling; this blocks paid release, not local UI review.

## Newsletter confirmation dialog — 2026-10-25

Replaced the newsletter campaign browser confirm popup with the shared Radix dialog, showing the subject, confirmed recipient count, Cancel and Send update. Opening the dialog captures validated content; only explicit confirmation dispatches it. Cancel receives initial focus; existing dialog keyboard, focus restoration and backdrop behavior apply. Corrected singular subscriber wording on the send button. Manual work: none. Real campaign delivery is not exercised by this UI change.

## Remove newsletter test-email UI — 2026-10-25

Removed the admin newsletter test-email button, its unused client handler/import and preview guidance at the user's request. The campaign composer keeps its field length hints and explicit send confirmation. Manual work: none.

## Newsletter send request content type — 2026-10-25

Fixed both admin test-email and campaign POST callers to send Content-Type: application/json. The shared auth request helper preserves supplied headers but does not infer JSON content type; without it these JSON strings are posted as text and fail API body validation before dispatch. Read-only local inspection found one confirmed subscriber and no campaign records. Resend accepted a diagnostic batch addressed only to its simulated delivered@resend.dev recipient; this does not prove real inbox delivery. Real subscriber delivery still needs a manual retry after the frontend fix. No campaign or subscriber records were changed by diagnostics. Manual work now: reload the admin newsletter page and retry the test email, then explicitly confirm a campaign send if intended.

## Newsletter campaign field guidance — 2026-10-25

Added visible subject and message length guidance to the admin newsletter composer using the shared accessible field hints. The subject also has a native minimum length of 3, matching the existing shared contract; the message retains its existing minimum of 10. Sending behavior and validation limits are unchanged. Manual work: none.

## Newsletter confirmation and campaign workflow — 2026-10-25

Implemented the user-authorized subscriber lifecycle. Newsletter signup now creates/retains a pending record and sends a 24-hour signed confirmation email through the existing Resend integration. Confirmation links require an explicit button click; confirmed subscribers can unsubscribe from a preference page or RFC one-click endpoint. The admin workspace now has a paginated/searchable subscriber list, audience counts, confirmed-address CSV export, a test-email-to-admin action, and an explicitly confirmed campaign composer/history. Campaigns only target active confirmed records, are capped at 500 recipients, are sent in batches of 100, include visible and one-click unsubscribe headers/links, and record partial provider failures without automatic retry. Admin campaign sends are idempotent to avoid duplicate sends on retried requests. Existing newsletter rows migrate to pending and are not silently added to a mailing audience.

Added Drizzle migrations 0026–0028 and applied them only to the guarded `luxora_estates_local` database. The read-only verifier passed and reports 29 applied migrations and the newsletter campaign table; no hosted DB, Vercel or Render changes. Contracts/API builds, web typecheck, API/web lint, optimized web build and Drizzle generation passed. No tests were added or run; real Resend delivery was not exercised. Status: local implementation complete; end-to-end delivery and admin interaction are partial pending manual provider setup/review.

Follow-up: fixed the admin/newsletter and unsubscribe callers to match the API controller's `/api/v1/admin/newsletter/...` and `/api/v1/newsletter/...` routes. The extra `/public-forms` path segment caused the displayed `Resource not found` errors. API build, web typecheck and web lint passed after the route correction.

Manual work: configure/verify a Resend sending domain and set `RESEND_API_KEY`, `EMAIL_FROM`, and the production `FRONTEND_URL` on the Render API; apply migrations 0026–0027 to Supabase through the authorized release process; redeploy API and web. These block production use, not local code review. Review final privacy/consent wording for the target countries before sending live campaigns. The local migration is already applied.

## Align fields with helper text — 2026-10-25

Fixed the two form-grid alignment issues shown: City/Country fields no longer stretch their internal label/input tracks to match the city helper text, and catalog advanced filters align labels and controls at the top instead of bottom-aligning fields with amenity guidance. Updated shared form-grid CSS. Whitespace and web type checks plus targeted lint passed. No behavior or data changes. Manual work: none.

## Remove map lookup and radius controls — 2026-10-25

At the user's direction, removed the listing-form map lookup/review step and the catalog nearby-location/radius filter controls. New listings can submit without a Geoapify request; existing coordinates are retained only when editing an unchanged address, and changed-address coordinates are omitted instead of becoming stale. Catalog browsing continues through city/country and text search. Homepage browser-location discovery remains a separate existing flow. Updated the location runbook. Formatting, lint, web typecheck and whitespace checks passed. No listing, account or hosted data changed. Manual work: none.

## Explain map and nearby-search controls — 2026-10-25

Clarified the two distinct location workflows in the UI. Listing authors now see an optional address check explained as a way to help buyers locate the listing; after lookup they can open the map and check the pin. Catalog filters now explain how to search near a typed place or current location, set the radius and apply filters. Renamed the controls and distance label in plain language; behavior and data handling are unchanged. Formatting, scoped lint and web typecheck passed. No account, listing or location data changed. Manual work: none.

## Catalog city search ignores the previous country filter — 2026-10-25

Removed the active country constraint from both catalog city pickers. City suggestions now search globally, so a user can move from United States to Hyderabad without clearing filters first; selecting a city updates the country to the selected city’s country. The country filter still applies to results until a new city is selected. Web typecheck, scoped ESLint and formatting passed. No data changed. Manual work: none.

## Catalog quick search accepts property titles — 2026-10-25

The catalog’s location autocomplete now explains that unmatched text can be searched, and the Search action sends it as a bounded public `q` query. The public property search matches title, city and country while keeping an explicitly selected country constraint; selecting a city/country suggestion clears the free-text query. Query state is preserved in the URL and active-filter summary. Added an integration case for title and city results. Contracts/API builds, web typecheck, scoped lint, whitespace check and all seven location integration checks passed. No inventory or hosted data changed. Manual work: none; hosted rollout follows the release process.

## Country names in catalog autocomplete — 2026-10-25

Fixed the city-only autocomplete empty state for country searches such as “India.” Added bounded `GET /locations/countries?q=` directory results alongside cities, keyboard/mouse selection, and catalog behavior that filters by country with no city constraint. Added API and directory documentation and a fixture assertion. Contracts build, API build and web typecheck passed. Database-backed location integration test was attempted but local sandbox networking denied PostgreSQL access (EACCES); it requires the approved local DB test run to complete. No inventory or hosted data was changed. Manual work: none; hosted rollout requires the normal release process.

## Property-inclusive application copy — 2026-10-24

Replaced residential-only marketplace wording with properties/listings across the hero/search/featured/statistics/newsletter sections, catalog heading/empty state, agency directory, signup/auth/profile, favorites errors/accessibility labels, chatbot composer, footer and SEO/social metadata. The advisor now asks what kind of property the user wants rather than where they want to live. Home remains the navigation destination; internal home identifiers and NLP support for user-entered homes/houses remain unchanged. No property types or business behavior were changed. Twelve web files updated. Source audit found no remaining generic home-search/saved-homes wording in runtime UI; formatting, targeted ESLint and web typecheck passed. No full rendered-page review or data/deployment changes. Manual work: none.

## Preserve alignment with natural sticky contact card — 2026-10-24

Combined the user's alignment and scrolling requirements: the contact card retains natural content height and sticky desktop positioning; ResizeObserver matches the desktop image stage to the contact card instead of stretching the card. Width, font and content-size changes resynchronize the image; stacked layouts ignore that height and retain their bounded gallery size. Changed property-detail-page.tsx and property-detail.css. Web typecheck passed; targeted lint and formatting checked. No business-data changes. Manual work: none.

## Restore previous contact-card behavior — 2026-10-24

User rejected the stretched matching-height contact card. Restored its natural content height and desktop sticky behavior, with an independently bounded image height. Narrow screens retain a static stacked contact panel. This supersedes the preceding gallery/contact alignment change. Only property-detail.css changed; formatting and whitespace checks passed. No data changes. Manual work: none.

## Property gallery/contact alignment — 2026-10-24

Gallery and contact panel now share the first desktop grid row and stretch to matching top/bottom edges. The row grows with contact content; the image fills its allotted height without distortion. Contact panel no longer spans the details row or sticks independently. Narrow layouts retain separate natural-height stacked panels. Changed property-detail.css. Prettier and whitespace checks passed; in-app preview at 1265px visually confirmed matching bottom edges above facts. No business-data changes. Manual work: none.

## Image-only gallery navigation — 2026-10-24

Removed the thumbnail/count/Open gallery row at the user's request. Previous/Next controls now overlay the main image, keyboard arrows browse media, and clicking a photo opens the existing full-size dialog. Captions remain as image overlays to preserve illustrative-media disclosure and attribution. Media count remains available to assistive technology. Removed the facts strip bottom border so it no longer doubles with the following section divider. Changed property-detail-page.tsx and property-detail.css; obsolete rail/thumbnail styles removed. Web typecheck, lint and formatting passed. Browser preview verified Previous/Next changes and image-error fallback at 1265px. No data writes. Manual work: none.

## Property detail gallery density correction — 2026-10-24

Addressed the user's screenshot of an oversized image, scattered gallery controls and tall facts box. Main gallery height is now bounded (260–440px), with thumbnails and count/Open gallery action grouped into one footer row; captions follow that row. Facts now use compact icon/value/label groups with subtle separators; the property-type fallback also has an icon. Narrow-screen facts remain readable in columns. Changed property-detail-page.tsx and property-detail.css. Formatting, targeted lint and web typecheck passed. In-app preview at 819px visually verified the shorter gallery/grouped rail and compact facts. Wide/mobile device review remains partial; no data, enquiry or favorite writes. Manual work: none.

## Property detail page redesign — 2026-10-24

Reorganized the detail page with a clear breadcrumb/title/address header and compact Save/Share/Print tools; a large gallery; a sticky desktop price/builder/viewing panel; then readable facts, description, amenities, labeled specifications and location sections. Narrow layouts put the gallery before the contact panel and detail sections in DOM order. New isolated `property-detail.css` avoids legacy page overrides. Main image/video and thumbnail failure states, gallery arrow-key navigation and full-image lightbox remain available. Gallery/viewing dialogs now explicitly restore focus to their triggers. Updated dates use a stable readable UTC format. Main-load retry added; related-listing loading/failure is distinguished from an empty collection. Existing API, favorite, share, print, enquiry and contact flows retained.

Changed property-detail-page.tsx, enquiry-dialog.tsx and globals.css; added property-detail.css and development-only `/internal/property-preview` with explicitly fictional data/illustrative media. Web typecheck and targeted lint passed. In-app browser at 819px reviewed the split and final stacked layouts, image failure, gallery open/arrow navigation/Escape/focus return, and viewing dialog open/Escape/focus return. No enquiry was submitted. Live API data, provider contact/share, video playback, print output and full representative-device coverage remain unverified. No account/inventory/database/deployment changes. Manual work: none for this implementation.

## Property card redesign — 2026-10-24

Rebuilt the shared PropertyCards presentation with dedicated `listing-card` classes and `app/property-cards.css`, isolating it from conflicting legacy page overrides. Home, catalog, agency inventories and related listings now share a 3:2 image, type chip, price-first hierarchy, two-line title, location/facts icons, builder/view footer and three/two/one-column grid. Loading grids use the same breakpoints. Save uses the installed shadcn Button in a compact icon variant with existing authentication/favorite logic. Shared PropertyImage now detects image failures that occurred before hydration, retaining its existing error handler. Development-only card fixtures cover illustrative imagery, no image, failed image, contact price, range price and long titles; no example data is persisted.

Files: property-cards.tsx, favorites.tsx, property-image.tsx, home-discovery.tsx, property-catalog.tsx, design-preview.tsx, globals.css and new property-cards.css. Browser review at 819px verified two-column alignment, price/title/fact/footer treatment, failed-image fallback and Save-to-property keyboard order. Screenshot: `.artifacts/cards/redesign-preview.png`. The live catalog API returned Failed to fetch, so real-data cross-page browsing and full mobile/desktop viewport coverage remain unverified. Formatting, web TypeScript and targeted lint results are recorded with delivery. No account, favorite or inventory writes/deployment. Manual work: none for this implementation.

## Admin moderation pager refinement — 2026-10-24

Moved moderation pagination from above the search/results to the bottom of the selected queue. Replaced the stretched Previous/Page/Next row with a compact bordered footer: range and total on the left, page count and adjacent controls on the right. Active/new queue labels are specific; review requests use the available has-more state. Changed `apps/web/src/app/admin/properties/page.tsx` and `globals.css`.

Prettier, targeted ESLint and web typecheck completed without reported errors. Browser visual verification was not performed. No moderation action or listing data was changed. Manual work: none.

## Admin moderation queue layout — 2026-10-24

Moved moderation pagination below the queue tabs so it follows the selected queue instead of appearing between the page introduction and tabs. Controls are hidden when a queue fits on one page, labeled by queue, and show totals for active/new listing tabs; tab badges now use full counts instead of only the current 25-row page. Reduced pager spacing. Changed `apps/web/src/app/admin/properties/page.tsx` and `globals.css`.

Prettier, targeted ESLint and web typecheck passed. The updated layout was not visually checked in a browser. No moderation action or listing data was changed. Manual work: none.

## Admin moderation decision-reason flow — 2026-10-24

Removed the always-visible, oversized review-reason textarea from `/admin/properties`. Each moderation action now opens a focused confirmation dialog naming the listing and the action. Approvals/rejections that accept reviewer notes show an optional reason field with audit-recording guidance and 3–1000 character validation; direct removal omits the field because its API does not accept or persist a reviewer reason. The dialog submits the decision and reason together, prevents duplicate submission while busy, and keeps the dialog open on request failure. Changed `apps/web/src/app/admin/properties/page.tsx` and scoped styles in `globals.css`.

Prettier, targeted ESLint and web typecheck completed without reported errors. The action dialogs were not exercised against a running API, and no moderation action or listing data was changed. Manual work: none.

## Agency directory and property pagination — 2026-10-24

Added server-side pagination to the agency directory and each builder profile’s approved-property collection. Both surfaces show nine records per page, totals, range and previous/next controls; company/person search is server-side and resets to page one. The APIs retain their existing unpaginated array responses for home/other callers while accepting optional page/limit queries; stable newest-first ordering and total counts are used. Added shared public-builder pagination contracts and controls, responsive spacing and focus restoration for page changes. Changed `packages/contracts/src/profile.ts`, users/properties API controllers and services, web discovery client, agency directory/profile components, `pagination-controls.tsx` and `globals.css`.

Formatting and targeted ESLint passed; contract build and web typecheck passed. API typecheck is blocked by an unrelated compile error in `apps/api/src/chat/chat.service.ts:184` (details object missing `matches`); no pagination-related type errors were reported. Live browser flows and real database pagination were not exercised. No account/listing/database writes, deployment or commit. Manual work: none.

## Agency directory/profile review — 2026-10-24

Directory uses the shared search input, live profile count, clear-search/no-match feedback, loading cards and retry action. Three-column wide-screen cards reduce to two/one, with consistent typography/spacing, profile image or initials, bounded biographies and explicit profile action. Public profile photos reuse the existing Avatar primitive through public-builder-avatar.tsx; no logo/verification claims invented. Profile header/contact/listing spacing and responsive grids updated. Profile and listings now fetch independently, so a failed inventory read no longer hides the profile, and each failed section has its own retry.

Changed agency-directory.tsx, agency-profile-page.tsx, new public-builder-avatar.tsx and globals.css. Initial TypeScript/targeted lint passed; final checks repeated for semantic markup/empty-company fixes. Native Brave verified the updated directory at narrow desktop width (three returned records, readable search/count/cards and existing photo rendering). Click-through/live search, profile rendering and simulated failure paths were not exercised due ongoing user browser activity. No contact, account or data mutations/deployment. Manual work: none.

## Compact property toolbar / three columns — 2026-10-24

Latest user direction supersedes the expanded top filter panel and four-column layout. Properties now shows a compact city search, Filter button and Sort menu above results. Full criteria open in a dialog (drawer on mobile); Apply updates results and closes it, and reopening starts with applied values. Sorting applies immediately. City search uses the existing city filter and clears conflicting coordinate proximity. Desktop results show three cards, narrowing to two/one. Page title spacing reduced to bring inventory into view. Changed property-catalog.tsx and globals.css. Final TypeScript/lint checks recorded with delivery; no live viewport verification in this revision. No data/deployment changes. Manual work: none.

## Top filters / four-column properties — 2026-10-24

User requested filters above results and four properties per row. Catalog now uses a full-width top filter panel with common fields aligned in rows; location and additional filters expand below. Removed the desktop sidebar's sticky height/inner scrolling. Wide results show four cards, reducing to three, two and one at narrower widths. Mobile retains the existing filter dialog and all criteria/actions. Card image proportions and content spacing are sized for four columns. Changed property-catalog.tsx and globals.css. Typecheck and targeted lint passed; live viewport verification not performed in this revision. Manual work: none. No data/deployment changes.

## Prevent accidental numeric wheel changes — 2026-10-24

Shared shadcn Input now blurs a focused number field on wheel before native stepping, without cancelling the wheel event, so page/dialog scrolling continues. Global numeric spinner arrows are hidden for a cleaner control. Typing, focused ArrowUp/ArrowDown, min/max/step, required validation and numeric mobile input behavior are retained. Source audit found all current numeric fields use the shared input, covering catalog budgets/areas/counts, listing fields, inventory and admin settings. Typecheck and targeted lint passed. Live browser wheel behavior was not exercised in this revision. No data or deployment changes. Manual work: none.

## Site-wide dropdown consistency — 2026-10-24

Replaced the visible browser-native selector adapter with a shared Radix Select surface, retaining a visually hidden native select for real names/values, required validation, disabled state and FormData. Controlled selection dispatches its existing select change event; uncontrolled values and form reset stay synchronized. Shared CSS now aligns select and account/currency-menu surfaces, 14px type, 42–44px options, borders/radius, hover/selected/focus/disabled states and collision-aware bounded menus. No new dependency. Official reference checked: https://www.radix-ui.com/primitives/docs/components/select.

All existing Select/NativeSelect consumers (catalog, listing, inventory, admin plans, lifecycle, appointments, area and media controls, currency) receive the shared implementation. Removed the remaining raw currency branch and home/listing datalists. A shared property-type control preserves custom text through Other property type. Removed the one-off catalog dropdown styling. Added a development-only form fixture at /internal/design-system for required, disabled, FormData and reset review.

Four server-rendered form-contract tests passed (named/required/default selection, controlled empty selection, disabled control, wrapped options). Web typecheck and targeted lint passed during implementation; final repeat recorded with delivery. These tests do not prove hydrated event propagation, keyboard, reset or nested-dialog integration; live native review was interrupted by user activity, so that acceptance remains unverified. No account/listing/settings/data mutation or deployment. Manual work: none for implementation; no keys or configuration required.

## Property-type dropdown correction — 2026-10-24

User screenshot exposed the browser-controlled dark datalist popup. Catalog property type now uses the existing shadcn/Radix radio dropdown, with trigger-width light surface, bounded scroll, selected checkmark and matching text/spacing. Any type and unknown selected types remain represented; an optional custom-type field preserves free-text filtering. Existing Apply filters behavior retained. Typecheck and targeted lint passed for the dropdown implementation; final custom-field lint repeated. No data mutation/deployment. Manual work: none.

## Property results/details correction — 2026-10-24

Reviewed catalog, shared cards and detail/gallery source. Catalog now keeps editable fields separate from applied URL state (removed automatic URL replacement while typing), restores page on Back/Forward, writes pagination to URLs, focuses the results heading on page changes and offers explicit retry. Applying/clearing identical filters also triggers a fresh search rather than leaving loading stuck. Supported type suggestions remain available even with zero results; selected city/country remain represented before option loading. Extra filters are grouped, applied criteria are visible and currency-specific budget validation copy is corrected.

Results/cards/detail typography, spacing, responsive grids and action groups updated. Shared property images expose an unavailable-photo fallback rather than broken image UI; video covers are identified without presenting them as photographs. Detail shows approximate address wording when requested, adds gallery position and one-item navigation states, and resets previous-property related/share/dialog state. Fullscreen gallery gets keyboard focus and does not steal video arrow controls. Existing listing authorization, pricing and inquiry APIs unchanged.

Files: property-catalog.tsx, property-detail-page.tsx, property-cards.tsx, new property-image.tsx and globals.css. Typecheck and targeted lint passed during implementation; final repeat recorded with delivery. Native browser observation was repeatedly interrupted by foreground/user activity; updated property results/detail rendered layouts, filter/pagination/gallery flows and phone coverage are not claimed verified in this revision. No inquiry, favorite, account or database mutation/deployment. Implementation complete locally; live UI acceptance remains partial. Manual work: none for implementation.

## Homepage/header/footer review — 2026-10-24

Reviewed current signed-in home content and source. Removed the duplicate footer newsletter on home while preserving its dedicated home section and footer newsletter on other public pages. Clarified newsletter storage/future-interest copy and added Privacy policy access. Increased header/link/currency readability and touch sizes, improved footer grouping/spacing and reserved room below legal links for the advisor. Desktop header now switches at 1100 px to avoid the expanded navigation crowding at tablet widths; an open mobile sheet closes when entering desktop width. Restored mobile home advisor access. Home search offers supported property-type suggestions, uses client navigation and preserves user-entered location fields if geolocation completes later. Result-location copy now reflects actual nearby/city/global fallback scope; builder statistic says profiles, not companies.

Files: home-discovery.tsx, site-shell.tsx, newsletter-form.tsx and globals.css. Web typecheck and targeted lint passed during implementation. Native Brave inspection confirmed the original duplicate newsletter/low footer spacing and updated accessible page content with one home newsletter, privacy link and corrected location/stat copy. Full phone, menu interaction and newsletter submission were not exercised in this revision; no newsletter/account writes, inventory edits or deployment. Manual work: none for local UI review. Provider email delivery remains outside this UI change; no delivery capability is claimed.

## Listing header and draft management — 2026-10-24

Replaced the oversized scattered listing header with a compact grouped toolbar, single route title and conditional status message. Added a saved-draft panel with explicit Resume/Delete actions and deletion confirmation using the existing owner-authorized DELETE endpoint. Deletion removes only the saved copy, retains current page fields and clears the removed active draft ID/version so a later save creates a new draft. Draft operations expose busy state and cannot overlap form submission. Edit-listing drafts are scoped to the current property. Files: property-form.tsx, sell/page.tsx and globals.css. Typecheck and targeted lint passed; updated toolbar, compact spacing and saved-draft controls visually observed in signed-in Brave at narrow desktop width. Actual deletion was not executed against the user's draft. No account/listing mutation or deployment. Manual work: none for implementation; deleting an unwanted draft is now available via Choose a draft → Delete draft → confirmation.

## Builder profile and inventory review/correction — 2026-10-24

Reviewed signed-in Brave builder profile and inventory plus the source for all six inventory forms, profile editing and listing status/history. Builder profile now shares the professional workspace/navigation, sans-serif type, readable labels/actions, compact allowance card and non-stretched side cards. Removed consumer newsletter/footer/advisor from builder work routes. Inventory has a specific page title, styled creation card, readable record groups and collapsible technical references, responsive layout, loading/retry feedback and prerequisite guidance. Changing record type/parent clears stale dependent form controls. Successful saves are distinguished from a failed subsequent refresh to avoid suggesting duplicate creation. Profile editing now uses native form validation, prevents saving during photo upload and discloses immediate photo persistence. Removal now uses an accessible dialog; cancelling the old optional-reason prompt previously could still send the request. History now exposes loading/non-OK errors rather than silently implying no changes. Saved listings DOM order follows the professional visual layout.

Files: site-shell.tsx, profile/page.tsx, inventory/page.tsx, inventory-workspace.tsx, listing-lifecycle.tsx and globals.css. Final web typecheck, targeted lint and git diff whitespace check passed, including the DOM-order adjustment. Actual Brave verified desktop professional profile, narrow and desktop inventory, organization/development selection, empty inventory and prerequisite-disabled save. Native screen interaction was repeatedly interrupted by user window activity; full phone/keyboard, all six rendered form paths and mutation workflows are not claimed tested. No account, inventory or listing writes, schema changes, deployment or commit. UI implementation complete locally; exhaustive end-to-end verification remains partial. Manual work: none now; creating actual business inventory is user content entry, not a prerequisite for reviewing this UI.

## Plan settings forms — 2026-10-24

Replaced sequential browser prompts with an accessible existing Radix dialog for Edit plan. Create/edit share the same fields, styled shadcn native currency selector, contract validation, helper copy, responsive grid, loading/disabled actions and success feedback. Configured-plan actions now have explicit spacing. Changed settings/page.tsx and scoped globals.css. Web typecheck and targeted ESLint passed. Native Brave inspection verified the new add form and caught/fixed field alignment and hint contrast. The local API was unavailable during this check, so existing-plan dialog/save integration was not exercised; no plan data was changed. Manual work: none for implementation; local API must be running for an end-to-end save check. No deployment.

## Administration UI completion — 2026-10-24

Completed the requested dashboard/admin-profile correction in `apps/web/src/app/admin/page.tsx`, `profile/page.tsx`, `globals.css` and `components/site-shell.tsx`. Administration now has consistent sans-serif typography, compact cards, selected navigation, Overview-first navigation and a My profile entry. Dashboard count cards and the portfolio summary are easier to scan; the exact asking value remains visible and explicitly is not revenue. Admin profiles use the same workspace, the Administrator label and management/security shortcuts. Profile editing uses a compact form without stretching its adjacent shortcut card. Consumer newsletter/footer and floating advisor are omitted on administration surfaces. Existing authorization and account data behavior are preserved.

Checks: web TypeScript and targeted ESLint passed; API readiness returned ready. Actual signed-in Brave inspection verified the loaded dashboard, profile, edit layout and cancellation without saving at desktop size. Narrow-window settings layout was visually inspected at approximately 771 px. Full phone, keyboard and assistive-technology coverage was not executed in this revision. No account/settings/database mutations, commit, push or deployment. Status: implementation complete locally. Manual work: none now; hosted publication remains a separately authorized release action.

## Signed-in Brave admin UI review — 2026-10-23

Used the Computer Use skill to inspect the user's existing Brave administration/settings, dashboard, profile and profile edit screens. Confirmed role-inappropriate private-buyer profile copy, inconsistent shell/typography, weak selected navigation, oversized dashboard spacing, difficult-to-scan portfolio value, stretched edit-side card, overlapping advisor launcher and consumer footer distractions. Findings and proposed correction are recorded in `ADMIN_PROFILE_UX_REVIEW.md`. Read-only review; edit was cancelled without saving. No source redesign, account, settings or database changes. Mobile/keyboard review remains unperformed. Manual work: none.

## Next.js security patch — 2026-10-23

Responded to the development-overlay security warning. Ran `next upgrade --agent=security`; its tooling preparation stalled after a restricted-network attempt failed, so stopped the task-owned upgrader and applied the verified current stable patch directly: Next.js 16.4.0 → 16.4.3. Official Next.js documentation and npm metadata confirmed the version. Before upgrade, production audit reported three Next.js advisories affecting <=16.4.0 (GHSA-2464-fhr4-w9xw, GHSA-p3m5-59mp-jv5r, GHSA-673q-mjm6-r5xr), patched from 16.4.1. After upgrade, `pnpm audit --prod --json` reported zero known vulnerabilities. This is an advisory scan, not proof the application has no security defects.

Updated `apps/web/package.json`, `pnpm-lock.yaml` and pnpm-generated exact-version release-age exceptions for Next.js/@next 16.4.3; no global release-age bypass, React upgrade or codemod. Frozen-lockfile installation, `next --version` (16.4.3), production webpack build including TypeScript/static generation and 18 targeted auth/chat/currency tests passed. Stopped the identified old local Next.js processes and restarted the patched development server. No secrets, database, commit, push or hosted deployment changes. Manual work: none for local use; publishing this security patch to the hosted site remains a later authorized release action.

## Navbar Home link — 2026-10-23

Added Home (`/`) before Properties and Agencies in the desktop navbar using the existing shared navigation entry. Mobile already includes Home. Targeted lint passed; local browser verified visibility and navigation from chat to home. No deployment. Manual work: none.

## Exact listing-title chatbot lookup — 2026-10-23

User transcript showed typing `[DEMO] Bengaluru Apartment 067` returned broad city/type results. Added case-insensitive exact-title lookup of publicly visible listings before general interpretation, including quoted `Show details for` phrasing. A unique match opens its recorded details, clears unrelated previous filters and establishes numbered follow-up context; duplicate titles ask for clarification. Existing status/expiry/deleted-builder checks remain enforced. Actual local API and Chromium replay of the user's exact message returned only apartment 067 with a loaded image and visible illustrative-photo disclosure. All 34 chatbot unit/HTTP/isolated database regressions, API build and targeted lint passed. No schema/production changes. Manual work: none.

## Illustrative apartment photographs — 2026-10-23

User authorized photos for fictional local Bengaluru apartment 067. Attached two sourced Pexels living-room photographs with explicit stock-photo captions, alt text and description disclosure, preserving the fictional listing label. Chat cover rendering now uses supplied alt text/caption. Local helper checks exact target/title and local loopback environment; transaction is idempotent. Sources and license evidence: `chatbot-audit/11_DEMO_APARTMENT_MEDIA.md`. Production untouched. Manual work: none.

## Floating advisor proportions and interaction — 2026-10-23

User requested the popup be checked alongside the full-page correction. Actual inspection found duplicated header rows and a desktop image/text split squeezing the narrow popup. Combined full-conversation navigation and New chat into one toolbar, increased the desktop panel to a bounded 480px width/820px height, and gave compact cards a single-column layout with small honest photo placeholders. Tightened filter/composer spacing while retaining mobile touch actions and safe-area bounds. On 1366×900, 1366×768, 390×844 and 320×700, actual browser search/reveal, nested visit-dialog Escape, comparison, outer Escape/focus restoration and full-conversation navigation all passed. The message surface occupies 569px/485px/561px/393px respectively; narrow 320px cards still need scrolling, with the composer visible. Screenshots/metrics are in `.artifacts/chat/popup-*`; reusable check is `scripts/verify-chat-popup-layout.mjs`. Web typecheck, targeted lint and formatting passed. Full-page result regression also passed after its layout correction, using a captured FX snapshot to isolate UI checks from a transient external rate fetch. No provider/database/deployment changes. Manual work: none.

## Full-page advisor proportions — 2026-10-23

Addressed the user's screenshot showing a shallow transcript and oversized cards. The full-page advisor now fills the available viewport below the measured navbar, removes the separate marketing heading/footer from this workspace, and keeps a compact toolbar/filter strip/composer. Desktop result cards use smaller bounded thumbnails, tighter facts and shared action rows; wide viewports show two columns, mobile one. New listing replies scroll to the beginning of that turn instead of the bottom of its final card. Floating advisor behavior remains available; shared action controls preserve existing functions. Empty toast live-region spacing no longer adds an outer page scroll on this route.

Actual Chromium checks at 1920×934, 1366×900 and 390×844 confirm no outer vertical/horizontal overflow, visible composer and first result. Desktop cards measured about 216px; message regions measured 622px, 588px and 558px respectively. Screenshots and measurements are in `.artifacts/chat/workspace-*.png` and `layout-metrics.json`; reusable check is `scripts/verify-chat-layout.mjs`. Web typecheck passed; UI interaction regression, formatting and lint are recorded with the final delivery. No provider, schema or deployment changes. Manual work: none.

## Full chatbot acceptance execution — 2026-10-23

Executed the 69-case results checklist across live local API, Chromium desktop/mobile and isolated account/database tests. All cases have passing evidence, with test layers and limits recorded individually in `chatbot-audit/10_EXECUTED_ACCEPTANCE_REPORT.md`. Thirty-four live API scenarios passed after pacing around the existing request limit. Thirty-three chatbot regressions, fifteen chat-client/currency tests, two favorite-state tests and twenty-one related database regressions passed (71 total). Twenty-three browser result/transport groups and three real isolated account/form flows passed. Browser checks covered 1366px/390px, reduced motion, desktop 200% CSS zoom, original-price fallback and automatic FX retry. Actual live Groq general guidance and guaranteed-return refusal were inspected. Result UI runs replayed actual public local API responses; deliberate failures were simulated. These checks do not establish production/provider permanence or full assistive-technology certification.

Found and fixed floating advisor Escape failing to restore launcher focus: added optional restoration to the Radix dialog wrapper and a typed launcher button ref. Both viewport checks now pass. Added three reusable verification scripts and the per-case evidence report. API build, web typecheck, targeted lint and formatting passed. No production data, credentials, deployment or dependency changes; no commit/push. Manual work: none now; existing hosted release and human accessibility/content/legal gates remain later requirements.

## Local chatbot connection recovery — 2026-10-23

Investigated the reported greeting transport error. Browser requests to localhost:4000 timed out while an isolated API process occupied the port. Stopped the task-owned isolated process and restarted the local API with host network access. Actual Playwright browser submission of `hi` then returned the expected greeting without the connection error. This was a local runtime recovery; no application code, data, credentials or hosted deployment changed. Manual work: none now; keep the local API running during local testing. This verifies the greeting transport path, not live model inference.

## Professional chatbot result presentation — 2026-10-22

User authorized the researched result-format changes. Added validated presentation SSE metadata and owner-scoped browser persistence; search cards now show three initially with local reveal before next-page actions, prominent converted/original asking prices, recorded area/amenities/builder, honest missing-photo placeholders and recorded match reasons. Duplicate numbered property prose is hidden in visual results and shortened in screen-reader completion announcements. Details use one expanded card; comparisons use an accessible horizontally scrollable factual table with missing-data labels. Compare controls act only on current results, keep two selections and preserve server numbering. Contact actions are disclosed under More information; current search can be edited in the composer. Area-basis and city clarification offer contextual actions. Existing search safety, ownership, prices and save/contact flows remain; no provider/dependency/schema migration/deployment changes.

API build/web typecheck/targeted web+API lint/format checks passed. Existing 32 chatbot/API/DB tests passed and one new structured-presentation DB test passed separately; ten chat-client and five price tests passed. Playwright verified 1366px/390px initial-three/reveal-eight, selected comparison, no duplicate prose/page overflow, then match reasons/edit-search/details/floating Escape checks. `chatbot-audit/09_RESULTS_UI_TEST_CASES.md` contains the complete 69-case acceptance checklist, distinguishing executed checks from pending manual coverage. Manual work: none for local review. Authorized real photos and earlier provider/legal/hosted release gates remain later requirements; tests do not establish full live inference or screen-reader compliance. Changes are uncommitted.

## Clarification follow-up corrections — 2026-10-22

Reviewed the latest user transcript: currency cards, reference selection, comparison, reset and safety replies worked; multi-city clarification revived older budget/type, and airport-time prompts implied unsupported filtering. Removed the stale-filter fallback so a city selection uses its pending search draft. Unsupported airport/travel-time requests now explicitly disclose unavailable capability, persist a blocker through city-only replies, and require an explicit fresh property search to browse without that requirement. Existing locality JSONB stores the flag; no DDL/migration. API build/lint and 32 chatbot/API/local DB tests passed, including both regression sequences. No new data or deployment. Manual work: none.

## Live display-currency conversion — 2026-10-22

Fixed public ExchangeRatesSchema incorrectly applying two-decimal money validation to live FX rates, which caused the rates endpoint to return 500 for higher-precision rates. Separate positive rate validation now preserves provider precision. Frontend retries failed/partial loads after 30 seconds, refreshes successful snapshots hourly and refreshes on return to the tab after one minute. Price cards show original currency/amount with an explanatory accessible label if conversion is unavailable, and show converted values with snapshot time when rates load. Actual Playwright check verified AED 1,500,000 across AED/USD/GBP/INR/EUR against the exact fetched live snapshot; five price tests and API/contracts build passed. The provider supplies published snapshots, not tick-level real-time rates. No keys, migration or deployment needed. Manual work: none for local use.

## Local chatbot scenario fixtures — 2026-10-22

User supplied successful search transcript with remaining empty Dubai/London/area/Hyderabad scenarios and explicitly authorized local dummy data. Added `apps/api/scripts/seed-chatbot-cases-local.mjs`, a transactional localhost/development-only, deterministic-ID insert-only seeder requiring an existing demo builder. Inserted 18 fictional `[DEMO CHAT]` listings: 12 Hyderabad villas, three Dubai apartments and three London houses. Fixtures include carpet areas, varied amenities/prices and above-budget controls. Existing records, credentials and production remain unchanged; no media is fabricated. Actual local API verification passed eight scenarios: Dubai cap returns two matches, London cap two, carpet area eight, Hyderabad price sort eight then four more, comparison two, details one and similar eight. Price caps excluded over-budget controls; API lint passed. Manual work: none. Fixtures are local-only and must not be presented/imported as real inventory.

## Reported chatbot search failures corrected — 2026-10-22

Reproduced the user's sequence. Fixed stale-filter inheritance by treating explicit Find/Search/Show property queries as fresh searches while preserving refinement commands; added deterministic area parsing and focused missing-basis clarification. Fixed the actual FX provider response mismatch (`rates`, not `conversion_rates`); live verification now loads a dated snapshot for all five currencies. Under user authorization for local dummy data, normalized amenity labels on 294 explicitly titled `[DEMO]` local listings and updated the generator; demo titles remain intact. Read-only aggregate evidence showed existing inventory already covered bathroom/pool searches, so no extra listings were inserted. Local sequence now returns eight bathroom matches, eight pool villas, eight after removal and eight after demotion; prior AED budget no longer carries into these new searches. Dubai price cap legitimately returned zero without an FX error. Thirty API/chat/database regressions passed; API build passed. No hosted data/deployment changed. Manual work: none for these local fixes; earlier provider quota and release policy gates remain separate.

## Chatbot correction implementation — 2026-10-22

User selected Groq/Ollama and authorized chatbot fixes. Implemented focused/pending clarifications, amenity removal/category changes, native-currency budget matching, bathroom/company/area/sort filters, inventory aliases, bounded show-more, latest-turn retry reconciliation, shared hosted rate/capacity limits, concurrent detail reads, provenance/FX disclosure, housing safety baseline and applied-filter UI. Existing JSONB state and rate-limit table are reused; no physical migration or provider switch. `chatbot-audit/07_IMPLEMENTATION_STATUS.md` distinguishes implemented fixes from optional/global-data/policy-dependent gaps. Expanded local API/DB run passed 28 tests; initial client suite passed 10, API build/web typecheck/API lint passed, and desktop/mobile local browser checks passed. Groq smoke passed initial cases but expanded evaluation hit HTTP 429; broad inference quality remains unverified. Manual work: provider quota/FX availability and later retention/legal/provider/hosted acceptance gates remain. No production data, deployment, commit or push changed.

## Chatbot audit and research — 2026-10-22

Documentation-only audit delivered in `chatbot-audit/`: source lifecycle, Firecrawl research, 18 prioritized gaps, target architecture, proposed roadmap and 52-case matrix. API build, six existing chat unit tests and ten client tests passed; real inference, database integration, rendered browser and performance remain untested. Initial mock HTTP sandbox EACCES resolved on approved rerun. Retain structured SQL/validated-plan architecture; first address clarification/filter state, then international search. No application implementation, provider/configuration/schema change or deployment performed. Recommendations do not amend approved scope. Manual work now: none; later provider evaluation and privacy/retention/housing policy gates are recorded in the roadmap.

## Autonomous enterprise modernization — 2026-10-20

The user explicitly authorized the audit/enterprise implementation without step/chunk pauses. Local changes add enterprise inventory, media authoring, SQL search/management pagination, drafts/lifecycle/audit/expiry, same-origin auth, recovery/verification, administrator MFA, shadcn/Radix consistency and database/runtime protections. Local migrations 0016–0022 applied, retaining 302 listings; 32 application tables now exist. Final verification: `pnpm check` passed (20 API/tooling + 24 client tests), `pnpm test:db` passed 49 tests, same-origin desktop/mobile browser checks passed, production build passed, and local schema/permission checks passed. Work and verification details: `ENTERPRISE_IMPLEMENTATION_STATUS.md`. Exact remaining operator work: `ENTERPRISE_MANUAL_SETUP.md`. Production data, migrations and deployments have not been changed. Broader policy/data-dependent enterprise candidates are explicitly distinguished from implemented capabilities. The previous 20-step history remains historical and is not silently marked complete by this scope change.


## Local commit checkpoint — 2026-10-20

User authorized committing the 28 current local files. Corrected the four research artifact formatting failures and made JSON/HTML generators use the repository Prettier configuration. Final full pnpm check passed: lint, types, formatting, 19 API/tooling tests and 24 workspace/client tests. The generator follow-up passed targeted lint/format checks and regenerated the HTML without provider access. Changed-file credential-pattern scan found no matches. Existing audit findings remain open except the recorded formatting issue. This checkpoint groups hosted setup tools, guarded demo exports/loaders, research artifacts and audit/design documents. No push, deployment or hosted data mutation is part of this commit. Manual work: none for the local checkpoint; the audit's hosted configuration and release requirements remain pending.

## Project and enterprise-readiness audit — 2026-10-20

User requested full review, manual environment work and multinational/enterprise requirements without clarification questions. `PROJECT_AUDIT_2026-10-20.md` records confirmed media selection/visibility, negative-room validation, hosted upload size, search scaling, money precision and formatting issues; risks are distinguished from tested defects. Live read-only probes confirmed frontend and DB readiness but disabled auth (`auth/csrf` 503), Google false and chat/provider configuration false; CORS from the actual frontend passed. Local FREE limit is 50 and a password-bearing local admin exists. Hosted business settings/admin remain unverified. All 42 DB tests and 43 unit/client/tooling tests passed, and production/dev runtime checks passed. Combined check failed Prettier on four research artifacts after lint/typecheck passed. No product fixes or hosted mutations were performed.

`ENTERPRISE_DATA_MODEL_PROPOSAL.md` is a labeled working requirements/design proposal for organizations, development/building/unit versus listing identity, country-aware geography/areas, media, lifecycle, audit and bounded indexed search. It does not approve new tables/features or alter the locked numbered plan. Manual work: hosted auth/Google/Groq configuration, first-admin/business settings, Data API/storage/security/backup/provider checks and approved content/retention are still required as detailed in the audit. These block a professional live release; config changes alone do not resolve product/code defects.

## Local demo insertion — 2026-10-20

At the user's explicit request, loaded the fictional 300-property/all-19-table SQL into localhost/luxora_estates_local using a target-guarded loader. Verified 300 fixture properties: 100 India and 200 international. The database has 302 total properties because two pre-existing properties were retained. All 19 application tables contain rows; other pre-existing local accounts/activity were retained. No Supabase data or provider resources changed. Manual work: none for the local insertion. Media/UI rendering and hosted import remain unverified; demo accounts still lack passwords.

## Expanded all-table demo — 2026-10-20

User requested full data for local insertion before Supabase. Generated `data/demo/full-300-properties-19-tables.sql`: 300 fictional properties split 100 India/200 international, plus fixture coverage of all 19 tables. Required listing fields are supplied as explicit fictional demo facts; no claims from the research dataset are fabricated as real. Existing demo accounts have no password and media paths require local placeholder files. Targeted generator lint and static count validation passed. SQL executed successfully in local PostgreSQL with final ROLLBACK; no fixtures committed. This did not verify fresh-database idempotency or media/UI rendering. Hosted insertion remains unperformed and requires a separate verified demo target and clear demo presentation. Manual work: optional local load with the documented psql command; real production inventory remains blocked by ownership, authorization and missing facts.

## All-table demo SQL — 2026-10-20

The user requested full data for every table. Added a clearly fictional, local-only `data/demo/all-19-tables-demo.sql` and usage README. Extended the existing guarded demo seeder with no-connection SQL export and the missing public_form_idempotency fixture/probe. The six demo properties are separate from the 300 researched development candidates. No production accounts/activity, credentials, listing facts or commercial configuration were fabricated as real. Export and static validation completed; TypeScript and targeted lint passed. Exported SQL execution against a clean DB remains unverified. No database mutation, deploy, commit or push occurred. Manual work: optionally load this file into the migrated local database; this does not enable production inventory or resolve its authorization/data gates.

## Property research dataset — 2026-10-20

The user requested 100 Indian and 200 international real property records and data for all tables. They selected research links/facts first, no republication permission, a dataset for review without live import, and allowed residential developments. `data/property-research/README.md` documents 300 researched developments from six official developers across India, the US, UK, UAE and Spain, with individual source links and timestamps. CSV/JSON and a searchable local HTML review are supplied. Unknown required fields remain empty, ownership/publication permissions are unverified and all rows are excluded from import approval. The 19-table plan distinguishes actual app activity/evidence from research and operator configuration. No live users, payments, enquiries or conversations are fabricated. No schema or hosted data changed for this dataset.

406 detail pages checked, 405 successful; selected dataset validates 100/200 split and 300 unique canonical URLs. Local Chromium review confirmed total count and India/Spain filters; script lint/format/diff checks recorded in the work. This is metadata research, not seller-confirmed availability or 300 verified individual units. Manual work now: review the dataset; publication/import later requires source authorization, actual builder ownership and missing unit-level facts. These block inventory import, not continued research. Earlier user terminal output reports hosted migrations succeeded with 19 public tables and a migration journal; hosted admin/auth setup remains unfinished.

## Hosted database setup preparation — 2026-10-20

Step 20 is partial: the user reports the release merged to main and Vercel deployed; Render readiness now returns ready after configuring Supabase. That response tests connectivity, not schema completeness. Added `db:setup:hosted` verify/migrate/first-admin operations and `HOSTED_DATABASE_SETUP.md`. Guards require the intended Supabase project, database postgres, direct/session port 5432 and verified TLS. Mutations require operation-specific confirmation; migration requires backup/recovery confirmation and uses the existing journal and an advisory lock. First-admin promotes one registered active individual only when no active admin exists and revokes that account's refresh sessions. No demo/business data is seeded.

Local target-guard test and targeted ESLint passed. Hosted migration, first-admin promotion, full schema verification and browser acceptance remain unverified. No hosted mutation, commit or push occurred. Manual work now: verify the release checkout, project and recovery readiness, then follow the setup guide; these block database-backed release acceptance. Previous auth/provider/legal/storage/upload gates remain. Keep secrets out of chat.

## Profile and listing access — 2026-10-20

D58 makes `/profile` an overview-first page with an explicit edit mode, identity and plan summary, saved listings and builder-owned listing management. D59 confirms only builders may submit or manage listings and supersedes the earlier D57 expansion to individual accounts. No migration, deployment or production data change occurred. See `PROFILE_PAGE_REDESIGN.md`.

D60 removes the account-workspace sidebar from `/profile` and presents identity, plan, saved listings, and builder listing activity together on one responsive page. Web typecheck, lint, and diff checks pass; authenticated browser visual review remains pending.

The saved and owned listing sections now use aligned panels and contextual empty states. The user requested the label “Saved listings”; the page and empty-state copy use that wording.

Typography follow-up: profile identity and section headings now follow the editorial Georgia display face, while form controls, labels, body text and compact empty-state headings use Geist. Typecheck, lint and diff checks pass; no deploy occurred.

Profile and admin review UI correction — 2026-10-21: Individual profile views no longer display the builder listing allowance; the 0/50 indicator is an entitlement shared by the API but was incorrectly rendered for every role. Builder profiles retain their configured allowance and submission gate. The individual profile grid now places saved listings alongside the related panel without a blank allowance slot. Admin proposed-edit cards stack their sections; comparison tables keep readable column widths and scroll horizontally when needed. The gray proposed-media area is the shared preview placeholder while protected media loads or when its preview request fails; real provider-backed media rendering remains unverified. Local diff and formatting checks are recorded for this correction; no database, hosted service, deployment, commit or push changed. Manual work: none for this local UI correction.

## Chunk 1 shadcn/ui review — 2026-10-20

D56 selects shadcn/ui for replaceable UI controls, applied to Chunk 1 only at this checkpoint. The existing web app now has shadcn/ui configuration and a warm palette mapped to its tokens. The public mobile navigation uses shadcn Sheet with outside-tap/Escape dismissal and focus return; the home search, newsletter forms, currency selector, loading placeholders and home error alerts use shadcn components. Desktop navigation is reduced to Properties and Agencies, with Account/Sign in and currency at the right. Footer and mobile navigation preserve the full public destinations. `CHUNK_1_VERIFICATION.md` records checks and remaining review. Later chunks and Step 19 remain pending; there was no deployment or provider change.

Navbar follow-up: a visual review at desktop, tablet and mobile widths refined the header grid, switched the mobile menu glyph to Lucide, moved the mobile action to the right, and gave the pending compact account state a stable placeholder. No route or product behavior changed.

## Editorial visual redesign — 2026-10-20

The user rejected the former dark, procedural-pavilion appearance, approved the generated warm architectural concept, and requested an application-wide visual conversion. D55 and `EDITORIAL_DESIGN.md` record the new direction without changing the 20 numbered steps. The web app now uses shared warm/light color and typography tokens, an editorial full-bleed home image with a live search and explicit illustrative label, and updated card, navigation, form, catalog, chat and account/admin surfaces. The previous procedural R3F study remains in source but is no longer displayed. The hero is an AI-generated illustration, not a listing or a production 3D model. Local build, screenshots, checks and remaining gates are in `DESIGN_REFRESH_VERIFICATION.md`. Step 19 remains next; no hosted service or production data was changed.

## Local development reload fix — 2026-10-20

The terminal capture confirmed repeated `GET / 200` requests interleaved with millisecond Turbopack recompiles; the running server still used the old command without `--webpack`. The web `dev` script now explicitly selects webpack. Restarted the verified local web process with that script and restored the stopped local API. The homepage returned HTTP 200, rendered seeded inventory in Brave, and produced no additional homepage requests or recompiles during a 20-second idle observation. This verifies the local reload-storm workaround; the underlying Turbopack invalidation cause and the earlier native browser crash are not established by this check. Web typecheck, lint, package formatting and diff checks passed in the preceding fix pass. No migration, hosted environment or numbered plan was changed. The fix is included in commit `01153eb`.

## Local Google OAuth callback follow-up — 2026-10-20

Investigation found Google's OpenID configuration advertises authorization-response issuer support, while the shared strict callback schema rejected `iss` as an unknown query parameter. Added optional URL-validated `iss` to the callback contract and updated the existing mock OAuth HTTP test to include Google's issuer parameter. Contracts/API build, API lint/typecheck, Prettier and `git diff --check` pass. The DB-backed OAuth suite could not execute because sandboxed test connections to local PostgreSQL on port 5432 returned `EACCES`; no live Google login was performed. Local manual confirmation is pending after restarting the API and retrying Google sign-in. This is a focused correction within Step 6; deployment and hosted OAuth remain unverified.

The user retried and still received the generic failure. A read-only local DB check showed the latest Google callback state was consumed, but no OAuth exchange flow was created and the target account still has no Google identity link. Added sanitized API warnings that identify provider exchange stage and HTTP status, or account matching failure, without logging tokens, codes, emails or provider response bodies. The user's captured API log now confirms `provider=google stage=token_exchange status=401`: Google's token endpoint rejects client authentication. Google documents HTTP 401 at the token endpoint as client authentication failure, commonly caused by an incorrect OAuth client secret or mismatched client configuration. API build, lint, typecheck, formatting and diff checks pass. Local resolution now requires replacing the API's ID/secret pair with a matching Web OAuth client credential pair, then restarting and retrying. No deployment or production data change occurred.

## User-reported hosted URL check — 2026-10-20

The user supplied `https://luxora-estates-eta.vercel.app/` and `https://luxora-estates-api.onrender.com/`. Read-only browser checks found the frontend displays the placeholder “A considered place to live” page and “Service status: Temporarily unavailable.” API `/api/v1/health` returns `{"data":{"status":"ok"}}`, while `/api/v1/health/ready` and `/api/v1/auth/providers` return 404. The hosted API therefore does not currently expose the auth routes expected by this codebase; hosted Google OAuth cannot be tested until the intended release code is deployed. Cloud project identity/settings remain unverified. No provider settings or hosted data were changed.

Updated: 2026-10-20. Steps 15–18 and the local reload fix are committed on branch `codex/steps-5-8-auth-profile-media` as `01153eb feat: complete chat, admin, and visual finish`, after `0694028 feat: implement payments and public forms` (Steps 13–14). Chat uses the existing schema through 0015 (19 application tables, 19 foreign keys, 16 migration journal entries); no migration was needed or run for Step 15. Chat verification uses isolated local PostgreSQL/HTTP tests, deterministic provider mocks, and a local simulated Ollama HTTP server. The configuration-only check found no Groq key; real inference and hosted behavior remain unverified. Plan/FREE values remain unseeded. Real OAuth, hosted cookies, Supabase Storage and hosted upload transport remain external gates.

Hosting decision (2026-10-14): Initial release uses `main`, one Vercel frontend project, one Render NestJS service and one Supabase project. A second hosted environment is deferred until after project completion. Local development remains supported; existing `APP_ENV` values remain valid. Hosted release values are `APP_ENV=prod` and `NODE_ENV=production`.

Deployment configuration update (2026-10-14): Render is set to Singapore and deploys `main` after CI checks pass once connected. Vercel Git deployments are enabled for `main` only; its Production branch must be set to `main` in project settings. Local development continues on `localhost` with local PostgreSQL when database access is implemented. No provider resources or database connections were created by this change.

Render plan update (2026-10-14): The `luxora-api` Blueprint web service now specifies `plan: free`. The Blueprint defines no Render database; hosted PostgreSQL remains assigned to Supabase. No provider resources or deployments were created.

Schema decision update (2026-10-14): D32–D37 record approved refresh-session hashing, soft deletion/restrictive references, plan IDs and verified payment evidence, media/request records, and normalized/idempotent public forms. The repository contains the product audit and source register but no legacy project/source tree to extract missing property rules from. This update is documentation only; the applied initial migration and local database are unchanged.

Account schema update (2026-10-14): `0001_melted_luckman.sql` adds nullable `users.deleted_at` and `refresh_sessions` with a unique token-hash primary key, restrictive user FK, user lookup index, and created/expiry/revocation timestamps. It was applied only to `luxora_estates_local`; the earlier `0000` migration was preserved. Auth transport, rotation, retention and permanent cleanup remain open.

Listing schema update (2026-10-14): `0002_complex_radioactive_man.sql` adds nullable `properties.deleted_at`. It was applied and verified only in `luxora_estates_local`; migrations `0000` and `0001` remain unchanged. Public visibility filtering, permanent deletion, retention and file cleanup are not implemented.

Property schema update (2026-10-14): D38 and `0003_cloudy_prism.sql` add approved property coordinates, JSON string-array features, structured prices in their stated currency, and legacy display-price text. It was applied and verified only in `luxora_estates_local`; prior migrations remain unchanged. Cross-currency INR budget matching and price sorting remain open; no API or UI was added.

Media schema update (2026-10-14): `0004_fixed_rhino.sql` adds nullable text `property_media.upload_status`; existing `owner_id` remains the ownership reference. It was applied only to `luxora_estates_local`. No values, defaults, transitions, cleanup, retention or authorization behavior were added.

Moderation-request schema update (2026-10-14): D39 and `0005_large_captain_flint.sql` add separate property edit/deletion request tables with UUID request IDs, restrictive requester/property FKs, full-property JSONB prior-state snapshots, unconstrained text statuses, and edit proposal/deletion reason fields. Applied only to `luxora_estates_local`; no request workflow or automatic state change is implemented.

Plan/settings schema update (2026-10-15): D40 and `0006_aromatic_gideon.sql` add unseeded `subscription_plans` and `system_settings` foundations. Plan duration uses a unit-neutral PostgreSQL interval; plan currency/price semantics, FREE allowance and paid values remain open. Applied only to `luxora_estates_local`; no payment, purchase or entitlement schema was added.

Payment schema update (2026-10-15): D41 and `0007_luxuriant_bedlam.sql` add required plan currency, immutable full-plan/charged-term order snapshots, verified provider-event evidence and entitlement history linked to successful events. Local plans had zero rows before the migration, so no currency backfill was needed. Applied only to `luxora_estates_local`; no provider integration, endpoint or checkout was added.

Public-form schema update (2026-10-15): D42 and `0008_nervous_maddog.sql` add viewing requests, appointments and newsletter subscriptions with normalized-value checks and unique idempotency keys. Required appointment DATE and optional TIME are stored without timezone conversion; interpretation remains open. Applied and verified only in `luxora_estates_local`; no API/UI workflow or cleanup was added.

Chat-context schema update (2026-10-15): D43 and `0009_bent_microbe.sql` add owner-bound `chat_filter_state` with JSONB context, documented history caps, separate context expiry and paired expiring lock fields. Applied and verified only in `luxora_estates_local`; no chatbot endpoint, provider integration or cleanup behavior was added.

## Status
Steps 1, 2, 5–18 are complete within their local implementation scopes; Step 18's approved production model asset and representative-device performance evidence remain explicit handoff gates. Step 6 email/password/session behavior is complete locally; OAuth is implemented with simulated-provider and cryptographic tests, but real provider and hosted-cookie verification remain pending. Step 3 local preparation is complete; the user confirms deployed frontend/backend and Supabase creation, while hosted configuration is unverified here. Step 4 foundational schema is locally verified and extended by migrations 0010–0015. Steps 9–18 evidence is in their verification reports. Steps 19–20 remain pending. Chat backend/UI implementation does not establish real model quality, provider latency or client approval; those require the deferred provider and release checks.

## Current implementation
Step 16 adds the full-page `/chat` advisor and a modal floating advisor elsewhere, with one shared owner-scoped conversation store. Both consume the Step 15 SSE endpoint with validated plain-text events, partial responses/cards/suggestions, Stop/resend, 100-second cancellation, session expiry/account-change recovery and bounded sessionStorage history. Chat cards integrate favorites, current details, checked WhatsApp links and persisted site/video requests. Responsive/focus/keyboard checks ran against an isolated real local Nest/PostgreSQL fixture; synthetic records were removed afterward. No real inference provider was contacted. See `STEP_16_VERIFICATION.md`.
One pnpm workspace with apps/web (Next App Router/TypeScript/Tailwind), apps/api (Nest TypeScript ESM) and packages/contracts (shared Zod schemas/types). Health is served at GET /api/v1/health. Steps 7–10 provide the design system, profile/media workflows, listing/moderation, and public discovery. Root scripts support development, lint/type/format/test/build and runtime verification. Dependencies are pinned and lockfile is up to date.

Step 15 adds `/rag/recommend` SSE and `/rag/ready`, owned visitor/user conversations, signed tokens/expiry/recoverable leases, structured SQL search and filter clarification, recorded-amenity ranking, numbered comparisons/details/similarity, and grounded factual listing answers. Groq/Ollama adapters validate model plans and bound calls/response bytes/time. Disconnects and the 90-second deadline release leases/capacity; cancelled late model output cannot overwrite a newer turn. Configuration-only inspection found no Groq key; real model quality/latency and hosted streaming remain unverified. See `STEP_15_VERIFICATION.md`. No frontend chat integration or migration is part of this step.

Step 13 adds authenticated Razorpay order creation and verification, immutable checkout snapshots, per-user idempotency, unresolved-order recovery, server-side capture/amount/currency/order checks, and once-only transactional entitlement replacement. `/subscription` starts Razorpay Checkout for configured paid plans; the legacy direct upgrade endpoint returns 410. Append-only migration 0014 adds provider order/receipt and idempotency references. No plan values or payment credentials are configured. Razorpay test/live behavior and browser purchase remain unverified until the project-end manual pass. See `STEP_13_VERIFICATION.md`.

Step 14 adds public enquiry, appointment, and newsletter persistence routes with shared Zod validation, normalized email/phone, literal appointment DATE/TIME, availability checks, same-payload idempotency replay and conflict handling, and configurable per-endpoint socket-IP write limits. Property detail has a working viewing-request dialog; newsletter forms are connected on home/footer. The reusable appointment form saves requests and is ready for Step 16 chat-card integration. Migration 0015 stores endpoint-scoped payload hashes and replay references. No email is sent, appointment confirmed, or assignment made. See `STEP_14_VERIFICATION.md`.

Step 4 established Drizzle ORM/Kit and `pg` with the initial partial-domain schema, versioned migrations and a localhost-only migration runner. The schema now has nineteen application tables; Steps 6, 8, 13 and 14 added append-only auth/profile/payment/public-form migrations through 0015. Schema coverage and deferred decisions are in `STEP_4_SCHEMA.md`.

Step 5 adds immutable validated configuration, a managed lazy Drizzle/pg pool with transaction/shutdown support, a nonsecret database-connectivity readiness route, strict-validation and response-allowlist helpers, consistent safe errors/request-ID logs, default-deny authentication/role/ownership infrastructure, exact-origin credentialed CORS, JSON/request receive limits and bounded configurable process-local IP throttling. Production auth/owner adapters deny access until later feature modules supply real implementations. See `STEP_5_VERIFICATION.md` for defaults and reverse-proxy/distributed-limit boundaries.

Step 6 adds strict registration/login, salted scrypt password storage, JOSE access JWTs, database-authoritative roles/session revocation, hashed opaque refresh rotation/reuse handling, CSRF/Origin protection, server logout and browser-bound OAuth state/identity/exchange infrastructure. Auth pages use memory-only tokens and coordinated refresh/retry; `/sell` and `/admin` contain minimal role landing shells only. Append-only 0010 adds unique session IDs, OAuth identities and one-use flows; eighteen tables/eleven journal entries are verified locally. No plan values were seeded. See `STEP_6_VERIFICATION.md`.

Step 8 adds `/profile`, own-profile read/edit, builder company/specializations, explicit public-builder/admin-user serializers and API-only self/admin soft deletion through one service. Uploads use the authenticated Next `/api/upload` streaming adapter and Nest-owned multipart/signature/size/owner checks; local storage is ignored under `apps/api/.local-media`, while hosted configuration requires a private Supabase bucket and backend-only service key. Profile photos are strictly below 5 MiB; listing media accepts the selected JPEG/PNG/WebP/MP4/WebM signatures up to 30 MiB. No file cleanup runs. Append-only 0011 adds profile-photo media reference and specializations. User decisions D53 are applied through 0012 (reusable personal names) and 0013 (one active builder per normalized company name); fourteen journal entries verify locally. Real Supabase Storage and Vercel/Render transit remain unverified under Q09. See `STEP_8_VERIFICATION.md`.

## Actual checks
Step 16: the isolated production webpack build passed, including `/chat`; browser checks covered both surfaces, comparisons, shared/reloaded history, a saved disposable video-tour request, WhatsApp link generation, visitor save links, modal focus/Escape, provider-unavailable recovery and 320/375/1280 viewport geometry. Native keyboard/assistive technology and real-provider/hosted behavior remain final manual checks. Final workspace results are recorded in `STEP_16_VERIFICATION.md`. No migration, hosted request, deployment, commit or push occurred; the pre-existing Step 15 changes were preserved.

Step 7: `pnpm check` passed lint/types/formatting and twenty-one tests; `pnpm verify:runtime --api-port=14001 --web-port=13001` passed both builds and local production/development HTTP checks, including preview exclusion in production. Actual desktop/tablet/mobile browser checks covered modal keyboard containment/return, drawer/menu, validation retention, toast dismissal, currency persistence and 320px reflow. Reduced-motion CSS was inspected; native preference/200% zoom and human screen-reader coverage remain release checks. See STEP_7_VERIFICATION.md. No migration, hosted call, deployment, commit or push was performed.

Step 8: append-only `0011_known_mockingbird.sql` applied only to guarded local `luxora_estates_local`; read-only verifier passed with eighteen tables, nineteen foreign keys, twelve journal entries, `users.photo_media_id` and `users.specializations`. Final `pnpm check` passed lint, typechecks, formatting and 22 API/workspace tests. `pnpm --filter @luxora/api test:db` passed eight tests, including unauthenticated upload rejection, invalid signature, exact photo size limit, foreign media rejection, public serializer allowlists, profile edits, builder fields, pending-payment deletion protection, session revocation and retained orphan file after a simulated database failure. `git diff --check` passed. `pnpm verify:runtime --api-port=14001 --web-port=13001` built contracts/API but Next's Turbopack CSS worker exited before connecting during the web production build, including on an approved outside-sandbox retry; web runtime verification remains unconfirmed. Local filesystem storage and real PostgreSQL/HTTP were exercised; Supabase/host transit were not. See STEP_8_VERIFICATION.md.

Step 9: `pnpm check` passed lint, types, formatting and all 26 unit/HTTP tests. `pnpm --filter @luxora/api test:db` passed all 13 DB tests, including the allowance preflight and five listing/moderation cases. `git diff --check` passed. The web production build again failed in Next.js 16.4 Turbopack's CSS worker on `globals.css`, so production web rendering/browser QA remain unverified. No migration was needed or run; the Drizzle journal remains fourteen entries through `0013_heavy_ares`. Step 9 behavior and manual/release gates are recorded in `STEP_9_VERIFICATION.md`.

Step 10: `pnpm check` passed lint, types, formatting and 23 unit/HTTP tests. `pnpm --filter @luxora/api test:db` passed all 14 local DB/HTTP tests, including discovery filters, INR budget conversion, paging, visible-only detail, agencies, stats and exchange-rate overrides. `pnpm --filter @luxora/web exec next build --webpack` passed production compilation, TypeScript and prerendering; default `pnpm --filter @luxora/web build` hit the known Turbopack CSS worker panic on `globals.css`. The seed command populated and verified fixtures in all 18 application tables of local `luxora_estates_local`; a second run inserted no rows. No migration, provider access, deployment, commit or push occurred. See `STEP_10_VERIFICATION.md`.

Step 6: `pnpm check` passed eighteen tests plus lint/types/formatting. `pnpm test:db` passed five local DB/HTTP tests. `pnpm verify:runtime --api-port=14001 --web-port=13001` passed both builds and dev/prod startup/HTTP checks. The local verifier passed eighteen tables, nineteen FKs and eleven journal entries after 0010. Browser QA passed signup/login/logout/reload, role redirects, error recovery, keyboard flow and mobile no-overflow checks using disposable accounts. OAuth evidence is simulated-provider/cryptographic only. Local auth was enabled with a generated or preserved secret in ignored configuration; restart the existing API to load it. No hosted deployment, commit or push was performed.
See STEP_2_VERIFICATION.md. Lint, types, formatting, four foundation tests, both production builds, frozen install and peer checks pass. Actual dev/prod startup, shared health response, frontend HTML/CSS/CORS/404 checks pass. No Chromium browser QA was run.

Step 4 checks: Drizzle Kit generated and checked the initial migration; workspace lint, typecheck and production builds pass; four foundation tests pass outside the sandbox. After correcting the local credential, the guarded migration and read-only schema verification passed against `luxora_estates_local`: four tables, five foreign keys, three unique constraints and one journal entry. See `STEP_4_SCHEMA.md`.

Account schema check: `0001_melted_luckman.sql` generated and passed Drizzle Kit check; local migration and schema verification passed with five tables, six foreign keys, five primary keys, three additional unique constraints and two journal entries. API lint/typecheck/build and formatting are checked for this change; no provider integration or auth behavior is claimed.

Listing schema check: `0002_complex_radioactive_man.sql` generated and passed Drizzle Kit check; local migration and schema verification passed with nullable `properties.deleted_at` and three journal entries. API lint, typecheck and build, four foundation tests, formatting and `git diff --check` pass. The first test attempt hit a sandbox `tsx` system error; the rerun outside the sandbox passed.

Property schema check: `0003_cloudy_prism.sql` generated; local migration and verification passed with the new property columns/checks and four journal entries. API and formatting results are in the completion report.

Media schema check: `0004_fixed_rhino.sql` generated; local migration and verification passed with nullable `upload_status`, unchanged `owner_id` and five journal entries. API and formatting results are in the completion report.

Moderation-request schema check: `0005_large_captain_flint.sql` generated; local migration and verification passed with seven tables, ten restrictive FKs and six journal entries. API and formatting results are in the completion report.

Plan/settings schema check: `0006_aromatic_gideon.sql` generated; local migration and verification passed with nine tables and seven journal entries. API and formatting results are in the completion report.

Payment schema check: `0007_luxuriant_bedlam.sql` generated; local migration and verification passed with twelve tables, fifteen restrictive FKs and eight journal entries. API and formatting results are in the completion report.

Public-form schema check: `0008_nervous_maddog.sql` generated; local migration and verification passed with fifteen tables, seventeen restrictive FKs and nine journal entries. API and formatting results are in the completion report.

Chat-context schema check: `0009_bent_microbe.sql` generated; local migration and verification passed with sixteen tables, eighteen restrictive FKs and ten journal entries. API and formatting results are in the completion report.

Pre-Step-5 check (2026-10-15): `git status --short --branch` showed a clean local `main` tracking `origin/main`; HEAD was `4b56e64fe9f8b0033e0e91f1c195ec70e314a187` (`docs: finalize phase one decisions`). The configured `origin` is `https://github.com/dev-ismartbot/luxora-estates.git`; no remote request was made. The guarded read-only `pnpm --filter @luxora/api db:verify:local` passed against `luxora_estates_local`, reporting sixteen expected tables, eighteen foreign keys, sixteen primary keys, eleven additional unique constraints and ten migration journal entries. No migrations were run.

Step 5 checks: `pnpm check` passed (lint, types, formatting, eight backend tests plus four existing foundation tests). `pnpm test:db` passed two local PostgreSQL tests, including temporary-table commit/rollback, constraint rollback, statement timeout and real HTTP readiness. `pnpm verify:runtime` passed both production builds and dev/prod local startup/HTTP/CSS/CORS/404 checks. `git diff --check` passed. No migrations, permanent application-data changes, provider calls, deployment, commit or push were performed. Earlier uncommitted documentation edits were preserved.

## Evidence boundaries
- Drizzle schema and initial migration were generated, applied and verified only on local PostgreSQL. The earlier `28P01` credential error was resolved. No hosted database was contacted.
- Authentication is implemented locally; real OAuth/hosted-cookie behavior remains unverified. Profile/listing/payment/chat backends and chat UI are implemented locally; provider verification remains pending. Step 18 adds the home-only R3F pavilion renderer and progressive fallback; an approved optimized production model and measured device budgets remain deferred handoff checks.
- Local `main` and a GitHub `origin` remote exist. This check did not query the remote or hosted providers. The user confirms frontend/backend deployment and Supabase project creation; their exact identities, settings, runtime health and hosted migration state are unverified here. Existing local `.env` files remain ignored.
- Step 3 adds Vercel monorepo build configuration, a single Render service blueprint and an actual/pending resource inventory. The latest repository configuration enables future Git deployment from `main` (Render after CI checks pass); no deployment was started.
- No Vercel/Render/Supabase runtime, checkout or live payment is independently verified by this repository review.
- Source audit stays unchanged. Concept boards are visual references, not inventory or GLB models.

## Remaining gates
Phase 1 documentation pass (2026-10-15): D44–D52 select reversible technical defaults for search conversion, plan validation, Razorpay recovery, moderation conflicts, media lifecycle, literal form dates, auth transport, chat token/lock/expiry and no destructive cleanup. Q01/Q04/Q06/Q07/Q08/Q10/Q11 are resolved for implementation, not declared legacy parity. Q03 remains an evidence gap; Q09 and Q12–Q15 require feature/deployment checks. Business inputs are actual FREE/paid plan values and a retention/anonymization schedule; authorized Razorpay test-account access is needed for provider verification. No code, migration, database, resource or provider setting changed in this pass.

The user delegates remaining technical implementation choices to Codex and expects to adjust them later if needed. Use the documented reversible defaults and make module-specific choices with tests and explicit evidence; do not infer unknown legacy constants, seed commercial plan values, set a retention schedule, or claim hosted/provider behavior without verification. This delegation creates no new migration or prerequisite for Step 5.

Plan baseline locked 2026-10-15 at twenty numbered steps. The user requests a review/commit checkpoint after each step. `IMPLEMENTATION_PLAN.md` defines change control: do not add phases or repeatedly move work into new prerequisites; numbered scope changes require an explicit user request or an evidenced constraint and user decision. Status corrections may continue. Steps 5–18 are represented in local history; Step 19 is the current implementation and verification step. Step 20 remains pending.

Step 19 outcome — 2026-10-20: complete locally, pending its review/commit checkpoint. Added the main/PR CI workflow with a disposable PostgreSQL service, guarded migrations, all existing integration tests and Chromium runtime checks. Added exact property-media upload boundary coverage. `pnpm check`, all 42 DB/HTTP tests, `pnpm verify:runtime --api-port=14101 --web-port=13101`, frozen-lockfile install, read-only schema verification, format and diff checks passed. No application migration, provider access, deployment or GitHub workflow run occurred. Evidence and release gates: `docs/STEP_19_VERIFICATION.md`.

## Step 3 outcome

Partial by verification evidence. Local hosting configuration and a single-environment inventory are ready. Git `main` and `origin` exist locally. `develop` is no longer required for the initial release. Render's Singapore region and `free` web service plan are specified in the Blueprint. The user confirms that frontend and backend were deployed and Supabase was created using the documented guidance. Actual project IDs/URLs, Supabase region/plan, runtime health, provider settings, database state and automatic-deployment behavior have not been independently checked. Step 3 itself did not implement domain features.

## Next action — Step 20 (after Step 19 review/commit)
```text
Complete Step 20 only after the Step 19 review/commit checkpoint and explicit release authorization. Follow the locked prompt in IMPLEMENTATION_PLAN.md and do not treat Step 19 local readiness as production release authorization.
```

Step 19 is complete locally and remains uncommitted for its review checkpoint. The GitHub Actions workflow has not run because no push/PR was made. Verify existing provider identities, actual CI branch protection and deployment gating, OAuth/cookie/storage/provider behavior, and hosting limits during the authorized project-end release pass. No manual work is required now.

## Manual work
Manual work: none now, per the user's request to defer manual actions until project end. At that pass, supply real FREE and paid plan values/currency before configuring or selling plans, provide Razorpay test credentials and complete a test transaction, review the browser checkout and payment recovery, and verify provider/hosted behavior. Live KYC/activation remains a later release action. No business values were seeded. A second hosted environment remains deferred until after project completion.

Chat-specific final checks: securely configure the chosen model/provider, run real conversation evaluations and record accuracy/latency, then verify hosted cookies/stream buffering/deadlines. The Step 15 configuration-only check found no Groq key; no inference was attempted. These checks do not block local Steps 15–19 implementation and do block claims of client demo/release readiness.

## Completion log
| Step | Status | Evidence |
|---|---|---|
| 1 | Documentation complete | VALIDATION_REPORT.md |
| 2 | Foundation complete | STEP_2_VERIFICATION.md |
| 3 | Partial by verification: repository configuration present; user confirms frontend/backend deployment and Supabase creation; hosted identity/settings/runtime unverified | `docs/ENVIRONMENTS.md`, `render.yaml`, `apps/web/vercel.json`; local `main` at `4b56e64` with `origin` configured before this documentation update |
| 4 | Partial schema coverage: account/session, property/media/moderation, plan/settings, payment/entitlement, public-form and chat-context migrations verified locally; policy gates open | `docs/STEP_4_SCHEMA.md`; current local schema has nineteen tables and sixteen journal entries |
| 5 | Complete locally: reusable backend foundation | `docs/STEP_5_VERIFICATION.md`; HTTP/authorization/serialization tests, real local transaction/readiness checks, workspace/runtime checks |
| 6 | Implemented and verified locally; real OAuth/hosted-cookie checks pending | `docs/STEP_6_VERIFICATION.md`; eighteen tests, five local DB tests, build/runtime and browser QA; 0010 local only |
| 7 | Complete locally; user visual review at checkpoint | STEP_7_VERIFICATION.md; reusable components, local fonts, responsive shells, static hero, precise currency display, internal preview and visual/keyboard QA |
| 8 | Implementation complete locally; runtime verification partial due to Turbopack CSS worker failure; hosted storage and large-upload transport unverified | `docs/STEP_8_VERIFICATION.md`; migration 0011 and local PostgreSQL/filesystem/HTTP checks |
| 9 | Implemented locally; final workspace/DB checks and manual gates recorded | `docs/STEP_9_VERIFICATION.md`; listing lifecycle, concurrent quota, owner/media visibility and moderation tests; no migration |
| 10 | Implemented locally; local fixtures verified across all application tables; browser/provider checks deferred | `docs/STEP_10_VERIFICATION.md`; discovery API/UI, 14 DB tests, workspace checks, webpack build; no migration |
| 11 | Complete and committed locally as `c30715c`; not pushed | `docs/STEP_11_VERIFICATION.md`; favorites API/UI, unavailable markers, 15 local DB tests, workspace checks, webpack build; no migration |
| 12 | Complete locally; checkpoint committed for this request | `docs/STEP_12_VERIFICATION.md`; plan/settings API and UI, quota/expiry integration and local DB tests; no migration or seeded business values |
| 13 | Complete locally; Razorpay test flow not exercised | `docs/STEP_13_VERIFICATION.md`; migration 0014 and 22 local DB/HTTP tests |
| 14 | Complete locally; appointment chat integration is Step 16; retention and hosted checks remain release gates | `docs/STEP_14_VERIFICATION.md`; migration 0015, 26 local DB/HTTP tests, workspace checks and schema verifier |
| 15 | Complete locally; real inference/model quality/latency and hosted transport unverified | `docs/STEP_15_VERIFICATION.md`; owned sessions, SQL retrieval, grounded SSE, fixture/provider/cancellation tests; no migration |
| 16 | Complete locally; real-provider/device/hosted checks deferred | `docs/STEP_16_VERIFICATION.md`; shared full-page/floating advisor, streaming/history/owner tests, real local backend browser checks and webpack build |
| 17 | Complete locally; final approved legal copy remains a Q13 release gate | `STEP_17_VERIFICATION.md`; admin endpoints/UI, deletion guard, legal aliases, catch-all 404 and metadata/zoom updates |
| 18 | Complete locally: R3F/Three/GSAP home scene, poster-first fallback, bounded motion and demand/offscreen suspension; production GLB and measured device metrics remain explicit handoff gates | `docs/STEP_18_VERIFICATION.md`; workspace checks and 20-route webpack build passed; no model download, migration or hosted access |
| 19–20 | Pending | Release readiness and production release remain unstarted |

Step 16 final gates: `pnpm check` passed all 42 API/workspace tests plus lint, types and formatting; the isolated production webpack build passed; `git diff --check` passed. See `STEP_16_VERIFICATION.md` for browser evidence.

Step 17 final gates: workspace lint, typecheck, format check, and production webpack build passed; `git diff --check` passed. The first sandboxed build attempt hit Windows `EPERM` while creating generated output; the approved outside-sandbox retry passed all 20 routes. No test suite or database fixture was run in Step 17. See `STEP_17_VERIFICATION.md` for the exact scope and remaining manual gates.

Step 17 adds admin-only `/properties/admin/stats` and `/users` APIs with strict response schemas. The admin dashboard shows active account/builder/listing totals, the six latest active accounts, and the available fixed-price portfolio normalized to INR; it suppresses a partial total when conversion rates are missing. `/admin/users` searches name/email and confirms deletion, shows soft-deleted accounts, explains retention, and gives a specific pending-payment conflict. Both self/admin deletion share the transaction and preserve data under Q02. `/terms` and `/privacy` share clearly marked draft content; footer links are live, `/notfound` remains, and a custom root 404 is wired. Site metadata and viewport scaling are restored; property pages get title/description/Open Graph metadata from public detail data. No schema or migration changes. Q13 approved legal copy remains a final content gate. See `STEP_17_VERIFICATION.md`.


## Step 18 outcome — 2026-10-20

Complete locally with documented asset/performance handoff. The home pavilion is now a client-only R3F/Three scene behind a server-rendered, labeled SVG poster. A custom code-authored architectural study provides the live geometry; it is explicitly illustrative and is not represented as the final commissioned model or a GLB. The scene loads only on large screens near the hero, crossfades after a rendered frame, uses demand rendering, suspends offscreen/hidden-tab work, and falls back for mobile, reduced motion, WebGL/context failure and low-performance contexts. GSAP/ScrollTrigger applies the bounded scroll arc; pointer response is limited to two degrees. The home page entry bundle is 17.2 KB uncompressed and the scene is code-split. A production webpack build generated all 20 routes.

The approved-source `.blend`/compressed `.glb`, model provenance and measured representative-device Web Vitals/GPU budgets remain a named artist/performance handoff. No WebGL device benchmark or complete human visual/accessibility review was claimed. See `STEP_18_VERIFICATION.md` for actual evidence and acceptance limits.

Manual work: none now, per the request to defer manual tasks until project end. At the final pass, obtain the approved model source/export and license/provenance record, measure LCP/INP/CLS and scene budgets on representative devices, and complete visual/reduced-motion/screen-reader review. These remain release gates. Step 18 was included in commit `01153eb`.

## Step 7 outcome

UI_UX_SPEC tokens and self-hosted SIL OFL Space Grotesk/Geist fonts are implemented. Shared controls, cards, semantic statuses, responsive tables, native modal dialogs/drawers, dismissible live-announced toasts, skeletons and persistent empty/errors support later screens. Auth forms use shared fields/buttons. Public/mobile navigation/footer and account/admin shells expose current pages; later destinations are visibly unavailable. A static original SVG architectural study is clearly illustrative. Currency preference persists locally; decimal/BigInt presentation preserves amounts, labels and explicit unavailable rates. The development-only component preview returns 404 in production. Details, checks and limitations are in STEP_7_VERIFICATION.md.

Manual work now: none, per the user's request to defer manual checks until project end. Home, login/signup, internal preview, screen-reader and release-browser checks are in that final review pass. Existing OAuth/hosted-cookie gates do not block subsequent local implementation.

## Step 8 outcome

`/profile` now reads and edits name, phone and bio; builders can also edit company and specializations. Profile photo uploads go through the Next adapter to Nest, where the file signature, size, purpose and owner are checked before a media record is stored. Public builders and admin user details use explicit serializers. Self/admin deletion shares a transactionally guarded soft-delete service that blocks unknown/unsettled orders and revokes refresh sessions. Local media uses filesystem storage; hosted mode requires a private Supabase bucket and server-only service-role credentials. Unassigned/shared files remain retained.

Manual work now: none, per the user's request to defer manual checks until project end. Profile review, hosted private-bucket configuration, Vercel/Render upload transit, OAuth and hosted-cookie checks remain in that final pass and do not block later local steps.

## User correction — account names

The user clarified that multiple people may share the same name. The initial schema's `users_name_unique` constraint was an inherited implementation mistake. Append-only migration `0012_flowery_zuras.sql` drops it; unique email remains. D53 also records that, for now, one active builder account may use a company name: migration `0013_heavy_ares.sql` creates a partial unique index over `lower(btrim(company))` for non-deleted builder accounts. A duplicate-company update returns a clear conflict; a soft-deleted builder releases the name. The local verifier checks the index and absence of the old constraint. Verification: migrations applied only to `luxora_estates_local`; schema verifier passed with eighteen tables, nineteen FKs, eleven unique constraints and fourteen journal entries; `pnpm --filter @luxora/api test:db` passed eight tests; `pnpm check`, `pnpm format:check` and `git diff --check` passed. Existing migrations were not edited. This correction does not change the numbered plan.

## Step 9 outcome

`/sell` now submits builder-owned sale listings with structured prices, optional INR lakh/crore entry, media upload progress and Geoapify address lookup. Builder profile listing rows expose moderation status, owner-authorized edits create linked proposals, and deletion requests retain their reason plus full prior property state. The admin property page handles active listings, new submissions, edits, deletions and soft-removal. APIs enforce media ownership, one image and a 15-file total, pending-only actions, conflict checks, public media visibility only for approved/available originals, and transactional quota counting with per-builder concurrency locking. Unknown property-type enums and property field limits remain unspecified under Q03.

No schema migration was needed; the schema already supported the Step 9 request and pricing records, and the migration journal remains at fourteen entries through `0013_heavy_ares`. Step 9 DB tests use temporary schemas and cover concurrent quota, fail-closed missing allowance, original-versus-revision counts, owner access, private listing media, submission, approval, edit approval/rejection, deletion reason/prior-state restore, stale actions and slot release. No hosted database, storage, provider dashboard, deployment, commit or push was used.

Manual work now: none, per the user's request to defer manual checks until project end. Geoapify setup, local admin sign-in and review of `/sell`, `/profile`, `/edit-property/[id]` and `/admin/properties` remain in that final pass. `FREE_PROPERTY_LIMIT` remains unseeded as D45 requires; ordinary listing submissions fail closed until actual business values are configured during Step 12. Hosted upload/geocoder checks remain release gates. See `STEP_9_VERIFICATION.md`.

## Step 10 outcome

Public discovery now spans home, catalog, listing detail and builder directory/profile pages. The API uses strict shared contracts and public-field allowlists, searches only approved available listings, supports the D44 INR budget and price rules, optional coordinates/radius and paired paging, and returns explicit rate-unavailable results. The currency service uses audited open.er-api.com retrieval or configured overrides and adds no fallback constants. No testimonials or commercial plan values were fabricated.

The idempotent local demo seeder populated all 18 application tables in `luxora_estates_local`, and verified the fixtures twice. Its inactive plan/payment rows are explicit demo records; `FREE_PROPERTY_LIMIT` remains unset. No migration was needed. The workspace and local DB checks passed, and the webpack production build passed. The default Turbopack build still panics on its `globals.css` worker; visual/browser/provider checks remain deferred to the project-end manual pass. Full evidence and constraints are in `STEP_10_VERIFICATION.md`.

Manual work now: none, as requested. Step 11 browser share/print/WhatsApp checks are deferred to the project-end manual pass. No migration, hosted-service access, deployment, commit or push was performed for Step 11.

## Step 11 outcome

Authenticated favorites now use the existing unique database constraint and expose own-collection, idempotent save and absent-delete behavior. Favorites include safe cards for public listings and unavailable markers after a listing is hidden; the markers remain removable. Catalog/detail property cards have a shared optimistic save control with rollback and refetch, and visitors are sent to sign-in. `/profile` shows saved listings, loading/error/empty states and removable unavailable items. Detail actions use canonical URLs for native share or copy fallback, browser printing of existing listing information, and WhatsApp contact to a builder's public number when present. No `/favourites` page, chatbot workflow or schema migration was added. The shared property-card control is available for the Step 15 chat surface.

`pnpm check` passed workspace lint, typecheck, formatting, 12 API HTTP/auth tests and 13 shared/client tests, including optimistic rollback after a network failure. `pnpm test:db` passed all 15 local PostgreSQL/HTTP tests, including duplicate and cross-account favorite behavior, unavailable markers and removal. `pnpm --filter @luxora/web exec next build --webpack` passed; `git diff --check` passed. Real browser/device sharing, print and WhatsApp checks remain deferred to the final manual pass. See `STEP_11_VERIFICATION.md`.

Manual work now: none, per the user's request to defer manual checks until project end. No migration, hosted-service access, deployment or push was performed.

## Step 12 outcome

Stable-ID plan administration and the `FREE_PROPERTY_LIMIT` setting are implemented behind admin authorization. Plan validation enforces nonempty case-folded unique names, explicit supported currency, nonnegative price/allowance, positive whole-day duration and strict request fields. Public plan listing includes only configured active plans. The admin screen supports creating, editing, activating/deactivating and deleting plans. Missing FREE configuration fails closed for quota mutations and plan deletion. Deletion checks unresolved orders, retains the plan row and linked history, ends active entitlements, and moves effective access to the configured FREE allowance.

The profile includes an entitlement summary. Current allowance follows the plan's latest limit, while expiry follows the immutable purchased-duration snapshot. Existing over-limit listings remain and further submissions are blocked at the effective quota. Account and plan deletion treat captured-but-unapplied orders as unresolved. Subscription cards are informational; checkout and paid entitlement grants remain Step 13. No migration or business-value seed was added.

Manual work now: none, per the user's request to defer all manual actions until project end. Real FREE/paid values and currency must be supplied before configuring or selling plans; this does not block Step 13 implementation using fixtures/mocks. Browser review is deferred to the project-end manual pass. See `STEP_12_VERIFICATION.md`.

## Step 14 outcome

Enquiry, appointment, and newsletter routes now validate with shared contracts and persist to PostgreSQL. Public property availability is checked on requests; appointment dates are validated against the UTC calendar day while DATE/TIME remain literal preferences. Idempotency is scoped per endpoint and records payload hashes/response references so retries replay and changed payloads conflict. Newsletter duplicates receive a generic success without email sending. Home/footer newsletter inputs and the property-detail viewing dialog are connected; the appointment form is prepared for the chat integration in Step 16. Append-only migration 0015 was applied and verified only on local `luxora_estates_local`.

`pnpm check` passed. `pnpm --filter @luxora/api test:db` passed all 26 local PostgreSQL/HTTP tests. `pnpm --filter @luxora/api db:verify:local` verified nineteen tables, nineteen FKs, nineteen PKs, twelve unique constraints and sixteen journal entries. The webpack Next production build passed on the approved retry after a sandbox Windows `EPERM` on generated `.next` output. A local browser review confirmed the newsletter locations and viewing dialog render; request persistence is covered by HTTP/database tests. No provider, hosted environment, deployment, commit or push was used. See `STEP_14_VERIFICATION.md`.

Manual work now: none. The Q02 retention/anonymization policy and hosted form/runtime verification remain release gates and do not block Step 15. Continue with Step 15 only after this review/commit checkpoint.

## Step 15 outcome

Complete locally at the review/commit checkpoint. Shared chat schemas, a modular Nest chat/session/inventory/provider implementation, local provider-verification command, and deterministic conversation fixtures are implemented. Search/refinement preserves hard constraints and clarifies invalid budgets, geography and required facts; comparisons/details/similarity reference owned history. Cards precede factual listing answers, with final availability checks. Session tampering/ownership/expiry, lease recovery, caps, errors, cancellation and the server deadline are tested. Existing schema and migrations remain unchanged; expired application contexts remain retained under Q02.

Final `pnpm check` passed lint, types, formatting and all 32 API/workspace tests. Final `pnpm --filter @luxora/api test:db` passed all 41 local database/HTTP tests. The read-only local verifier passed with nineteen application tables, nineteen FKs/PKs, twelve unique constraints and sixteen journal entries. `git diff --check` passed. Real provider reasoning/latency/cost, hosted cookie/stream behavior and Step 16 UI/client acceptance remain unverified. No hosted access, migration, deployment, commit or push was performed in Step 15. See `STEP_15_VERIFICATION.md`.

Manual work: none now. Deferred provider/model evaluation and hosted/browser checks remain necessary before claiming client/release readiness. Step 15 and subsequent Steps 16–18 are included in commit `01153eb`; Step 19 is current.


## Step 16 outcome — 2026-10-20

Complete locally: full-page and floating advisor share owner-scoped history, validated POST SSE, partial responses, retry/Stop, property actions and persisted appointment requests. Local browser checks exercised search/comparison, navigation/reload history, appointment receipt, WhatsApp link generation, keyboard focus/Escape, responsive layouts and honest unavailable/disconnect recovery. No real inference or hosted access occurred; temporary local QA schemas were removed. See `STEP_16_VERIFICATION.md` for changed files, actual checks and limitations.

Manual work: none now. Real-provider quality evaluations, native device/assistive-technology review and hosted transport checks remain deferred to the final manual/release pass. Step 16 is included in commit `01153eb`; Steps 17–18 are complete and Step 19 is current.


## Step 17 outcome — 2026-10-20

Complete locally. Admin metrics and user management use server-derived, allowlisted data and the shared retention/payment-safe deletion service. Legal aliases/footer paths and both standalone/catch-all not-found experiences are implemented; metadata includes titles, descriptions, keywords, Open Graph defaults and property-specific data. User scaling is enabled. The parity rescan reviewed all 226 source/add/fix rows; completed rows now point to evidence, and remaining rows retain their assigned future step, explicit API-only disposition, or named Q02/Q03/Q05/Q09/Q12–Q15 gate. Synthetic property fixtures remain isolated to QA; no application-facing dummy inventory was added.

Manual work: none now. Before release, provide approved terms/privacy/contact copy, operating jurisdiction and responsible-operator details (Q13), and the category retention schedule (Q02). Provider, hosted and final user review remain deferred to Step 20. No provider, migration or deployment occurred. Step 17 is included in commit `01153eb`; Step 19 is current.

## Step 19 local review — 2026-10-20

Reviewed the current local release candidate and ran `pnpm check`, `pnpm test:db` (42 tests), and `pnpm verify:runtime --api-port=14101 --web-port=13101`; all passed. Runtime verification covers the production build and Chromium mobile menu, signup and overflow flows in production and webpack development. During review, corrected a stale expected homepage heading in the runtime verifier and made the chat database test wait for asynchronous lease cleanup before asserting. `git diff --check` passed. The ordinary sandboxed test invocation could not bind localhost (`EACCES`); the same checks passed when rerun with the required local test-server permission. No production deployment, hosted mutation, commit, or push occurred. Step 19 is ready for the review/commit checkpoint; Step 20 remains pending and requires explicit release authorization.

## Chat advisor UI refinement — 2026-10-21

User requested a professional chat redesign and reported unreadable launcher hover colors. Updated chat-advisor.tsx/chat.css with restrained editorial welcome, shared shadcn textarea/buttons, growing composer, icon send/stop controls, quieter cards, and explicit dark launcher hover/focus colors. Corrected Radix dialog positioning/layout selectors and restored the mobile homepage launcher. Preserved streaming, ownership, retry, stop, favorites and visit flows; no backend/schema/provider changes.

Checks: web TypeScript passed; ten chat client tests passed. Isolated Playwright verified a fixture SSE reply, reset, Enter/Shift+Enter, Escape dismissal, desktop and 390/320px floating bounds, visible composer and no horizontal overflow with reduced motion. Screenshots reviewed locally. Provider integration was not exercised. Manual work: none now; native software keyboard and hosted provider checks remain release checks. Local UI scope complete; uncommitted and not deployed.

## Figma navbar refinement — 2026-10-21

Implemented the navbar presentation board supplied by the user (Figma file zwJPvW0x6Q51eQg4I8RuSz, node 6:3), inspected visually in the browser. Ivory surface, editorial wordmark, right-aligned links, bronze builder action, quieter separators, icon mobile trigger and refined sheet spacing. Added shared Radix/shadcn-style dropdown primitives without new dependencies. Header currency selection now shows named currencies, a checked state and keyboard-accessible radio choices; persistence and price behavior retained. Avatar opens a role-aware account menu with profile, builder inventory/admin destinations and existing sign-out behavior. Individuals still have no submit-property action.

Checks: web TypeScript, targeted ESLint and git whitespace checks passed; seven auth/price tests passed. Isolated Playwright passed desktop currency selection/reload, builder/individual visibility, avatar menu, Escape focus return, outside-sheet dismissal and 390/320px mobile overflow checks. Desktop/dropdown/mobile screenshots reviewed. Test corrected its individual-login redirect expectation to the existing homepage route. Manual work: none now. No provider changes, production deployment, commit or push; local UI scope complete.

## Figma profile screens — 2026-10-21

Used the user's Figma file design frame 9:2 screenshot as the visual target. The design-context endpoint did not return layer data because no layer was selected in the Figma desktop session; the visible board screenshot was used to align the role-specific layouts. Updated `/profile` headings and desktop composition for individual and builder roles, with responsive single-column flow. Added adjacent account-appropriate exploration/workspace links while preserving current profile edit, favorites, builder listing lifecycle, and builder-only submission behavior. No API, database, authentication, or external Figma changes.

Web TypeScript check passed. Detailed browser review against the rendered profile was not run in this turn. Manual work: none now. Local changes remain uncommitted and undeployed.

## Refined account UI v2 — 2026-10-21

The user supplied the newer Figma file `HF2fSQYdaGBlExUUbUDYJ9` after the earlier profile board. Its canvas preview covers individual profile, builder profile, inventory and admin pages; this change stays scoped to `/profile`. Added the builder Account settings shortcut to the profile identity, and aligned mobile panel order with the individual/builder frames. Existing identity edit, favorite listings, listing allowance, builder listing review controls, and entitlement-gated submission remain. The Figma design-context endpoint still reports no selected layer, so the implementation is based on the provided board screenshot and existing local components. Web typecheck and `git diff --check` pass. No browser screenshot review, API/database change, deployment, commit or push. Manual work: none now.

## Cross-application UI/UX audit — 2026-10-24

Completed the local source inventory and consistency refinement requested by the user: 29 page files and 49 component files, plus layouts/styles. See UI_UX_CONSISTENCY_AUDIT_2026-10-24.md for section coverage, findings, changes and boundaries. Added functional Geist heading rules alongside retained Georgia editorial titles; consistent account panels/footer, destructive actions, loading/error/empty states, mobile table labels, touch targets, reduced-motion rules and shared catalog/agency pagination. Settings plan removal now has an accessible named confirmation; Radix description association and controlled-dialog focus restoration were verified in the development fixture. No plan or other data was removed.

Final web typecheck and ESLint passed; formatted changed TSX/CSS files and git diff --check passed (only repository CRLF conversion warnings). Guest desktop checks covered 14 public routes without horizontal overflow; home/component preview also inspected. At 390px, home, catalog, agencies, chat, recovery, design-system, property preview and login had no horizontal document overflow. Mobile login screenshot visually reviewed; input font16px. Browser viewport reset. Signed-in role data, payment/provider integration, native accessibility and all interaction combinations remain unverified in this pass. Subscription role eligibility/payment recovery gaps and legal/content release requirements are documented, not declared fixed.

Status: audit and shared local UI corrections complete; comprehensive authenticated/device release acceptance remains partial. Manual work: none now. Before release, owner-approved legal/operator/retention content and authorized real inventory/media are required; native-device and hosted/provider acceptance also remain. These do not block local UI review; Step20 release remains pending. Existing unrelated changes preserved; no migration, production mutation, deployment, commit or push.

## Builder viewing request access — 2026-10-24

Added builder-only `/requests` page and avatar/workspace navigation so listing owners can read property-detail viewing enquiries and chatbot site/video-tour requests. `GET /properties/my-viewing-requests` combines both persisted sources with pagination and restricts results in SQL to the authenticated builder's undeleted property rows. Cards show property, requested visit type/date/time, requester contact, optional note and receipt date. The UI explains that the requested slot is not confirmed and Luxora does not send an alert; builders contact the requester directly. No appointment was marked confirmed and no notification service was added. Added strict shared response schemas and updated API/product/parity documentation. No schema or data migration.

Checks: contracts and API TypeScript builds, web TypeScript, full web ESLint and git whitespace check passed. API compilation initially exposed a missing empty `matches` list in an existing chat replay presentation; added the required field so the workspace build completes. No integration tests or signed-in browser interactions were run here, no request records were accessed or modified, and no hosted deployment occurred. Status: implementation complete locally; authenticated and database-backed acceptance remains partial. Manual work: none now. Before release, verify a real builder's request list on local/hosted data and confirm there is no unauthorized cross-owner visibility. Separate email/push alerts are not implemented and require a future explicit scope request.

## Viewing request confirmation UI — 2026-10-24

After a viewing request saves, the property-detail dialog closes and its action becomes a disabled “Requested” button with a check icon. The chatbot visit form also closes on success and its card action changes to Requested. Failures leave forms open for correction/retry. Web typecheck and ESLint passed. No request was submitted during verification; state is client-page-only and does not query prior requests after reload. No API/database change.

## Canonical city identity — 2026-10-25

Implemented the user's requested GeoNames-backed location correction. New shared contracts, two reference tables, city foreign keys on properties/developments/assets/offices, Nest suggestions and identity validation, and a shared accessible city picker now connect property authoring, inventory, homepage/catalog/price filters and chat. Canonical internal UUIDs distinguish cities; aliases such as Bangalore resolve to Bengaluru. New writes derive labels on the server, regional ambiguity requires a selected identity, and chat location changes/clears discard stale IDs and regions. Geoapify still finds property coordinates, using structured address fields. No city centroid is substituted for a property position.

Applied migrations 0024 and 0025 only through the local guard. Imported 236,652 GeoNames settlements and 1,163,407 normalized names; repeat import preserved source mappings and made no additional listing assignments. Six of 320 listings were linked confidently; 312 records with missing coordinates and two ambiguous records remain unchanged in `.artifacts/geonames/location-review.json`. Safe legacy search compatibility recognizes unambiguous aliases without persisting inferred coordinates/identities. The read-only verifier confirms five city foreign keys, two protected tables and 26 migration entries. Reference tables/indexes occupied approximately 264 MiB. Current schema snapshot 0025 was generated offline and compared with the compiled schema with no migration delta.

Checks passed: root lint/typecheck, final scoped API lint/build, 23 standard API unit/HTTP checks, 65 database/HTTP checks and 25 frontend/shared checks. After the final location-reset correction, six location checks and nine chat unit checks passed again. An ad hoc combined unit+DB run hit the existing 100 ms mock Ollama request timeout under load; the unchanged test passed in both standard-suite and focused runs. No real provider integration is claimed. Browser review confirmed Bangalore suggestions, keyboard selection/country autofill, city-ID URL navigation, legacy results and 390px bounds without document overflow; temporary viewport override was reset. Screenshot: `.artifacts/location-selector.png`.

Status: local feature complete; historical-coordinate cleanup and hosted acceptance remain partial. Manual work now: no new keys or local setup required. Review uncertain legacy records before treating their map positions as complete; this does not block code review or using the corrected authoring/search flow. Before a separately authorized release, check database capacity, migrate the hosted schema and import reference data before deploying matching API/frontend code. These are Step 20 release gates; no hosted data mutation, deployment, commit or push occurred. Runbook: LOCATION_DIRECTORY.md.

## Builder request tracking — 2026-10-24

Added persistent To contact / Contacted / Finished workflow for both property viewing enquiries and chatbot site/video tour requests. Migration `0023_viewing_request_workflow.sql` adds status and status-updated timestamps, defaults existing/new rows to To contact and constrains valid states. The builder-only API update uses the authenticated owner and an owned, non-deleted property subquery; the list returns source identifiers, status-filtered pages and global per-status counts. `/requests` now has stage filters, counts, badges and a shared select to update each record. Status only tracks follow-up and does not imply an appointment is confirmed.

Checks: contracts/API builds, web TypeScript, targeted ESLint, `git diff --check` and migration journal JSON validation passed. The gated `db:migrate:local` command applied the migration only to `luxora_estates_local`; read-only `db:verify:local` confirmed nineteen tables and twenty-four migrations. No owner-authenticated persistence/authorization interaction was run. Local implementation complete; signed-in interaction acceptance partial. Manual work now: sign in as a builder and review status updates in `/requests` (local migration is already applied; this is review, not a blocker to code review). Before hosting, deploy the migration through the authorized release migration process. No hosted database change or deployment occurred.

## Fictional client-demo inventory and media — 2026-10-25

Prepared the existing reserved 300-property local demo fixture instead of inserting duplicate listings. Expanded its inventory to 100 India / 200 international listings across the US, UK, UAE, Australia, Canada, Spain and Portugal; linked 45 canonical GeoNames cities; varied supported property types, illustrative specifications, features, prices and sale descriptions. Added 23 explicitly fictional builder/organization profiles using reserved demo identities and non-deliverable `example.test` emails. Preserved the first six existing listing IDs, owners and workflow statuses, replaced their pretend street/postal details with a clear demo placeholder and cleared city-centre coordinates. Their legacy image attachments remain available to the admin workflow but are no longer repeated in public property galleries. Separate chatbot fixtures remain unchanged.

Downloaded and attached 300 distinct Pexels stock photos (unique source IDs and SHA-256 content hashes), plus three Pexels stock videos on three listings. All have listing-visible illustrative/not-this-property disclosure; the source manifest records each Pexels page, credit metadata and license. The selected files live under ignored `apps/api/.local-media/`; `data/demo/client-demo/` contains the import guide, inventory and media manifests. The new `db:seed:client-demo:local` command strictly requires local development and the exact localhost `luxora_estates_local` database; it refuses hosted URLs. No real listing, real seller, login, customer enquiry, payment, subscriber or consent data was created. No production/Supabase mutation, deployment, commit or push occurred.

Verification: repeat import created no duplicates. It reported 300 labeled listings (100 India, 200 international), 45 canonical cities, 23 builders, 300 image links with 300 distinct image checksums, 3 video links and 303 media assets with rights confirmed for the Pexels demo stock. The importer validated local image/video signatures; one photo was visually inspected. Read-only local database verification passed with 300/320 listings canonically linked (the other 20 records are outside this target set). The local API returned `ready`, the updated detail had one cover image and one video, and JPEG, PNG and MP4 routes served successfully. API lint and build, Prettier checks, and `git diff --check` passed. No end-to-end browser visual review, production/Supabase operation, commit or push occurred.

Manual work now: none to use the data on the local app. Before a hosted client demo, separately decide whether to publish fictional demo inventory, then use a guarded hosted import and upload the matching ignored media assets to the private Supabase bucket. Do not point the local importer at Supabase or production.

## Client-demo listing titles — 2026-10-25

Removed the visible `[DEMO]` prefix from the 300 reserved client-presentation listing titles for cleaner cards and search results. Kept the fictional/illustrative disclosure in descriptions and stock-media captions. The guarded local importer now applies the clean titles, remains idempotent, and continues to leave separate `[DEMO CHAT]` chatbot fixtures untouched. Supabase/production data was not changed. Manual work: none; refresh the local app after the local update.

## Isolated hosted client-demo import preparation — 2026-10-25

Added a separate guarded hosted importer for the 300 clean-title fictional client-demo listings. It targets only a Supabase project explicitly marked isolated and different from the configured production project, requires a private Storage bucket, backup acknowledgement and project-specific import confirmation, validates all local media hashes/signatures and listing disclosures, resolves canonical city IDs from the target directory, uploads 300 distinct photos and three videos, then transactionally inserts 23 non-loginable builder profiles, 23 organizations/memberships, 300 available demo-project listings and 303 media links. Replays are read-only only when every reserved record matches; conflicting/partial IDs are refused. Updated hosted migrations to honor `DB_TLS_CA_FILE`. Added a non-secret demo environment template and Git Bash runbook. No Supabase database, Storage bucket, production resource or deployment was changed.

Validation passed: hosted package validation confirmed 23 fictional builders, 300 listings, 300 distinct image checksums, three videos and required disclosures; Node syntax checks, API lint/build, scoped Prettier check and `git diff --check` passed. No hosted preflight/import or migration was run. `apps/api/.env.local` was inspected without displaying secrets and still points to the existing production project while `APP_ENV=local`. Created ignored `apps/api/.env.demo.local` from the template; it contains placeholders only. Manual work then: replace those placeholders with the new isolated demo project's values, ensure its migrations, full location directory and private bucket are configured, then run the documented read-only preflight. This was superseded by the user's subsequent direction to import into the Supabase project configured in `.env.local`.

## Fictional client-demo data imported to current deployed Supabase — 2026-10-25

The user explicitly directed the client-demo dataset into the Supabase project configured in `apps/api/.env.local`, which is the project currently used by the deployed app; they plan to create a separate production database later. The target project reference was verified as `vpjiktgfdagymwidarsq`. To preserve existing listing/location fields, added only the 45 needed canonical GeoNames city rows and aliases (the general location importer also rewrites existing records and was not used). The read-only preflight then confirmed 35 application tables, all 45 canonical city mappings, 23 builders and organizations, no reserved-ID conflicts, and a private media bucket.

Imported 23 fictional, non-loginable builder profiles, 23 organizations/memberships, 300 fictional available listings across India and seven international markets, 300 distinct illustrative stock photos and three illustrative videos. Supabase Storage accepted all 303 uploads; database post-insert verification confirmed 300 properties, 303 assets and links, full image coverage and 300 unique image checksums. A subsequent read-only replay check exposed an importer-only bug: the organization equality check expected snake_case keys while receiving camelCase. Corrected the checker (no database rows changed) and reran preflight successfully: `alreadyImported: true`, with all rows matching the package. A separate Storage response compatibility fix treats only Supabase's HTTP 400 `not_found`/404 body as a missing object.

All 300 titles omit a demo prefix for presentation, but descriptions and media captions disclose fictional/illustrative content. These are not real available properties or builder businesses; they are now in the database serving the currently deployed app. No customer, account, payment, consent or viewing-request data was imported. No migrations, deployment, commit or push occurred. Relevant package guide: `data/demo/client-demo/README.md`.

Status: requested data import complete and replay-verified. Manual work now: open the deployed Vercel site (not only localhost) and refresh the property pages to review the records and media. No additional keys or database steps are needed for this import. The live app currently displays fictional demo inventory until the planned database separation; do not present these records as genuine listings.

## Local runtime restored after hosted import — 2026-10-25

The local API had stopped because apps/api/.env.local retained the hosted Supabase DATABASE_URL while APP_ENV=local; the environment schema deliberately rejects that combination. The existing frontend was still occupying port 3000, so a second pnpm dev also failed with EADDRINUSE. Preserved the Supabase settings in ignored apps/api/.env.supabase.local, restored DATABASE_URL from the existing local credentials with the correct database name luxora_estates_local (the .env fallback had a truncated database name), selected local media storage, and removed hosted TLS settings from the active local environment. Restarted only the verified Luxora development process tree. No application source, database records or deployment settings changed.

Verified the existing local database contains 320 properties. Actual HTTP requests returned 200 for the homepage, database readiness (status ready), paged property listing endpoint and a local JPEG media route. The development process remains running. The deployed Supabase import remains intact. Git confirms the environment backup is ignored. Status: local runtime restored. Manual work now: refresh http://localhost:3000; no additional environment values are required.

## Full deployed city directory imported — 2026-10-25

The user authorized importing the remaining city/search-alias reference data into the deployed Supabase project vpjiktgfdagymwidarsq. Saved and verified the prior 45 city rows and 2,322 alias rows in the ignored .artifacts/hosted-location-backups directory before importing. Added --reference-only and an explicit --env-file selector to import-locations.mjs so this operation uses the ignored hosted connection backup without changing the active local settings, and skips all property/organization/development/asset reconciliation. Existing project-specific target, TLS, operation confirmation and backup gates remain active. Added progress reporting and final table counts.

Imported the complete prepared GeoNames cities500 snapshot: 236,652 populated places and 1,163,407 normalized search aliases. Post-import read-only verification confirmed these totals, zero orphan aliases, preservation of all 45 previous city UUIDs, and all 300 imported available listings retaining their city links. Database size after import was 258,291,379 bytes. The deployed API returned HTTP 200 with matches for Bhimavaram (India), Tokyo (Japan) and Paris (France and other matching locations). Source coverage is the prepared cities500 global directory, not every village, neighborhood or street in the world.

Scoped importer ESLint, Prettier and git whitespace checks passed. Updated LOCATION_DIRECTORY.md with the reference-only operation. No application records were reconciled, local database/settings changed, migrations applied, deployment made, commit or push performed. Status: requested full reference-data import complete. Manual work: refresh the deployed site to use the expanded city suggestions; no new API key or environment variable is required.

## Reviewed import tools and mobile advisor PR preparation — 2026-10-25

Completed the requested push-readiness fixes. Extracted the hosted demo target guard into a pure, tested module. Every hosted mutation, including the existing-project import and canonical city preparation, now requires both a matching verified-backup acknowledgement and exact operation/project confirmation. Added an explicit --settings-file selector restricted to private environment filenames, so the preserved hosted settings can be used without replacing the working local environment. Updated the guide with that separation, the required existing 300-row local fixture and ignored media prerequisites; removed a duplicate template-copy command that could overwrite completed settings. Formatted research snapshots and made the research generator format those outputs on regeneration. Real secrets/media/backups remain ignored.

Included the user's additional mobile full-screen advisor request. Mobile and short landscape workspaces now follow visual viewport height and scroll offset, reserve only the visible site-header area, and keep the composer against the visible bottom when the keyboard opens or the browser pans. Reduced the placeholder and mobile helper text while retaining the AI notice, Privacy link, message count and accessible controls. Ten Chromium viewport cases passed across 320px, 390px, landscape and desktop, with fixture SSE and real local property cards: keyboard resize, panning, dismissal, composer bounds, horizontal overflow, message space and cleanup on navigation. The keyboard-sized screenshot was visually reviewed. These simulate viewport events; physical Android/iOS keyboard acceptance remains a release check. The separately reported deployed visitor-cookie follow-up issue is not fixed by this UI change.

Validation: full lint, production build, 51 unit/HTTP checks, offline validation of the 300-listing/303-media package, and scoped formatting/whitespace checks passed. Generated Next.js next-env.d.ts changes are excluded from the commit. No hosted data mutation or deployment was performed for these fixes. Status: implementation and local verification complete, preparing the user-authorized commit/push/PR to main. Manual work now: none; later the owner reviews/merges the PR and checks the keyboard on a physical phone after deployment. The deployed same-origin chatbot proxy remains a separate pending fix.

## Guest chatbot follow-up cookie fix — 2026-10-25

Confirmed the reported deployed topology failure using different browser/API sites locally: a credentialed direct request to the API returned 200 for the first message and 401 for its follow-up when the Lax visitor cookie could not cross sites. Implemented a same-origin Next.js POST /api/chat streaming adapter that forwards to the configured NestJS API and returns only the host-only visitor cookie to the website origin. It preserves bearer authentication, raw SSE streaming, upstream status/retry metadata, request cancellation and the signed conversation ownership checks; it rejects foreign origins, non-JSON and requests over 16 KiB. It does not relay caller-supplied forwarding headers or unrelated cookies. No new environment key is needed.

The browser chat client now uses /api/chat in both local and hosted modes. Old guest caches tied to the previous API-host cookie reset once using a transport marker; new guest conversations resume after reload, and existing authenticated caches remain valid. Updated the existing browser verification intercepts to the website endpoint. Added focused proxy and cache-migration unit coverage plus a real-browser reproduction/acceptance script using only the local database and deterministic property intents.

Validation: pnpm check passed (lint, all type checks, full formatting and 57 unit/HTTP tests); production build passed and includes the dynamic /api/chat route. Against both development and compiled production servers, the direct cross-site sequence reproduced 200 then 401, while proxied search, details, more results and details after reload returned four 200 responses using the same conversation token. A separate browser reusing that token received 401. Verified the website-domain HttpOnly Lax cookie and reran all ten mobile viewport checks. The browser test uses real local property data and no AI provider calls. No hosted database data, provider keys or Render settings were changed.

Status: source fix and local production-runtime verification complete; preparing the follow-up PR because PR #3 is already merged. Manual work: merge the reviewed follow-up and allow Vercel to deploy the frontend, then test consecutive guest messages on the deployed site. No new keys or database migration is required. The deployed site continues to use its prior code until that frontend deployment succeeds.

## Environment cleanup — 2026-10-28

User requested removal of unwanted environment files. Removed ignored API .env fallback, old .env.temp and unused .env.demo.local placeholder file. API runtime and local helpers now load only .env.local by default. Preserved active frontend/API .env.local, tracked example templates and the separate ignored .env.supabase.local hosted import settings. Hosted imports retain explicit file selectors and platform variables retain priority. No credentials were printed or changed, no database writes/deployment performed. Manual work on another computer: pull the eventual code update, keep required API settings in .env.local and restart. Validation: API typecheck, API lint and git whitespace checks passed; changed files formatted with Prettier.

## Simplified environment templates — 2026-10-28

Removed separate API/web production example files and API demo example at user request. Retained one .env.example per app for onboarding. Updated template comments and environment setup documentation with hosted dashboard overrides instead of references to removed templates. Historical entries above describe the earlier file layout. Active private environment files unchanged; no code/runtime behavior change for this cleanup. Validation: removed-template references checked in active setup instructions; no executable tests required. Manual work: none.

## Environment cleanup PR validation — 2026-10-28

Created codex/simplify-env-configuration from freshly fetched origin/main. Full lint and all type checks passed. All 57 unit/HTTP tests passed when rerun outside the sandbox after localhost EACCES restrictions. Changed source formatting and secret scan passed. Whole-working-tree format check reported 283 unchanged Windows checkout files; confirmed committed CI workflow is formatted while its checkout triggers a warning, consistent with CRLF checkout conversion. No mass formatting changes included. Generated next-env.d.ts change excluded. No deployment, provider calls or database mutation performed. Manual work after PR review: owner merges; other clones update and keep all required settings in .env.local. Hosted dashboard variables remain authoritative.
