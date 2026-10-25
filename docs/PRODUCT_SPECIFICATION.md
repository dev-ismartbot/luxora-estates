# Luxora Estates — Current Product Specification

This is a source-code audit of current behavior. Statuses describe what is connected in the code; no running deployment or live database was inspected.

## 1. PRODUCT OVERVIEW

Luxora Estates is a luxury property marketplace with public property search, builder and agency profiles, builder-submitted listings, favorites, paid listing plans, admin moderation, and an AI property advisor. The roles found are **visitor**, **individual**, **builder**, and **admin**.

## 2. FEATURE LIST

### Authentication and accounts

- **Email registration | Complete | Visitors**
  - Purpose: Create an individual or builder account.
  - Workflow: 1. Visitor chooses a role at `/signup` and fills the form at `/signup/[role]`. 2. `POST /auth/register` creates the user with a free listing limit and returns access and refresh tokens. 3. The UI stores tokens and redirects individuals home and builders to `/sell`.
  - Validations and errors: Name must have at least 2 characters; email must be valid; password needs 8 characters, an uppercase letter, and a number. Duplicate email or name is rejected. The form shows a loading button and dismissible error.
  - Related: `/signup`, `/signup/[role]`; `POST /auth/register`.

- **Login, session refresh, and logout | Complete | Registered users**
  - Purpose: Enter and maintain an authenticated session.
  - Workflow: 1. User submits email and password at `/login`. 2. `POST /auth/login` checks credentials and updates last login. 3. The UI stores tokens and user details, then redirects by role. 4. On a later API 401, the client calls `POST /auth/refresh-token`, retries the request, or clears tokens and sends the user to `/login`. 5. Logout clears local auth state and cookies.
  - Validations and errors: Required form fields; invalid credentials share one error message. Login has a spinner and dismissible error. Invalid or expired refresh tokens fail.
  - Related: `/login`; `POST /auth/login`, `POST /auth/refresh-token`.

- **Google and LinkedIn sign-in | Partial | Visitors**
  - Purpose: Create or access an account through an external identity provider.
  - Workflow: 1. The visible login and signup forms offer Google; signup passes the selected role. 2. The provider callback creates or finds a user and redirects to `/auth/callback` with tokens and user data. 3. The callback stores them and redirects by role. LinkedIn has backend routes but no visible button.
  - Validations and errors: Callback shows an authenticating spinner; missing or malformed callback data produces a toast and login redirect. Existing accounts are matched by email.
  - Related: `/auth/callback`; `GET /auth/google`, `GET /auth/google/callback`, `GET /auth/linkedin`, `GET /auth/linkedin/callback`.

- **Profile management | Partial | Registered users**
  - Purpose: Show account details and edit public profile information.
  - Workflow: 1. User opens `/profile` and can edit name, phone, bio, and, for builders, company and specializations. 2. An optional photo is uploaded to Supabase storage. 3. `PATCH /users/profile` saves profile fields and the UI updates local account state. The API also supports reading and deleting one's own account, but the page has no delete-account control.
  - Validations and errors: Photo must be under 5 MB; bio has a 500-character API limit. Saving and uploading states and success/error toasts exist.
  - Related: `/profile`; `GET/PATCH/DELETE /users/profile`.

### Property discovery

City identity correction (2026-10-24): home/catalog and builder/inventory forms share a GeoNames-backed directory, with canonical city UUIDs, region/country suggestions and alternative-name matching. Bangalore resolves to Bengaluru. Backend writes validate identity; property coordinates remain independent. Chat and legacy city filters use the same directory. Existing ambiguous or geographically inconsistent records retain their data and are listed in a review report. See LOCATION_DIRECTORY.md for coverage and controlled rollout.

- **Home discovery | Complete | Everyone**
  - Purpose: Present featured listings and builders.
  - Workflow: 1. Home asks for browser location, caches it for seven days, and reverse geocodes a city. 2. It calls property search within 250 km, then falls back to city results or general results. 3. It loads builder cards and public property statistics; search controls open `/just-for-you` with URL filters.
  - Validations and errors: Loading spinners, failed-listing message, and empty property or agency messages exist. Location denial falls back to broader results.
  - Related: `/`; `GET /properties/search`, `GET /properties/stats`, `GET /users/builders`, `GET /properties/cities`, `GET /properties/countries`.

