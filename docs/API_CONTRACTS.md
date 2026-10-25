# Rebuild API contracts — Step 1 working baseline

Based on S1 and the supplied E–F proposal (S2). This is a consolidated contract, **not generated OpenAPI, implemented endpoints or recovered legacy DTOs**. Exact schema/transport conflicts in OPEN_QUESTIONS.md must be settled before implementation. Backend prefix is `/api/v1`; `/api/upload` remains the Next.js exception.

## Shared conventions
- JSON except multipart upload/provider callbacks/SSE. UUID application IDs; string provider IDs.
- ISO 8601 UTC timestamps; date-only appointments remain `YYYY-MM-DD` with a requested local time if supplied.
- Listing money uses decimal strings; payment order amounts use integer minor units. Never use a invented zero amount for contact pricing.
- Proposed success `{data: ...}` and optional pagination `meta`; failure `{error:{code,message,fields?},requestId}`. 204 has no body. OAuth redirects and streaming are exceptions.
- Validate supported fields and enums; reject unknown mutation fields. Serialize explicit allowlists; never expose secrets/hashes/refresh credentials/private chat state.
- Statuses: 200 read/update/replay; 201 create; 202 verification pending; 204 delete; 400 invalid; 401 missing/expired auth; 403 forbidden; 404 missing/unavailable/other-owner resource; 409 duplicate/invalid transition/quota/idempotency conflict; 410 retired upgrade; 413 too large; 415 unsupported media; 429 throttled; 502/503 dependency failure.
- One shared refresh attempt for simultaneous 401s, one request retry, clear auth and redirect `/login` if it fails. D50 selects transport and server revocation; hosted cookie attributes require origin testing.
- Approved schema direction: persist only hashes of opaque refresh sessions; access tokens are short-lived. Account and listing deletion is soft, referenced rows use restrictive FKs, and no permanent cleanup occurs before retention is defined. D50 selects initial configurable token lifetimes; Q02 retains the business retention gate.
- Idempotency-Key applies to create-order and persisted public forms: scope per endpoint, compare canonical payload on replay, return the same result for the same payload and 409 for a changed payload; retain keys with their records until Q02 permits cleanup (D46/D49).
- Transactions/locks enforce allowance, request resolution and once-only payments. Public visibility is always approved, undeleted, nonrevision, not deletion-pending.

Step 5 implements the shared envelope/error, strict-validation pipe, explicit serializer and default-deny guard infrastructure; domain DTOs/endpoints remain pending. `GET /health/ready` is a technical connectivity probe: 200 `{data:{status:"ready"}}` after `SELECT 1`, or generic 503. Liveness at `GET /health` remains independent of the database. Both paths use `/api/v1`; readiness does not verify migrations or providers. See `STEP_5_VERIFICATION.md` for local checks and operational defaults.

## Shared DTOs (proposed names)
| DTO | Contents |
|---|---|
| PublicBuilder | id, name, photoUrl, bio, allowlisted public contact fields, company, specializations, createdAt |
| OwnProfile | public profile plus email, role, effective plan, propertyLimit, postedCount, remainingAllowance, planExpiresAt |
| Plan | id, name, price, currency, propertyLimit, durationDays, active |
| Media | id, url, kind, roomType, thumbnailUrl, displayOrder |
| PropertyCard | id, title, propertyType, listingType, location summary, bedroom/bathroom counts, structured price, legacy text-price fallback, cover media, public builder summary, createdAt |
| PropertyDetail | card plus description, full public location, features, ordered media and public builder |
| OwnedProperty | detail plus moderation status, request summary, deletion reason and submission/update dates |
| Favorite | id, propertyId, createdAt, visible card or unavailable marker |
| Receipt | id, status, createdAt; means request saved, not appointment confirmed |

