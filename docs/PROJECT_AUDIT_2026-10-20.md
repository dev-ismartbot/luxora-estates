# Luxora project audit — 20 October 2026

Review of the current local branch, including uncommitted setup/research/demo tools, and read-only deployed endpoints. This report records findings and proposals; it does not authorize migrations, new product scope or a rewrite of the locked 20-step plan. No hosted mutation or product-code fix was performed during this review. Provider dashboard secrets/settings, production DB grants and real payment/OAuth/storage behavior have not been inspected. This is not a claim that every possible defect has been found.

## Current evidence

| Check | Actual result |
|---|---|
| Live Vercel homepage | HTTP 200, current editorial heading |
| Live API readiness | HTTP 200, database ready |
| CORS from actual Vercel origin | Exact origin and credentialed CORS returned |
| Live `/auth/csrf` | HTTP 503 DEPENDENCY_UNAVAILABLE; code calls `requireEnabled()` before any DB operation, confirming hosted auth is disabled |
| Live `/auth/providers` | `google:false` |
| Live `/rag/ready` | `configured:false`, `providerConfigured:false`; Groq selected |
| Local `pnpm check` | Lint and types passed; formatting failed in four generated research files, so combined command stopped before tests |
| Separate `pnpm test` | 19 API/tooling tests and 24 workspace/client tests passed |
| `pnpm test:db` | All 42 local PostgreSQL/HTTP integration tests passed; OAuth/payment/inference fixtures do not prove real providers |
| `pnpm verify:runtime --api-port=14101 --web-port=13101` | Production build passed; production and webpack development HTTP/mobile menu/signup-navigation/overflow checks passed |
| Targeted validation probes | Negative bedroom/bathroom inputs accepted; reversed large numeric price range accepted; form number conversion loses integer precision |
| Local DB settings | FREE_PROPERTY_LIMIT is 50; one password-bearing active admin exists alongside a passwordless demo admin |
| Local environment presence | JWT, Google, Groq, DB and Geoapify values present; no secret values included here. Hosted configuration is independent |

## Confirmed defects and implementation limitations