- **Catalog search and currency display | Partial | Everyone**
  - Purpose: Browse available listings.
  - Workflow: 1. User selects country, city, type, maximum price, minimum bedrooms, and sort order at `/just-for-you`. 2. The page gets country/city choices and a price ceiling, calls `GET /properties/search`, sorts returned results by newest or converted price, and updates URL filters. 3. Cards open property details or toggle favorites.
  - Validations and errors: Invalid maximum prices are rejected by the API; the page shows loading skeletons and a no-match state. The API supports coordinates and page/limit parameters, but the catalog has no pagination control; API paging applies only when both values are supplied. URL restoration does not restore the bedrooms filter.
  - Related: `/just-for-you`; `GET /properties/search`, `GET /properties/max-price`, `GET /properties/cities`, `GET /properties/countries`.

- **Property detail and media gallery | Complete | Everyone**
  - Purpose: Show a listing's description, location, specifications, amenities, builder, media, and similar properties.
  - Workflow: 1. User opens `/property/[id]`. 2. The page loads the property and searches for listings of the same type. 3. User switches image/video thumbnails, saves the property, opens its agency, or follows the WhatsApp link.
  - Validations and errors: Loading view and unavailable-property state exist. Only available listings are normally returned; a deletion-pending listing remains accessible by direct ID. Share and Print Brief controls are displayed without actions.
  - Related: `/property/[id]`; `GET /properties/:id`, `GET /properties/search`, `GET/POST/DELETE /favorites`.

- **Agencies and builder profiles | Complete | Everyone**
  - Purpose: Find builders and view their public profiles and listings.
  - Workflow: 1. User opens `/agencies`, which loads builders newest first and filters them by name locally. 2. Selecting one opens `/agencies/[id]`, loads its profile and properties, and displays approved listings.
  - Validations and errors: Loading, fetch error, no agencies, no search matches, missing agency, and no approved listings states exist.
  - Related: `/agencies`, `/agencies/[id]`; `GET /users/builders`, `GET /users/builders/:id`.

- **Favorites | Complete | Registered users**
  - Purpose: Maintain a saved property collection.
  - Workflow: 1. User selects a heart on a listing, detail page, or chat card. 2. The UI calls `POST` or `DELETE /favorites/:propertyId`; `/profile` loads the collection with `GET /favorites`. 3. The UI updates optimistically and refreshes the collection.
  - Validations and errors: Visitors are prompted to log in. Adding an existing favorite returns the existing record; removing an absent one returns an error. Profile shows loading and empty states.
  - Related: `/profile`, property cards, chat; `GET /favorites`, `POST/DELETE /favorites/:propertyId`.

### Builder listings and moderation

- **Submit a listing | Partial | Builders in UI; any authenticated role at API**
  - Purpose: Send a property for admin approval.
  - Workflow: 1. Builder completes `/sell`, selects pricing and up to 15 image/video files, and enters an address. 2. Files upload through `/api/upload`; Geoapify resolves coordinates. 3. `POST /properties` saves a pending property and media, and increments the builder's posted count. 4. The UI shows progress and toasts, then opens `/profile`.
  - Validations and errors: Required title, description, type, bedrooms, bathrooms, street, city, country, ZIP, and at least one image; positive structured price and valid range; geocoding and upload failures stop submission. The backend checks a builder's listing limit, but its create route does not require the builder role and has little DTO validation. Uploaded files can remain in storage if a later step fails.
  - Related: `/sell`, `/api/upload`; `POST /properties`.