## Auth
| Method/path | Request / access | Result and rules |
|---|---|---|
| POST /auth/register | public; name,email,password,role | 201 session + OwnProfile; role individual/builder only; name >=2 chars, valid normalized email, password >=8 incl uppercase and number; duplicate name/email 409; reject role escalation/plan/allowance fields |
| POST /auth/login | public; email,password | 200 session/profile, update lastLogin; generic invalid-credentials message |
| POST /auth/refresh-token | HttpOnly refresh cookie with CSRF/Origin checks | 200 rotated session or 401; revoked-token reuse revokes that user's sessions (D50) |
| POST /auth/logout | authenticated refresh session | revoke server session, clear refresh cookie and client-visible auth; 204 (D50 technical route) |
| GET /auth/google | public, optional signup role | provider redirect; validate role intent through OAuth state |
| GET /auth/google/callback | validated provider callback | frontend /auth/callback flow; match email using verified identity, preserve existing role; bad data toast/login redirect |
| GET /auth/linkedin | public, optional signup role | API-only equivalent provider start |
| GET /auth/linkedin/callback | validated callback | API-only equivalent callback |

No public admin registration. Token payloads cannot enter logs. D50 selects bearer access in memory, hashed opaque refresh in an HttpOnly Secure cookie, one-use OAuth server exchange instead of URL credentials, and server logout. Use exact-origin credentialed CORS and CSRF/Origin protection for cookie-bearing mutations. Select SameSite/domain only after real hosted-origin testing; no frontend-only cookie clearing substitutes for revocation.

## Users and agencies

Step 6 auth implementation note: session data is `{accessToken,expiresAt,user:{id,name,email,role}}`; profile fields are implemented in Step 8 and the own-profile `entitlement` summary is implemented in Step 12. Technical support routes are `GET /auth/csrf`, `GET /auth/providers` (Google availability), protected `GET /auth/session` and `POST /auth/oauth/exchange`. All cookie-bearing writes require exact Origin plus `X-CSRF-Token`; refresh/logout take `{}`. Callback URLs carry only a short-lived browser-bound one-use code in the fragment. Local HTTP uses host-only Lax cookies without Secure; hosted cookies require Secure/`__Host-` and an explicit verified SameSite policy. Details and external gates are in `STEP_6_VERIFICATION.md`.

Step 8 implements the base profile fields and API serializers. The effective plan/allowance fields in `OwnProfile` are added with Step 12. `GET /users/builders/:id` returns the explicit public profile; Step 10 adds visible builder listings at `GET /properties/builders/:id`.
| Method/path | Access/request | Response / behavior |
|---|---|---|
| GET /users/builders | public | PublicBuilder[], newest first |
| GET /users/builders/:id | public | Step 8 profile; visible original listings are added with Steps 9–10 |
| GET /users/profile | authenticated | profile identity, contact, photo and builder fields; entitlement fields are added in Step 12 |
| PATCH /users/profile | authenticated; name,phone,bio,photoMediaId,company,specializations | updated profile; bio <=500; personal names may be shared; builder company is unique after trim/case-fold among active builder accounts (D53); reject role/plan/count/allowance |
| DELETE /users/profile | authenticated, API-only | 204 via shared account-deletion service; revoke access/public exposure; retention Q02; pending-payment protection Q08 |
| GET /users | admin | administrative summaries |
| GET /users/:id | admin | allowlisted admin user detail |
| DELETE /users/:id | admin | same deletion/retention/payment coordination rules |

No PATCH /users/:id role-update contract. Remove dead client call. Profile photo is strictly under 5 MB.

## Discovery
| Method/path | Input | Output |
|---|---|---|
| GET /properties | none | visible PropertyCard[] |
| GET /properties/search | country,city,propertyType,maxPriceInr,minBedrooms,latitude,longitude,radiusKm,page,limit | visible PropertyCard[]; `{items,pagination}` only when both page and limit supplied |
| GET /properties/max-price | relevant country/city/type | `{maxPriceInr: decimal string or null}` in INR |
| GET /properties/cities | optional country | distinct available cities |
| GET /properties/countries | none | distinct available countries |
| GET /properties/stats | none | `{availableListings,builderAccounts,countries,cities}` |
| GET /properties/exchange-rates | none | `{base:'INR',ratesToInr,updatedAt}`; unavailable currency rates are `null` |
| GET /properties/builders/:id | builder UUID | visible PropertyCard[] for an active builder |
| GET /properties/:id | property UUID | public PropertyDetail; 404 for pending, deleted or unavailable listings |

