# E–F workflow handoff

These sequences consolidate the supplied proposal. Apply decision-status precedence; do not treat unresolved edge policies as executed behavior.

## F1 Registration, login and session recovery
1. Visitor chooses individual/builder; registration validates and assigns configured FREE allowance.
2. Use D50's in-memory bearer access plus protected HttpOnly refresh cookie. Individual -> home; builder -> /sell; admin login -> existing admin destination.
3. Google redirects through a one-use server exchange to /auth/callback authenticating state -> role redirect, never URL credentials. Malformed/missing callback -> toast and /login. LinkedIn remains API-only.
4. Simultaneous 401s share one refresh; retry each eligible request once; failure clears visible auth and redirects login.
5. Logout revokes the server refresh session, clears its cookie and user-visible auth/owner-specific chat. Preserve spinners and dismissible errors; verify cookie topology at hosted deployment.

## F2 Home discovery
1. Reuse browser location only within seven days, otherwise request location; denial must not block browsing.
2. Reverse geocode when possible, search within 250km; city then general fallback.
3. Load stats, listings and builders independently; independent loading/failure/empty states.
4. Search controls navigate to /just-for-you with supported URL filters. Preserve existing testimonials, newsletter and browse/list CTAs.

## F3 Catalog/currency
1. Restore URL filters including corrected bedroom restoration. Load country/city choices and price ceiling.
2. Validate controls and search; show skeletons then cards or no-match state.
3. Local newest/converted-price sort; update URL on filter changes. No pagination controls.
4. Persist INR/USD/EUR/GBP/AED display choice; refresh rates hourly while mounted. Use only explicitly configured fallback rates and show an unavailable-rate state otherwise (D44).
5. Prices preserve fixed/starting/range/contact wording and legacy text fallback. Backend budget remains INR.

## F4 Property and agency detail
1. Load detail -> loading or 404/unavailable; display ordered image/video gallery, thumbnails, facts, description, amenities and builder.
2. Same-type similar-property results use public visibility. Save, agency navigation, WhatsApp, viewing, Share and Print work.
3. Viewing modal validates, submits and rechecks availability; receipt means saved request, not confirmed appointment.
4. Agency directory loads newest first, name-filter locally; profile shows approved visible originals. Distinguish fetch error/no agencies/no match/missing agency/no listings.

## F5 Account and favorites
1. Load profile, favorites and role-appropriate owned listings independently; errors stay local.
2. Validate/upload optional profile photo, save allowed fields, update local account only after success; success/error toasts.
3. Favorite toggles optimistic then rollback on failure/refresh; hidden properties show removable unavailable markers.
4. Account deletion remains API-only, subject to resolved retention and unsettled payment rules.

## F6 New listing
1. Require builder, load effective allowance, collect required fields, normalize lakh/crore and structured money.
2. Validate media and address; geocode; actionable error stops submission if failed.
3. Upload with progress; server transaction validates media/allowance, creates pending original once.
4. Success toast -> /profile pending listing. If creation fails after uploads, preserve retryable form and unreferenced media; do not clean files before Q02 retention approval.
5. Concurrent submissions cannot exceed allowance. Rental authoring UI is not added.

## F7 Edit/deletion/moderation
1. Owner-authorized edit loads original/request state; block deletion-pending and duplicate proposal.
2. Upload changes and submit linked proposal; public original unchanged until admin approval. Approval atomically applies, rejection discards proposal.
3. Deletion dialog collects optional reason; persist prior state and hide everywhere. Pending deletion still counts.
4. Approval soft-deletes original and releases slot; rejection restores prior state. D47 rejects deletion while an edit is pending and keeps shared media.
5. Admin new-listing preview/approve/reject checks still pending; stale action 409, refresh UI. Request resolution locks original and request; shared media retained.