- **Listing prices | Complete | Builders, admins; viewers for display**
  - Purpose: Record and display fixed, starting, range, or contact-for-price terms in INR, USD, EUR, GBP, or AED.
  - Workflow: 1. Builder selects a price form and currency; INR also offers lakh and crore entry. 2. The saved listing receives structured price fields. 3. Catalog, detail, and admin views convert amounts to the selected display currency; search budgets are compared in INR.
  - Validations and errors: Amounts must be positive, have at most two decimals, and fit the allowed size; range maximum must be at least minimum. Older text prices have a display fallback.
  - Related: `/sell`, `/edit-property/[id]`, listing views; property create, edit, and search endpoints.

- **My listings, edit requests, deletion requests | Partial | Builders**
  - Purpose: Review submissions and request changes or removal.
  - Workflow: 1. `/profile` loads all of the user's listings, including pending and rejected items, with status labels and a preview. 2. Edit opens `/edit-property/[id]`; submission uploads changed media and sends a proposed copy via `PATCH /properties/request-edit/:id`. 3. Delete uses a confirmation dialog and `POST /properties/request-delete/:id`, which marks the original deletion-pending. 4. Admin later approves or rejects either request.
  - Validations and errors: Ownership is checked; duplicate pending edits and duplicate deletion requests are rejected. Edit blocks a deletion-pending item, allows up to 15 media files and 30 MB per new file, and shows loading/toasts. The deletion reason is accepted by the client but is not saved by the service. Posted-count limits are not reduced when a property is deleted.
  - Related: `/profile`, `/edit-property/[id]`; `GET /properties/my-properties`, `PATCH /properties/request-edit/:id`, `POST /properties/request-delete/:id`.

- **Admin property review | Partial | Admins**
  - Purpose: Moderate new listings, edits, and deletions.
  - Workflow: 1. `/admin/properties` loads active, new-pending, and request tabs with previews and search on active titles/cities. 2. Admin approves or rejects new submissions, applies or rejects proposed edits, accepts deletion, restores a deletion-pending listing, or directly deletes an active listing. 3. Lists refresh and success toasts appear.
  - Validations and errors: Missing edit/deletion requests fail; edit approval checks the original reference. The backend's new-listing approve/reject actions do not check that the item is pending. Direct admin update exists in the API but has no visible editor.
  - Related: `/admin/properties`; `GET /properties/admin/pending`, `GET /properties/admin/pending-requests`, `PATCH /properties/admin/approve/:id`, `PATCH /properties/admin/reject/:id`, `PATCH /properties/admin/approve-edit/:id`, `DELETE /properties/admin/reject-edit/:id`, `DELETE /properties/admin/approve-delete/:id`, `PATCH /properties/admin/reject-delete/:id`, `PATCH /properties/admin/direct-update/:id`, `DELETE /properties/admin/direct-delete/:id`.

### Admin, plans, and payments

- **Admin overview and users | Complete | Admins**
  - Purpose: Show platform counts and manage accounts.
  - Workflow: 1. `/admin` loads total users, builders, active listings, fixed-price portfolio value, and the six newest registrations. 2. `/admin/users` loads all users, filters by name/email, and deletes an account after confirmation.
  - Validations and errors: Role-guarded APIs; loading and empty states; deletion success/error toasts. The user service includes an update-role call to `PATCH /users/:id`, but that endpoint does not exist.
  - Related: `/admin`, `/admin/users`; `GET /properties/admin/stats`, `GET /users`, `GET /users/:id`, `DELETE /users/:id`.

- **Plan and global setting administration | Complete | Admins**
  - Purpose: Set the free listing limit and manage subscription plans.
  - Workflow: 1. `/admin/settings` loads all plans and settings. 2. Admin saves `FREE_PROPERTY_LIMIT`, or creates, edits, activates, deactivates, and deletes plans. 3. Changing the free limit updates existing free users; editing plan name/limit updates subscribed users; deleting a plan moves its users to FREE.
  - Validations and errors: Plan form requires valid name, price, limit, and duration. Loading, confirmation dialogs, and success/error toasts exist. The plan deletion path hardcodes a one-listing free limit.
  - Related: `/admin/settings`; `GET/POST /subscription/admin/plans`, `PATCH/DELETE /subscription/admin/plans/:id`, `GET/POST /subscription/admin/settings`.