Step 10 reconciles Q15 discovery fields against the available schema: statistics use the four named aggregate fields above; cards and detail use strict shared Zod allowlists and the documented public builder serializer. Exact legacy statistics literals and unrecovered non-discovery response fields remain unknown. Discovery visibility requires an active builder plus an `available`, undeleted original; search, detail, builder profiles and similar results share this rule. City/country matching trims and case-folds exact values without aliases. Coordinates must be supplied as a pair; a radius requires coordinates. Page and limit must be supplied together; there is no pagination UI.

Validate finite coordinates, supported filters and a positive INR budget. D44 selects INR conversion for budget matching, converted lower-bound price sorting with unpriced last, and newest/ID default order; fail explicitly if a needed rate is unavailable. The API uses open.er-api.com's per-currency INR quote and accepts explicit `USD_TO_INR`, `EUR_TO_INR`, `GBP_TO_INR`, and `AED_TO_INR` overrides. It refreshes on startup and after its one-hour cache expires; browser display refreshes hourly while mounted. No fallback rates are invented. Frontend currency does not alter stored values.

## Listing authoring
Proposed PropertyInput: title, description, propertyType, listingType (sale/rent), bedrooms, bathrooms, address {street,city,country,zip,latitude,longitude}, features[], price, mediaIds[]. Exact enum, optional fields, numeric/length ceilings remain Q03.

Price union:
- fixed/starting: kind, currency, amount
- range: kind, currency, minimum, maximum
- contact: kind, currency only

Currencies INR/USD/EUR/GBP/AED. Positive amounts, <=2 decimals, maximum >= minimum. Required details/address, finite bedroom/bathroom values under domain rules; <=15 media with >=1 image. References belong to caller or existing property; no client ownership/status/revision linkage. Sale form sends sale; supported backend listing type persists.

| Method/path | Access/input | Result / behavior |
|---|---|---|
| POST /properties | builder; PropertyInput | 201 pending OwnedProperty; transaction locks allowance, resolves expiry, counts undeleted originals, checks owned media, creates and attaches once |
| GET /properties/my-allowance | builder | 200 `{limit, used, remaining}` from the effective active entitlement or configured FREE allowance; 503 when configuration is unavailable |
| GET /properties/my-properties | authenticated | own originals including pending/rejected/deletion states and request summaries |
| GET /properties/:id/owner | builder owner | owner-authorized complete listing/media state for edit form; never use public detail for private originals |
| PATCH /properties/request-edit/:id | builder owner; PropertyInput | 201 updated owner view; one unresolved proposal, original reference; reject deletion-pending; original stays unchanged |
| POST /properties/request-delete/:id | owner; optional reason | 201 receipt + updated state; persist reason/prior status, hide publicly, still counts until deleted |

The FREE allowance is read from the configured active entitlement (using its plan interval) or `FREE_PROPERTY_LIMIT`. Missing/invalid configuration fails closed with 503; no plan or allowance value is seeded. Submissions count undeleted original rows only; edit requests do not consume extra slots. An approved soft deletion releases the slot. The property row is transaction-locked and a per-owner advisory lock serializes concurrent submissions.

Approved schema: edit and deletion requests have separate UUID request IDs. Deletion routes continue to take the target property ID. Both records capture a JSONB snapshot of the full `properties` row at request creation, including moderation status but excluding related media/user records. Edit requests also retain the proposed property copy; deletion requests retain the optional reason. D47 selects application transitions/conflict handling; no database defaults or allowlists are added.

D47 selects rejecting deletion with a pending edit (409 PENDING_EDIT_EXISTS); duplicate pending edit/delete is a conflict. D48 selects <=30 MB for new property media, subject to host transport tests; total count remains 15. Use my-properties or an owner-authorized contract to populate private edit form; never fall back to public detail to access private originals.