1. **P1 — Upload transport conflicts with hosting.** `apps/web/src/app/api/upload/route.ts:4` accepts roughly 30 MiB and the form sends files through this function. Vercel Functions cap request/response payloads at 4.5 MB. The 5 MiB profile-photo allowance is also larger than that route can safely receive. Backend-only 30 MiB tests pass while the deployed browser path can return 413. Fix the authenticated upload transport, for example direct authenticated Nest uploads with origin checks or a reviewed signed-storage flow; preserve server ownership/signature validation. Do not silently weaken the product limit. [Vercel limit](https://vercel.com/docs/functions/limitations).
2. **P1 — Earlier file selections are discarded.** `property-form.tsx:437–445` already has `multiple`; its change handler keeps previously uploaded entries but drops all previous unuploaded selections. Selecting photo A and later photo B loses A. Preserve the queue, deduplicate, add per-item previews/removal/order/cover selection, and show validation before upload. No drag/drop, per-file progress or pending-file preview manager currently exists.
3. **P1 — Deleted builder media remains public by URL.** `media.service.ts:88–104` checks property status/deletedAt but not the builder's deletedAt for listing media. `users/account-deletion.service.ts` soft-deletes the owner without changing property status. Discovery hides that owner, but the media content path can continue returning images. Apply the same visibility predicate to listing detail, media and chat. This is a code-path finding, not a production exploitation attempt.
4. **P1 — Negative room counts accepted.** `packages/contracts/src/property.ts:37–38` only requires integers; UI inputs lack nonnegative minima and DB columns lack matching constraints. Local contract probes accept -3 bedrooms and -1 bathrooms. Reject negatives consistently in contract, UI and DB; allow zero only where meaningful (e.g. studio or land). Do not impose invented commercial maxima.
5. **P1 — Public search loads all matching inventory before pagination.** `properties.service.ts:317–343` retrieves visible rows and all matching media, filters/converts budget and radius in application memory, then calls `slice`. A 12-item response can process thousands of listings. Admin active/pending/owned queues are also unpaginated and call `owned()` repeatedly, producing multiple DB queries per listing. Move appropriate filters/page bounds into SQL, batch joins, and measure query plans. Add the necessary property/media indexes; current migrations lack core owner/status/location indexes on properties.
6. **P2 — Money validation/form conversion uses floating point.** The input form `money()` uses Number/multiplication/toFixed and range validation compares Numbers. Local probe: minimum 9007199254740993 and maximum 9007199254740992 is wrongly accepted; form conversion changes the former amount. Database range checks reject the invalid range later. Reuse the existing decimal/BigInt money helpers for authoring and validation. This is an edge-case precision bug, not a claim all normal prices are wrong.
7. **P2 — Geocoding blocks every edit and has no request deadline.** `property-form.tsx:97–114,150` always calls geocode, including unchanged addresses, using fetch without AbortSignal.timeout. A stalled provider can hold the submit state; an outage can block unrelated edits. Reuse verified unchanged coordinates, add timeout/recovery and let users confirm a location before upload. Final full input validation happens after uploads, allowing invalid forms to leave unattached files.
8. **P2 — Mixed component systems.** Chunk 1 intentionally uses shadcn/ui, while forms/admin/detail dialogs still use `components/ui.tsx`, raw controls and multiple button conventions. Adoption was deliberately limited earlier, so this is a consistency gap rather than a broken promise for all chunks. Standardize shared semantics, dimensions, errors, dialogs and focus behavior before broad polish.
9. **Resolved during commit preparation — Generated research formatting.** `all-tables-plan.json`, `properties-300.json`, `review.html`, `summary.json` initially failed Prettier. These recent generated files have now been formatted, and the generators use the repository's Prettier configuration for JSON/HTML output. The subsequent full `pnpm check` passed, including 43 API/tooling/client tests. The table above records the original audit run; this paragraph records the later correction.
10. **P2 — Listing-type, feature and geography identity is free text.** Variations such as Flat/Apartment or Dubai/Dubai City become separate filter values. There is no country-aware postcode validation; postcode is mandatory even for markets without conventional postal codes. Normalize identity codes and preserve display labels/local forms. This is a schema/product limitation requiring accepted contract changes.

## Security and deployment risks needing verification

- **Supabase Data API isolation: high-priority conditional risk.** No app migration enables RLS or revokes Data API roles. Whether records are exposed depends on actual grants and enabled API schemas; newer Supabase projects may omit default grants. Inspect the actual settings before claiming an exposure. Nest-only data should be inaccessible to anon/authenticated Data API roles. Use reviewed grants/RLS or disable exposure of this application schema while keeping Storage working. Never solve this by adding broad public policies. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [default-grant change](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically).
- **Proxy-aware rate limits.** `application.ts:19,51`, auth, public forms and chat use socket.remoteAddress with trust proxy disabled. On a proxy platform this identifies the proxy rather than a stable end user. Several users may share quotas, and different replicas have separate counters. Verify Render topology and implement a bounded trusted proxy chain; blindly trusting arbitrary X-Forwarded-For would introduce bypasses.
- **Cross-site auth.** The Vercel/Render domains differ. Hosted cookie `none` is required for current cross-site fetches but browsers can still block third-party cookies. A working CORS response does not prove refresh/OAuth works in Brave, Safari or privacy modes. A reviewed same-origin auth transport is a useful no-custom-domain option. [Browser behavior](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies).
- **Readiness is connection-only.** SELECT 1 does not check schema version, auth, bucket access, provider validity or business settings. Keep liveness separate and add meaningful release smoke checks/readiness diagnostics without exposing secrets. Render currently uses liveness as its health check.
- **Free hosting availability.** Render free services sleep after 15 idle minutes and may take about a minute to restart. This is a platform limitation, not a key error. It affects first search/login/chat response time. The free setup is useful for demos but does not establish an enterprise availability target. [Render free limits](https://render.com/docs/free).
- **DB TLS/privilege configuration.** The runtime passes DATABASE_URL directly to pg without explicit verified CA policy. Connectivity success alone proves neither certificate verification nor least-privilege access. Migration uses verified TLS and a different operator role; confirm the actual runtime URL/TLS/user settings separately. Never log URLs or disable TLS verification to mask trust errors.
- **Release controls are dashboard-unverified.** GitHub required checks, Vercel protection, Render rollout, branch author identity, restore tests, cost controls, incident ownership and rollback compatibility still require evidence. Recent setup/demo/research changes are uncommitted on the local feature branch and are not represented by the hosted main release.

## Professional product gaps

Detailed database direction is in `ENTERPRISE_DATA_MODEL_PROPOSAL.md`. This is a proposal, not automatic implementation scope.

| Area | Change needed |
|---|---|
| Property identity | Distinguish developments, buildings, individual units/land and marketing listings; current one-row model mixes them |
| Real property specifications | Typed area with measurement basis, land area, floor/total floors, furnishing, parking, tenure, construction/possession status, configuration, verified amenities and floor plans where relevant |
| Media UX | Persistent multi-select queue, cover/reorder/remove, thumbnails, captions/alt text, floor-plan classification, video poster, upload retry/cancel/progress and gallery keyboard/fullscreen support |
| Location and discovery | Canonical country/city/locality IDs, map/location confirmation, precise versus approximate display, area/amenity/furnishing/possession filters, map search and user-currency budget |
| Authoring | Draft save/resume, section completion, field-level errors, duplicate detection, review preview, stable IDs, explicit publish/unpublish/sold/expired lifecycle and stale-listing policy |
| Buyer experience | Accessible map/gallery, clear verified/last-updated/source status, native currency and area units, consistent saved listings, stronger empty/loading/error/retry states |
| Builder identity | Separate organization/company/branch profiles from personal accounts; verification evidence and scoped membership are future enterprise requirements |
| Admin operations | Bounded queues, side-by-side change review, reason and reviewer evidence, concurrency conflict handling, traceable access and a defined operator process for stored enquiries/visits |
| Design system | Broader shadcn adoption after approved scope, consistent typography/spacing/validation, mobile forms/filter drawers, reduced motion and representative assistive-technology testing |
| Account recovery | Password recovery, verified contact flows and stronger admin authentication need a designed transactional-email/security scope; currently absent |
| Legal and inventory trust | Real operator/contact/jurisdiction/privacy/terms/retention, licensed media and seller authority. Current legal pages explicitly remain drafts |
| Operations | Measured availability/latency, backups and restore tests, upload/provider limits, safe error-stage diagnostics, query performance, data export/deletion policy and payments recovery |

Do not add rental authoring, a CRM/inbox, campaign email, calendar scheduler, analytics, notifications, a user-facing role editor, vector DB or automatic agent handoff as implied work. These remain outside approved scope; a later explicit scope decision is required if desired.

## Manual setup: exact environment checklist

Do not overwrite working secrets. Presence in local files does not configure Render/Vercel. No actual secret values are included below. Dashboard status marked unverified means not inspected, not necessarily missing.

### Vercel → frontend project → Environment Variables → Production

| Key | Intended value | Status/action |
|---|---|---|
| APP_ENV | `prod` | Verify; otherwise validation defaults to local |
| NEXT_PUBLIC_API_URL | `https://luxora-estates-api.onrender.com/api/v1` | User reports set; verify latest build uses it |
| NEXT_PUBLIC_GEOAPIFY_API_KEY | Geoapify browser/public key | User reports set; restrict allowed origins/quota and test actual geocoding |

Use Config for public values. Redeploy frontend after changes. Do not add JWT, Groq, database, Google client secret or Supabase service-role credentials here. Next sets NODE_ENV itself.

### Render → API service → Environment

| Key | Intended value | Status/action |
|---|---|---|
| APP_ENV | `prod` | Existing hosted service starts; verify exact value |
| NODE_ENV | `production` | Verify |
| HOST | `0.0.0.0` | Default matches deployment |
| PORT | Render-provided value | Leave platform-managed |
| FRONTEND_URL | `https://luxora-estates-eta.vercel.app` | Live exact-origin CORS passed; no trailing slash/path |
| DATABASE_URL | Existing Supabase session connection string | Connected; retain working value; review TLS and runtime role privileges |
| AUTH_ENABLED | `true` | **Required: currently disabled** |
| JWT_SECRET | Stable securely generated server-only secret, at least 32 characters | Required before enabling auth; do not regenerate each deploy |
| AUTH_COOKIE_SAME_SITE | `none` for current cross-site topology | Explicit setting required when hosted auth enabled; test privacy browsers; env alone may not solve blocking |
| MEDIA_STORAGE_DRIVER | `supabase` | Startup now passes; retain |
| SUPABASE_URL | `https://vpjiktgfdagymwidarsq.supabase.co` | Match the actual verified project |
| SUPABASE_SERVICE_ROLE_KEY | Matching project's server-only service-role credential | Presence implied by startup; actual bucket write/read untested |
| SUPABASE_MEDIA_BUCKET | Exact private bucket name, e.g. `luxora-media` if created | Verify private bucket, MIME policy and size allowance |
| GOOGLE_CLIENT_ID | Matching Google Web OAuth client ID | Hosted Google not enabled; configure complete set |
| GOOGLE_CLIENT_SECRET | Same client's server secret | Render only |
| GOOGLE_CALLBACK_URL | `https://luxora-estates-api.onrender.com/api/v1/auth/google/callback` | Register this exact URI in Google Console for current topology |
| CHAT_PROVIDER | `groq` | Live endpoint confirms selected |
| GROQ_API_KEY | Server-side Groq key | Hosted provider currently not configured |
| GROQ_MODEL | `qwen/qwen3.8-27b`, subject to account availability and evaluation | Current configured default; supported model documentation checked; no inference tested |
| GROQ_FAST_MODEL | Optional compatible supported model | Leave absent to avoid inventing a second model requirement |
| CHAT_SESSION_SECRET | Optional separate stable secret, minimum 32 characters | JWT_SECRET can supply purpose-derived signing; not mandatory when correctly configured |
| RAZORPAY_KEY_ID | Test key first, `rzp_test_...` | Needed only if enabling paid checkout |
| RAZORPAY_KEY_SECRET | Matching test server secret | Needed with key ID |
| RAZORPAY_MODE | `test` | Must match key prefix; real-money testing needs separate authorization |

LinkedIn remains API-only: configure LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET and LINKEDIN_CALLBACK_URL together only if testing that integration. No missing UI should be added. Keep existing infrastructure timeout/pool/rate defaults unless measurements justify adjustment. NODE_EXTRA_CA_CERTS was used only in the local migration terminal; do not assume it configures Render. RELEASE_* setup flags are operator-shell values, not normal frontend configuration.

### Other manual actions and known completed work

- Completed: Vercel and Render deployed; API DB connectivity verified live; user-reported migration created 19 hosted tables and journal; local demo has 300 fixture properties; local FREE limit is 50 and a usable local admin exists.
- Required for hosted auth: set auth values together, register/sign in using the real operator account, bootstrap first admin using the guarded tool after confirming no existing active admin. A demo admin without a password is not a working live operator account.
- Required for hosted authoring: configure FREE_PROPERTY_LIMIT in live Admin → Settings. This is a DB business setting, not an environment variable. Local value 50 does not set hosted value. Hosted value has not been inspected.
- Google: complete production client/consent settings, exact callback, allowed origins as required by provider, and actual browser flow. Local credentials working does not verify hosted login.
- Supabase: verify the intended private bucket with a real authorized image, Data API grants/RLS exposure, backups and restore procedure. Do not insert fictional payment/customer/activity fixtures into real production data.
- Paid plans: operator-approved plan prices/currencies/limits/durations, provider test checkout/verification/recovery, then separately approved live activation. No need to configure Razorpay if payments are deferred.
- Content and operations: operator identity/contact, terms/privacy, retention schedule, authorized property data/media, real builder authority and operating ownership still pending.
- Device acceptance: full authenticated profile/authoring/admin workflows, small and large uploads, third-party-cookie browsers, keyboard/screen-reader use, mobile media selection and slow-network recovery remain unverified. Existing runtime navigation checks do not cover every page/action.

Priority: enable and verify hosted auth/AI configuration; resolve upload/media/security defects; normalize the property/project/unit model and professional form/media flows; then extend country/organization functionality through explicit accepted requirements. No new numbered phase is introduced by this audit.