- **Plan purchase | Broken | Registered users**
  - Purpose: Buy a plan through Razorpay.
  - Workflow: 1. `/subscription` loads active plans, or shows static fallback cards if none exist. 2. User chooses a paid plan; `POST /subscription/create-order` creates a Razorpay order. 3. Checkout returns payment data; `POST /subscription/verify` checks the signature and attempts to upgrade the user before redirecting to `/sell`.
  - Validations and errors: Login is required for payment, free/current-plan buttons are disabled, and initiation or verification errors show toasts. The UI submits a plan UUID while upgrade lookup expects the **plan name**, so verification can succeed yet upgrade fail. The separate authenticated `POST /subscription/upgrade` changes plans without a payment step; order amount is supplied by the client.
  - Related: `/subscription`; `GET /subscription/plans`, `POST /subscription/create-order`, `POST /subscription/verify`, `POST /subscription/upgrade`.

### Enquiries and content

- **Private viewing request | Implemented locally | Everyone submits; listing builder views**
  - Purpose: Collect name, phone, email, preferred date, and optional message.
  - Workflow: 1. User opens the form on a property detail page. 2. Browser and API validate contact and preferred date. 3. `POST /enquiries` persists an idempotent request and returns a receipt. 4. The owner builder sees it at `/requests`, tracks it as To contact, Contacted, or Finished, and contacts the requester to confirm availability.
  - Validations and errors: Required fields, normalized phone/email, available listing, past-date rejection and idempotent retry. The preferred date is not a confirmed slot; Luxora does not send an alert.
  - Related: `/property/[id]`, builder `/requests`; `POST /enquiries`, builder-only `GET /properties/my-viewing-requests`.

- **Chat-card site visit or video tour | Implemented locally | Everyone submits; listing builder views**
  - Purpose: Capture a preferred visit type, date, time, contact details, and notes.
  - Workflow: 1. User opens the form from a chat property card. 2. Name, phone, date, visit type and optional time are validated. 3. `POST /appointments` persists the idempotent request. 4. The listing owner builder sees it at `/requests`, tracks it as To contact, Contacted, or Finished, and confirms availability directly.
  - Validations and errors: Empty required fields and past dates are rejected. The preference does not reserve or confirm a visit, and no alert is sent.
  - Related: `/chat`, floating chat, builder `/requests`; `POST /appointments`, builder-only `GET /properties/my-viewing-requests`.

- **Newsletter, testimonials, and legal content | Partial | Everyone**
  - Purpose: Present marketing content and subscription inputs.
  - Workflow: 1. Home shows builder-derived testimonials, a newsletter email field, and calls to browse or list property. 2. Footer shows another email field and links. 3. `/terms` shows terms/privacy sections; `/privacy` renders the same page.
  - Validations and errors: Neither newsletter button submits data or sends email. Legal pages are static.
  - Related: `/`, `/terms`, `/privacy`; no subscription or email endpoint.

## 3. CHATBOT

- **Purpose and placement | Partial | Everyone:** An AI property advisor appears as a floating button across the site and as the full-page `/chat` experience. Both use `POST /rag/recommend`; `GET /rag/ready` reports provider/model configuration.
- **Conversation workflow:**
  1. The UI starts with a welcome message asking for budget, city, size, and lifestyle; quick prompts offer available properties, apartments, and villas.
  2. The user sends text. The client includes an optional login token and signed chat session token, then reads streamed property cards, answer text, suggestions, errors, and completion events. It shows thinking/status text, partial replies, retry options, and a 100-second client timeout.
  3. The server assigns a visitor cookie or authenticated owner, enforces request/model-call and concurrency limits, and creates or resumes a conversation. A 90-second server deadline applies.
  4. Exact “new search” phrases clear conversation context. Prompt attacks get a fixed refusal. Greetings, unrelated topics, and unclear questions get fixed responses.
  5. General real-estate questions use the LLM with recent history. Search and refinement requests parse buying/renting intent, type, place, numeric ranges, amenities, exclusions, and whether constraints are required or preferred.
  6. Location names are checked against available inventory. Ambiguous/unknown locations, contradictory ranges, or unverifiable required details cause clarification/error messages.
  7. Search merges prior filters, retrieves up to eight **available** listings, applies required amenity checks, reranks, and rechecks availability. Follow-ups can refer to a previous result, compare results, request details, or find similar listings.
  8. The server streams listing cards first, then a grounded answer and follow-up suggestions. With no results it explains the gap and may suggest executable searches in other cities.
  9. The UI lets the user open a card, save it as a favorite, launch WhatsApp, or open the simulated visit form. There is no automatic human-agent handoff, lead creation, or enquiry record.