## Moderation (all admin)
| Method/path | Behavior |
|---|---|
| GET /properties/admin/pending | pending original submissions |
| GET /properties/admin/active | active listings for the admin review tab |
| GET /properties/admin/pending-requests | {editRequests,deletionRequests} |
| PATCH /properties/admin/approve/:id | pending original -> available |
| PATCH /properties/admin/reject/:id | pending original -> rejected |
| PATCH /properties/admin/approve-edit/:id | edit-request identifier; apply valid proposal atomically to original |
| DELETE /properties/admin/reject-edit/:id | discard proposal, leave original unchanged, 204 |
| DELETE /properties/admin/approve-delete/:id | original ID; delete original/resolve request, 204 |
| PATCH /properties/admin/reject-delete/:id | original ID; restore saved prior state |
| PATCH /properties/admin/direct-update/:id | partial editable fields; API-only; reject conflicting pending request under proposal |
| DELETE /properties/admin/direct-delete/:id | delete original/resolve associated requests, 204 |
| GET /properties/admin/stats | existing counts, normalized fixed-price portfolio value, six newest registrations |
| GET /users | admin-only allowlisted account records, including soft-deleted state |

Step 17 admin implementation: dashboard totals count non-deleted users and builders and currently available listings owned by active accounts. Portfolio value sums only available, fixed-price listings in INR after D44 conversion. If any included listing cannot be converted with current rates, the amount is null and the response reports the unconverted count; it never presents a partial sum as the total. Recent registrations are the latest six non-deleted accounts. Admin user listing includes soft-deleted accounts so the table can show their retained state. Account deletion uses the same transaction/service as self-deletion: soft-delete and revoke refresh sessions, reject unresolved payment orders with `PENDING_PAYMENT`, and perform no permanent cleanup before Q02.

Lock original/request and resolve only once. Invalid/stale/conflicting transitions 409. Soft deletion releases allowance; D47 preserves original moderation status on edit approval and restores the complete captured property state on deletion rejection. Listing media can be read publicly only while its original is available and undeleted; owners and admins can preview private moderation media. No referenced or unreferenced media cleanup occurs before Q02. Direct admin update remains API-only and rejects unresolved requests; direct admin deletion is a soft delete. Do not assign invented value to range/contact price.

## Favorites
| Method/path | Result |
|---|---|
| GET /favorites | own collection: {propertyId,createdAt,property,unavailable}; hidden listings return property:null and unavailable:true |
| POST /favorites/:propertyId | available property; 201 new or 200 existing |
| DELETE /favorites/:propertyId | 204 removed or 404 FAVORITE_NOT_FOUND |

The unique `(userId,propertyId)` database constraint is the final duplicate guard. Mutations use only the authenticated principal. Save rejects a property that is not publicly available. The listing keeps an unavailable favorite marker for removal after soft deletion or moderation changes. UI controls update optimistically, restore prior state on request failure, and refresh the collection after a successful mutation; visitors are sent to sign-in. Property detail actions share its canonical URL with native share or clipboard fallback, open a print brief containing existing listing data, and start a WhatsApp message to the builder's public phone when one exists. See `STEP_11_VERIFICATION.md`; device/browser handoff checks remain in the project-end manual pass.

## Plans/settings
| Method/path | Access/input / behavior |
|---|---|
| GET /subscription/plans | public active Plan[] |
| GET /subscription/admin/plans | admin all plans |
| POST /subscription/admin/plans | admin name,price,currency,propertyLimit,durationDays,active; 201 |
| PATCH /subscription/admin/plans/:id | admin partial fields; updated plan |
| DELETE /subscription/admin/plans/:id | admin; 204 unless unsettled orders; configured FREE fallback |
| GET /subscription/admin/settings | admin existing settings |
| POST /subscription/admin/settings | admin {key:FREE_PROPERTY_LIMIT,value:number} |

Nonempty case-insensitively unique trimmed name, nonnegative price/integer allowance, explicitly selected currency, positive integer `durationDays` mapped to the stored interval, boolean active, reject unsupported keys. D45 treats price as major currency units and rejects an unrepresentable provider minor-unit amount rather than rounding; zero-price checkout remains forbidden. Stable IDs. Name/allowance changes affect subscribed-user view; price/duration changes affect future purchases, with expiry calculated from the immutable purchased duration snapshot. Deactivation blocks new orders but existing entitlement persists; admin deletion retains the inactive plan row/history and applies configured FREE effective access after unresolved-order guards. Missing FREE configuration blocks that deletion and quota mutations. No invented purchasable fallback IDs. Expiry uses server time; over-limit originals remain.