## F8 Purchase/recovery
1. Load plans/current effective entitlement; FREE/current disabled; login required to buy; all registered roles may purchase.
2. Display selected terms plus D41's approved replacement/no-carryover disclosure; submit only planId and idempotency key.
3. Open Razorpay with server order, send completion data, verify server-side status/amount/currency/order/capture.
4. Pending -> “Payment is being verified”; captured valid payment -> once-only entitlement, refresh profile, redirect /sell.
5. Only builder accounts can submit sale properties. Individual accounts retain their role and do not see the submission action or access listing authoring routes. Admin accounts use moderation routes rather than public submission.
6. After interruption discover only owned unresolved orders through D46 recovery, reconcile against provider records and reuse original application; never prompt another charge while outcome uncertain.
7. No automatic background recovery; operator/user return needed for abandoned purchase. Refund/dispute ops not a new product UI.

## F9 Plan admin/expiry
1. Load settings/plans, validate create/edit. Name/allowance edits update subscriber behavior; future purchases use updated price/duration, while current expiry follows the immutable purchase snapshot.
2. Deactivate blocks new checkout, deletion requires the configured FREE allowance, checks unresolved orders, retains the plan row/history and moves active subscribers to FREE.
3. FREE limit applies to existing effective-free users. Resolve expiry at sensitive reads/writes with server time; no cron dependency. Missing configuration fails closed for quota mutations.
4. Existing over-limit listings stay; block further creation until usage is below allowance. No plan or allowance is seeded.

## F10 Saved public submissions
1. Viewing: open the property-detail dialog, validate required contact/date, recheck public property availability, save and show a request receipt; retain input on retry.
2. Appointment: save site/video requests with required name/phone/date and optional literal time/email/notes; reject past dates against UTC. The reusable request form is ready; chat-card integration belongs to Step 16. The request is not a confirmed slot.
3. Newsletter: home/footer email -> trim/lowercase and validate -> duplicate-safe persistence -> nonrevealing success. No email-sent claim or campaign added.
4. All three use endpoint-scoped idempotency keys: replay the same payload's prior result and return 409 if a key is reused with changed content. Public writes use configurable per-endpoint IP limits.

## F11 Advisor
Steps 15–16 implement the server and browser portions below. Local fixture/browser evidence is in `STEP_15_VERIFICATION.md` and `STEP_16_VERIFICATION.md`; real inference quality, native-device/screen-reader and hosted transport checks remain deferred to the final manual/release pass.
1. Mount floating or /chat, never duplicate floating instance on /chat; owner-scoped visible history from session storage or welcome/quick prompts.
2. Validate <=500 characters and send with session token/login transport. Server resolves owner/expiry/rate/turn lock.
3. Handle reset/attacks/greeting/unrelated/unclear fixed rules; general real-estate question uses bounded LLM history.
4. Parse/merge intent, city/location, ranges, amenities, exclusions, required/preferred. Clarify unknown/ambiguous locations, contradictions or unverifiable required facts.
5. Structured SQL -> <=8 eligible results -> required amenities/rerank -> references/comparisons/details/similar -> availability recheck.
6. Cards stream first, grounded answer then suggestions; no-result explains mismatch and may offer executable alternate-city searches.
7. Bound stored filters/messages/references/focus and release token-matched locks; expired context is inaccessible. Defer the audited every-50-turn row cleanup until Q02 retention approval. Cancel on disconnect/deadline where supported.
8. UI shows truthful search progress, partial replies, retry/errors, 100-second client timeout. No attachment upload, vector search, external tools, autonomous lead write or agent handoff.

## F12 Admin users/legal/shared UI
1. Dashboard shows specified counts/value/six new registrations, no invented analytics.
2. Users filters name/email, confirmation before deletion, pending-payment and retention coordination, refresh/toasts.
3. Terms/privacy use shared static route content; `/privacy` aliases `/terms`; `/notfound` remains and the root framework 404 uses the same return-home view. Legal copy stays visibly draft until Q13 content is supplied.
4. Responsive menu/filter drawers, modal focus, toasts, skeletons, body zoom and currency preference apply consistently.