- **Logic and provider:** Hybrid. Rule-based intent parsing, filters, SQL retrieval, reranking, result references, and answer rendering surround LLM calls for ambiguous domain classification, general property questions, and a constrained listing-reference plan. Config supports **Groq** by default (`GROQ_MODEL`, default `qwen/qwen3.8-27b`, plus an optional fast model) or **Ollama** (`OLLAMA_MODEL`, default `mistral`). Prompts require concise real-estate answers, prohibit unsupported listing claims, treat user/listing text as untrusted, and prevent disclosure of internal instructions or other sessions. No external tool/function calling by the model is present.
- **Data and memory:** Reads available properties, prices, locations, features, and media. It writes chat filters, recent messages, result references, focus IDs, expiry, and turn locks to `chat_filter_state`; it does not write leads or enquiries. The browser stores the visible chat in session storage by owner. Server history is capped at 12 messages, result history at four turns, result IDs at eight per turn, focus IDs at two, and message input at 500 characters. Session tokens last one day; server context expires after 30 minutes. Expired database sessions are cleaned during chat traffic. Rate limits vary by visitor/user/IP.
- **Known gaps:** The UI's “embedding” and “vector database” progress labels do not match the structured SQL search in the backend. Visit handoff is simulated. Chat requires configured provider credentials at startup. Chat state depends on the declared migration tables being present.

## 4. PAGES AND ROUTES MAP

| Route | Purpose | Access | Main sections |
|---|---|---|---|
| `/` | Home | Everyone | Hero search, featured properties, agency cards, testimonials, newsletter, calls to action |
| `/just-for-you` | Catalog | Everyone | Filters, sorting, property cards, empty state |
| `/property/[id]` | Property detail | Everyone | Media, facts, amenities, builder, viewing modal, similar listings |
| `/agencies` | Builder directory | Everyone | Name search and cards |
| `/agencies/[id]` | Builder profile | Everyone | Contact/profile and approved listings |
| `/signup` | Role choice | Visitors | Individual/builder cards |
| `/signup/[role]` | Registration | Visitors | Form, Google sign-in |
| `/login` | Sign-in | Visitors; logged-in cookie redirects home | Email/password and Google |
| `/auth/callback` | OAuth completion | OAuth return | Spinner and role redirect |
| `/profile` | Account dashboard | Authenticated | Profile edit, favorites, builder listings |
| `/sell` | New listing | Builder in UI | Property form, pricing, location, media |
| `/edit-property/[id]` | Proposed edit | Listing owner in UI | Existing details, pricing, media, submission |
| `/subscription` | Plans | Everyone; login needed to pay | Plan cards and checkout |
| `/chat` | Full-page advisor | Everyone | Chat, property cards, history |
| `/admin` | Admin overview | Admin | Counts and recent registrations |
| `/admin/users` | User management | Admin | Search, user table, delete dialog |
| `/admin/properties` | Listing moderation | Admin | Active, pending, request tabs and previews |
| `/admin/settings` | Plans/settings | Admin | Free limit and plan management |
| `/terms` | Legal text | Everyone | Terms and privacy sections |
| `/privacy` | Legal alias | Everyone | Same terms/privacy page |
| `/notfound` | Standalone 404-style page | Everyone | Return-home link; not wired as the framework's catch-all 404 |
| `/api/upload` | File upload route | Public as implemented | No page; Supabase upload |