Approved: reference plans by stable IDs, require an explicitly configured plan currency, charge in that currency without FX, reject zero-price checkout, and leave actual FREE/paid values and currency choices unseeded until provided. D45/D46 select the implementation edge defaults; Q05 still requires actual business configuration.

## Payments
### POST /subscription/create-order
Authenticated, Idempotency-Key, body {planId}. Never trust amount/name supplied by client. Lock checkout coordination, validate active purchasable plan and not current unexpired plan, snapshot terms, create/recover provider order and store reference.

201 created (or 200 replay) data: orderId, providerOrderId, keyId (public), amountMinor, currency, plan {id,name,propertyLimit,durationDays}, status. An illustrative response price is never a production plan.

### POST /subscription/verify
Authenticated owner. Checkout body {orderId,razorpayOrderId,razorpayPaymentId,razorpaySignature}; recovery body {orderId}. The latter performs server-provider verification, not bypass.

Validate signature against stored provider order; verify capture/completion state, amount, currency and association. Authorized-only remains pending. Applied 200: {orderId,status:applied,alreadyApplied,subscription:{planId,propertyLimit,expiresAt}}. Pending 202: {orderId,status:pending,retryable:true}.

Transaction: lock order/entitlement; return original application if present; record verified transaction; assign plan/calculated expiry; insert unique application; mark applied; commit. Unique provider payment and order application prevent double extension.

Approved: each order immutably snapshots the full plan row at checkout and exact charged numeric amount/currency. Verified provider events are payment authority; callbacks deduplicate by `(provider, provider_event_id)` and retain `provider_payment_id` to correlate distinct events. Never grant without verified success. Pending/failed replacement leaves the existing entitlement intact; a successful replacement starts at verification, ends the prior entitlement then, and carries no unused time. D46 selects the audited Razorpay verification/recovery path; actual provider evidence is still required.

### GET /subscription/orders/unresolved — D46 recovery support
Authenticated owner only; return identifiers/status for their own unresolved stored orders, without provider secrets. Retry `POST /subscription/verify` using that order ID; the server checks Razorpay records before any entitlement or repeat charge. An unknowable provider-create outcome remains pending for operator reconciliation, not a fabricated failure or new order. This is a technical recovery route, not a new purchase product.

### POST /subscription/upgrade
410 DIRECT_UPGRADE_DISABLED, message to complete verification. Never mutates paid entitlement.

### E–F payment edge policies — working proposals, Q08
| Case | Proposed resolution |
|---|---|
| verification retry | same original result; no additional expiry |
| same key / same create payload | recover same order |
| same key / different plan | 409 IDEMPOTENCY_CONFLICT |
| double click | reuse unresolved checkout |
| different plan while unresolved | 409 CHECKOUT_IN_PROGRESS |
| same currently active plan | reject; disabled button |
| repurchase after expiry | begin on application time |
| different plan during active paid term | replace immediately; expiry = application time + purchased duration |
| unused old days | no carryover/stacking/proration; disclose before checkout |
| captured payment but DB failure | retry same application, never ask for repeat payment |
| closed browser | D46 selects owner-only unresolved-order discovery and reconcile on return |
| ambiguous create timeout | unknown outcome; reconcile before a new provider order |
| price/duration edit during checkout | honor order snapshot |
| allowance edit during checkout | latest allowance, refresh display |
| plan deactivation | no new orders; honor legitimate existing order |
| plan deletion or account deletion with unresolved order | 409 until reconciliation; terminal-state/unblocking policy required |
| plan deletion after purchase | FREE per accepted deletion behavior; preserve payment evidence |
| expiry/reduced allowance | FREE or reduced allowance; preserve listings; block extra submissions |
| foreign order/payment | reject, mutate neither account |
| amount/currency mismatch | record mismatch, no entitlement |
| refund/dispute | provider-side operational handling; no new refund/dispute product |