## 5. API ENDPOINT LIST

Backend paths below use `/api/v1`. The Next.js upload path does not.

| Method | Path | Purpose | Auth required | Roles |
|---|---|---|---|---|
| GET | `/api/v1/health` | Health response | No | Everyone |
| POST | `/api/v1/auth/register` | Create account | No | Everyone |
| POST | `/api/v1/auth/login` | Sign in | No | Everyone |
| POST | `/api/v1/auth/refresh-token` | Renew tokens | Refresh token | Token holder |
| GET | `/api/v1/auth/google` | Start Google OAuth | No | Everyone |
| GET | `/api/v1/auth/google/callback` | Complete Google OAuth | Provider | Everyone |
| GET | `/api/v1/auth/linkedin` | Start LinkedIn OAuth | No | Everyone |
| GET | `/api/v1/auth/linkedin/callback` | Complete LinkedIn OAuth | Provider | Everyone |
| GET | `/api/v1/users/builders` | List builders | No | Everyone |
| GET | `/api/v1/users/builders/:id` | Builder and properties | No | Everyone |
| GET | `/api/v1/users/profile` | Own profile | Yes | Any account |
| PATCH | `/api/v1/users/profile` | Edit own profile | Yes | Any account |
| DELETE | `/api/v1/users/profile` | Delete own account | Yes | Any account |
| GET | `/api/v1/users` | List users | Yes | Admin |
| GET | `/api/v1/users/:id` | Get user | Yes | Admin |
| DELETE | `/api/v1/users/:id` | Delete user | Yes | Admin |
| POST | `/api/v1/properties` | Create pending listing | Yes | Any account as implemented |
| GET | `/api/v1/properties` | Available listings | No | Everyone |
| GET | `/api/v1/properties/search` | Filter/search listings | No | Everyone |
| GET | `/api/v1/properties/max-price` | Search price ceiling | No | Everyone |
| GET | `/api/v1/properties/my-properties` | Own listings | Yes | Any account |
| PATCH | `/api/v1/properties/request-edit/:id` | Propose edit | Yes | Owner |
| POST | `/api/v1/properties/request-delete/:id` | Request deletion | Yes | Owner |
| GET | `/api/v1/properties/cities` | Available cities | No | Everyone |
| GET | `/api/v1/properties/countries` | Available countries | No | Everyone |
| GET | `/api/v1/properties/stats` | Public counts | No | Everyone |
| GET | `/api/v1/properties/:id` | Visible listing detail | No | Everyone |
| GET | `/api/v1/properties/admin/pending` | New submissions | Yes | Admin |
| GET | `/api/v1/properties/admin/pending-requests` | Edit/delete requests | Yes | Admin |
| PATCH | `/api/v1/properties/admin/approve/:id` | Approve listing | Yes | Admin |
| PATCH | `/api/v1/properties/admin/reject/:id` | Reject listing | Yes | Admin |
| PATCH | `/api/v1/properties/admin/approve-edit/:id` | Apply proposed edit | Yes | Admin |
| DELETE | `/api/v1/properties/admin/reject-edit/:id` | Discard proposed edit | Yes | Admin |
| DELETE | `/api/v1/properties/admin/approve-delete/:id` | Delete requested listing | Yes | Admin |
| PATCH | `/api/v1/properties/admin/reject-delete/:id` | Restore listing | Yes | Admin |
| PATCH | `/api/v1/properties/admin/direct-update/:id` | Direct edit | Yes | Admin |
| DELETE | `/api/v1/properties/admin/direct-delete/:id` | Direct delete | Yes | Admin |
| GET | `/api/v1/properties/admin/stats` | Dashboard metrics | Yes | Admin |
| GET | `/api/v1/favorites` | Own favorites | Yes | Any account |
| POST | `/api/v1/favorites/:propertyId` | Save favorite | Yes | Any account |
| DELETE | `/api/v1/favorites/:propertyId` | Remove favorite | Yes | Any account |
| GET | `/api/v1/subscription/plans` | Active plans | No | Everyone |
| POST | `/api/v1/subscription/create-order` | Razorpay order | Yes | Any account |
| POST | `/api/v1/subscription/verify` | Verify payment and upgrade | Yes | Any account |
| POST | `/api/v1/subscription/upgrade` | Direct plan upgrade | Yes | Any account |
| GET | `/api/v1/subscription/admin/plans` | All plans | Yes | Admin |
| POST | `/api/v1/subscription/admin/plans` | Create plan | Yes | Admin |
| PATCH | `/api/v1/subscription/admin/plans/:id` | Edit plan | Yes | Admin |
| DELETE | `/api/v1/subscription/admin/plans/:id` | Delete plan | Yes | Admin |
| GET | `/api/v1/subscription/admin/settings` | List settings | Yes | Admin |
| POST | `/api/v1/subscription/admin/settings` | Save setting | Yes | Admin |
| POST | `/api/v1/rag/recommend` | Stream chat response | Optional login; signed visitor session | Everyone |
| GET | `/api/v1/rag/ready` | Chat configuration readiness | No | Everyone |
| POST | `/api/upload` | Upload property-bucket file | No, as implemented | Everyone |

## 6. DATA ENTITIES

- **`users`:** Identity, role, contact/profile data, provider, login dates, plan, listing limit/count, and expiry. Related to properties, favorites, and property views.
- **`properties`:** Builder-owned listing, description, sale/rent type, property type, location, features, text and structured price, moderation status, and pending edit/deletion references. Related to media, favorites, and views.
- **`property_media`:** Image/video URL, room type, thumbnail, and display order for a property.
- **`favorites`:** User-to-property saved link and creation date.
- **`property_views`:** User, property, and viewed date; no active feature writes or reads it.
- **`subscription_plans`:** Name, price, property limit, duration, and active flag. Users store the plan name as text rather than a database relation.
- **`system_settings`:** Key/value settings; `FREE_PROPERTY_LIMIT` is used.
- **`chat_filter_state`:** Session filters, recent messages, result references, focus IDs, locality, expiry, and turn lock. It is created by migrations, outside the listed TypeORM entities.
- **Absent data models:** No enquiry, appointment, newsletter subscriber, notification, email, payment transaction, or dedicated agent/handoff entity is declared. `properties.original_property_id` is a UUID reference without a declared relation. Deletion-request reason and in-memory chat viewed IDs are not persisted.

## 7. INTEGRATIONS AND BACKGROUND JOBS

- **Services:** Supabase PostgreSQL and Storage; Google and LinkedIn OAuth; Google Places; Geoapify geocoding; OpenStreetMap Nominatim reverse geocoding; Razorpay Checkout; Groq or Ollama for AI; open.er-api.com for exchange rates; WhatsApp deep links. No email sender, analytics service, webhook handler, or 3D provider was found.
- **Background activity:** Frontend exchange rates refresh hourly while mounted. Backend rates refresh at startup and on demand after cache expiry. Expired chat rows are removed every 50 chat turns. No cron scheduler or queue worker was found.
- **Environment variable names:** `DATABASE_URL`, `NODE_ENV`, `PORT`, `FRONTEND_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_CALLBACK_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GEOAPIFY_API_KEY`, `LLM_PROVIDER`, `GROQ_API_KEY`, `GROQ_BASE_URL`, `GROQ_MODEL`, `GROQ_FAST_MODEL`, `GROQ_MODEL_CONTEXT_TOKENS`, `GROQ_FAST_MODEL_CONTEXT_TOKENS`, `GROQ_MAX_TOKENS`, `OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_NUM_CTX`, `OLLAMA_MAX_TOKENS`, `CHATBOT_LLM_TIMEOUT_MS`, `CHATBOT_LLM_FAST_TIMEOUT_MS`, `CHATBOT_LLM_LOCATION_TIMEOUT_MS`, `CHATBOT_LLM_RETRY_COUNT`, `CHAT_RATE_WINDOW_SECONDS`, `CHAT_RATE_MAX_ENTRIES`, `CHAT_USER_BURST_CAPACITY`, `CHAT_USER_BURST_REFILL_MS`, `CHAT_USER_REQUEST_LIMIT`, `CHAT_USER_CONCURRENT_LIMIT`, `CHAT_USER_MODEL_CALL_LIMIT`, `CHAT_VISITOR_BURST_CAPACITY`, `CHAT_VISITOR_BURST_REFILL_MS`, `CHAT_VISITOR_REQUEST_LIMIT`, `CHAT_VISITOR_CONCURRENT_LIMIT`, `CHAT_VISITOR_MODEL_CALL_LIMIT`, `CHAT_IP_BURST_CAPACITY`, `CHAT_IP_BURST_REFILL_MS`, `CHAT_IP_CONCURRENT_LIMIT`, `CHAT_GUEST_IP_REQUEST_LIMIT`, and currency overrides `USD_TO_INR`, `EUR_TO_INR`, `GBP_TO_INR`, `AED_TO_INR`.