No webhook/worker is added under D46. An abandoned captured payment can remain unapplied until user return/operator reconciliation; this limitation must remain visible in release documentation.

The remaining working proposals in this section do not override D34/D36/D41 or selected D45/D46. Zero-price checkout is rejected; pending/failed replacement cannot remove current entitlement. Callback idempotency is approved, but D46 adds no webhook/worker under current scope.

## Upload
POST `/api/upload`, authenticated multipart {file,purpose:profile-photo|property-media}. Response {data:{mediaId,url,kind,contentType,sizeBytes,uploadStatus}}. Profile purpose is allowed for the owner's own account and must be an image under 5 MB; property purpose requires a builder account and allows a supported image/video up to 30 MB. Validate byte signatures/format and size; use a server-selected storage path and owned media record. Do not delete unreferenced or shared referenced files during failure recovery before Q02 retention approval. The 15-item/image requirement is enforced when media is attached to a listing in Step 9. Nest owns storage; the Next.js `/api/upload` handler streams to it. Actual provider transport limits remain under Q09.

Approved: persist media owner and upload status. Do not delete unreferenced files until retention is defined; the earlier compensation/cleanup proposal is not approval to delete them immediately (D35/Q02).

## Canonical city identity — 2026-10-24

`GET /locations/cities?q=&country=` is a bounded public directory query: q is 2–120 characters, optional country is a recognized country name or ISO code, and up to twelve results contain `{id,name,region,country,countryCode}`. Queries recognize imported aliases and use normalized prefix matching. City IDs distinguish places with identical names.

`GET /locations/countries?q=` returns up to eight matching countries as `{name,countryCode}`. The catalog autocomplete offers these alongside city results; selecting a country filters the catalog without imposing a city constraint. `GET /properties/search?q=` optionally matches a public listing title, city or country (1–120 characters), allowing catalog quick search to work for either place names or property titles.

Property input and development/asset/office creation accept `cityId`. The API checks its city alias and country and derives canonical labels. Older callers without an ID must supply an unambiguous exact city/country match; ambiguous or unknown writes fail validation. Owned listings expose the nullable stored `cityId`. Search and maximum-price filters accept a UUID `cityId`; textual city searches resolve through the same directory. Unlinked legacy records retain safe discovery compatibility as described in LOCATION_DIRECTORY.md. No provider call or fabricated coordinate is required to resolve city identity.

## Approved public form routes and owner request access
| Method/path | Input | Response |
|---|---|---|
| POST /enquiries | propertyId,name,phone,email,preferredDate,message? + `Idempotency-Key` | public; 201 create/replay; 409 changed-payload conflict; saved private-viewing Receipt |
| POST /appointments | propertyId,visitType,date,time?,name,phone,email?,notes? + `Idempotency-Key` | public; 201 create/replay; 409 changed-payload conflict; saved site-visit/video-tour Receipt |
| POST /newsletter/subscriptions | email + `Idempotency-Key` | public; saves `pending`, sends confirmation through the configured email provider, and returns a nonrevealing success; 409 changed-payload conflict; unavailable email delivery returns 503 while retaining pending state for safe retry |
| POST /newsletter/confirm | `{token}` | public signed confirmation; activates a pending address once; expired/invalid link rejected |
| POST /newsletter/unsubscribe?token= | signed token | public signed opt-out; idempotent and used by the website preference page and one-click email unsubscribe |
| GET /admin/newsletter/subscribers?page=&limit=&search= | admin bearer session | paginated email/status/date list plus audience counts; only confirmed records are campaign recipients |
| GET /admin/newsletter/campaigns | admin bearer session | latest 50 campaign delivery summaries |
| POST /admin/newsletter/campaigns/test | `{subject,body}` + admin bearer session | sends a preview only to the signed-in administrator's account email; subscriber audience is untouched |
| POST /admin/newsletter/campaigns | `{subject,body}` + admin bearer session + unique `Idempotency-Key` | sends immediately to confirmed subscribers only (maximum 500); every message includes a visible unsubscribe link and one-click unsubscribe headers; partial provider failure is recorded, not auto-retried; same-key retry returns the existing campaign instead of sending twice |
| GET /properties/my-viewing-requests?page=&limit=&status= | builder bearer session | owner-scoped, paginated enquiries and chat site/video requests with `to_contact`, `contacted`, or `finished` status; exact all-status counts; optional status filter |
| PATCH /properties/my-viewing-requests/:source/:id/status | builder bearer session; `{status}` | owner-scoped status update for `source=enquiry|appointment`; persists status and status-updated timestamp; non-owner/nonexistent record returns not found |

Recheck property public availability. Viewing name/phone/email/date required and valid email. Appointment name/phone/date required, reject past date against the server UTC calendar date; local date/time is not a confirmed slot or converted instant. Newsletter email addresses require explicit email confirmation; existing records are migrated to pending and are never emailed until confirmation. Rate-limit values are configurable; the implementation default is 10 per endpoint/client address per configured window (D54), not a legacy constant. Visit types are the supported site-visit/video-tour choices. The implementation's safety validation does not claim unrecovered legacy field-length limits.

Approved (D42 supersedes the earlier timezone clause): trim/lowercase email and remove phone formatting separators while preserving country-code digits and any leading `+`, without inferring a country code. Store required appointment date as DATE and optional time as nullable TIME, without requiring an IANA timezone or converting to an instant. Require a unique idempotency key for duplicate prevention. D49 selects replay/conflict, UTC-date check and configurable rate limits; timezone interpretation is unnecessary for a preference-only request.

Builder request tracking uses schema migration `0023_viewing_request_workflow.sql`. New and prior requests default to `to_contact`; the builder can move among `to_contact`, `contacted`, and `finished`. This records follow-up progress only and does not confirm or schedule a visit.

## Chat
POST `/rag/recommend`, JSON {message,sessionToken?}, Accept text/event-stream. Login optional. Invalid explicitly supplied authentication -> 401; missing authentication -> visitor. Signed context token bound to server-derived owner; do not trust client owner/history/filters. Reject tampering; expired context starts clean.

| SSE event | Implemented payload |
|---|---|
| session | sessionToken,contextExpiresAt |
| status | code,message |
| properties | items:PropertyCard[] |
| delta | text |
| suggestions | items:string[] |
| error | code,message,retryable |
| done | outcome:success|error |

Before stream start return normal HTTP error; afterward error event and consistent completion. D51 uses a token-matched 100-second recoverable lease; cancel downstream work/release turn locks on timeout/disconnect where supported.

Limits: message 500 chars; client timeout 100s; server 90s; signed token 24h; sliding context 30m; 12 recent server messages; four result-history turns; eight IDs/turn; two focus IDs; <=8 returned properties. The audit's every-50-turn expired-row cleanup is deferred under D32/D52 until retention is approved; expired context is inaccessible meanwhile. Request/burst/model/concurrency limits are configurable; exact legacy numbers are not claimed.

GET `/rag/ready`: public readiness/nonsecret provider/model configuration only. Never secrets, private URLs, internal prompts or session data. GET `/health`: proposed 200 {data:{status:ok}} without environment dump; precise liveness/readiness distinction Q14.

Step 15 contracts are executable in `packages/contracts/src/chat.ts`. Requests reject caller-supplied filters, history and owner IDs. The visitor cookie is HttpOnly, host-only and keyed-hashed for persistence; signed tokens use purpose-derived signing keys. A visitor/user ownership change requires the client to discard its prior conversation token. Invalid/expired signed tokens return 401; a valid token with expired server context creates a new conversation and retains the inaccessible old row. An active conversation lease returns 409 before SSE starts. Throttles return 429; missing database/signing configuration fails closed.