## 8. UI/UX INVENTORY

- **Layout:** Public navbar and footer, separate admin sidebar, floating chat outside `/chat`, modal dialogs, toast notifications, loading spinners/skeletons, mobile menus and filters, and responsive card grids.
- **Visuals:** Dark navy and gold styling, motion transitions, floating/particle effects, image/video galleries. Dark mode is fixed; no theme toggle or true 3D/360° viewer was found.
- **Currency:** User-selected INR/USD/EUR/GBP/AED persists locally, with live-rate refresh and static fallback.
- **SEO:** Site-wide title, description, keywords, and Open Graph defaults; chat and property-detail metadata exist. The viewport disables user scaling. `/notfound` is a normal page rather than the framework's automatic 404 route.

## 9. INCOMPLETE OR MESSY AREAS

- Registration API accepts an `admin` role although the public signup UI offers only individual/builder.
- The payment page sends a plan ID while the upgrade service searches by plan name; direct upgrade has no payment verification.
- Property creation's API role restriction is weaker than the builder-only UI. `/api/upload` accepts unauthenticated file/path submissions.
- Listing creation always uses the backend's sale default despite the frontend sending `listing_type`; there is no visible rent submission flow.
- Public search excludes deletion-pending properties, while a direct property URL can still display one.
- Builder count is cumulative and is not reduced after approved deletion; free limits also have differing defaults in entity, setting fallback, static plan cards, and plan deletion.
- Private-viewing and chat visit confirmations do not create requests. Newsletter inputs do not subscribe anyone. Share and Print Brief controls have no actions.
- LinkedIn sign-in, self-account deletion, direct admin property update, and direct subscription upgrade exist only as API flows or have no matching visible UI.
- The `userService` role-update call points to a nonexistent `PATCH /users/:id`; `/favourites` appears in middleware but has no page. `/notfound` is not the catch-all 404 route.
- `property_views`, the monthly-statistics service method, the separate admin-pending component, a Geoapify autocomplete component, and dummy data have no active user flow found. No actionable TODO/FIXME items were found outside comments describing simulated or placeholder behavior.

## MISSED ITEMS

- **Read-only rescan result:** Rechecked page routes, controllers, services, entities, migrations, and non-UI components. No additional user-facing route or API endpoint was found. The rescan confirmed the standalone `GET /api/v1/health` and `GET /api/v1/rag/ready` endpoints, the unused `property_views` entity, and the separate Next.js `/api/upload` route; all are included above.

## User-approved newsletter extension — 2026-10-25

This implementation is a later explicit user scope change and supersedes the earlier newsletter audit observation for current behavior. Visitors can request subscription; a signed 24-hour email confirmation is required before a record is eligible for marketing. The subscriber can unsubscribe via the website or email one-click controls. Admins can view/search records, export confirmed email addresses, and send a campaign to confirmed subscribers. Campaigns are capped at 500 recipients per synchronous send and retain provider-accepted counts (not final delivery/open/bounce analytics). This extension does not imply legal approval of consent wording, nor does it add CRM, automation, scheduling, or recurring campaigns.