`session` is sent on stream start and again on successful persistence with the renewed context expiry. Rule/clarification turns need not send `properties`; searches, details and comparisons send up to eight strict public cards before `delta`. `status.code` is `interpreting|searching|answering`. In-stream errors use `CHAT_TIMEOUT|CHAT_UNAVAILABLE|CHAT_FAILED` and `retryable:true`, followed by `done:{outcome:"error"}` when the transport is writable. Heartbeats are SSE comments. Responses disable proxy buffering, bound write backpressure and cancel work on disconnect/deadline. Failed interpretation does not save a partial conversation turn; a successfully persisted turn may precede a later transport disconnect.

`GET /rag/ready` returns `{data:{configured,providerConfigured,provider,model}}`. These are configuration checks, not a model inference or database reachability probe. A configured deterministic search path can work without an inference key; requests requiring model interpretation fail with a retryable unavailable event. Use existing database readiness separately.

Search state supports city/country/type, sale/rent, bedroom ranges, INR budget ranges, and required/preferred/excluded recorded amenities. Required facts filter SQL results; preferences only rank them. Contradictory constraints, ambiguous locations and unrecorded required amenities request clarification. There is no silent constraint relaxation. Price matching follows D44's lower amount for starting/range prices and explicitly explains that limitation in the answer. Referenced IDs come only from owned server history/focus, and visibility is checked again before cards stream. Listing answers are rendered from allowlisted facts; descriptions are not treated as model instructions or factual evidence for undocumented amenities. Exact aliases, fixed responses and ranking are rebuild defaults under Q10.

## Chat browser client (Step 16)

Step 16 consumes chat POST SSE through fetch with credentials and optional in-memory bearer auth. Client events are checked with the shared schemas, UTF-8/CRLF and heartbeat parsing, bounded lines/bytes/text and mandatory completion. Model/user text is rendered as React text, never injected HTML. The client enforces 500 input characters and a 100-second abort; partial failures retain text/input with explicit resend. Resend is not an exactly-once guarantee and may repeat a server turn after a lost response.

Visible history is a versioned, validated sessionStorage cache keyed by authenticated user ID or visitor scope. It stores at most twenty display turns and the signed conversation token/expiry, not access/refresh credentials. The twenty-turn cache and transport bounds are rebuild safety defaults, independent of the server's twelve-message context cap. Auth restoration happens before history loads; account changes abort/invalidate pending turns and clear the prior owner's cache. A context-token 401 does not automatically sign out/redirect the account: authenticated bearer refresh is attempted once for the same owner; an invalid context then prompts a new conversation. Expired server context or a new server token is explicitly signalled, while earlier cards are labelled as historical.

Chat details/favorites retain their existing backend visibility/authorization behavior. Visit and WhatsApp actions check fresh public detail first; missing listings get an unavailable marker. Visit receipts use the persisted appointment endpoint and do not confirm a slot. WhatsApp opens only from a separately labelled canonical link after current phone validation; no automatic contact/lead write occurs. See `STEP_16_VERIFICATION.md` for the actual tested scope.

## Contract completeness gate

Before generating executable schemas/OpenAPI: apply D44–D52, reconcile Q03/Q15 evidence where available, verify Q09 host transport and map IDs to final Drizzle tables. The technical logout and owned-recovery routes are now explicit. The source endpoint inventory is cross-referenced in PARITY_MATRIX.md; these supporting routes are labeled as technical additions, not legacy endpoints.

## Same-origin browser chat transport — 2026-10-25

The browser posts to Next.js POST /api/chat. This thin server adapter forwards the existing JSON/SSE contract to NestJS POST /api/v1/rag/recommend using the configured API base. It requires a matching request Origin, JSON media type, and a bounded 16 KiB body; NestJS retains message validation, authorization, owner binding, persistence and rate limits. It forwards bearer authorization and only the local/hosted visitor cookie, returns only that host-only Set-Cookie, preserves SSE streaming/status/retry/request-id headers, and propagates cancellation with an upstream 95-second timeout. Responses are never cached. Guest cookies are first-party to the website and retain their backend HttpOnly/Secure/SameSite settings. Existing expired or foreign-owner context tokens still return 401. The frontend route allows a 120-second hosting boundary around the backend's 90-second deadline. Old guest transport caches reset once; authenticated histories and new first-party guest histories retain existing reload behavior.
