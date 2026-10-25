# Chatbot fixes and verification — 2026-10-22

User authorized implementing chatbot corrections and selected the existing Groq/Ollama setup. Local implementation is complete for the corrections listed below. This is not a claim of perfect inference, unrestricted international data coverage or production acceptance. No new provider, dependency, destructive retention job, production migration or deployment was introduced.

## Implemented behavior

- Specific validated clarification questions are preserved. Pending filter drafts survive clarification; explicit city changes do not inherit a conflicting draft from a different city.
- Individual amenities can be removed; moving a feature to preferred/excluded removes its prior category. Existing unrelated constraints remain. Budget currency changes clear incompatible previous bounds.
- INR/USD/EUR/GBP/AED user budgets retain original amounts. Server applies available FX through parameterized SQL; ambiguous dollars ask for currency. Missing rates now explain the inability to verify the budget instead of silently relaxing it or showing a generic error. Cross-currency results disclose rate snapshot and original-price semantics.
- Chat filters support bathroom ranges, public company name, comparable area basis/unit/range, newest and ascending/descending price sorts. Company matching is exact and parameterized; public marketplace visibility still spans eligible builders. Area comparison uses square-meter conversion factors and never mixes carpet/built-up/saleable/plot bases.
- Common city/country aliases resolve only against recorded inventory. Broader geography, locality radius and travel-time data are not fabricated.
- Show more excludes seen IDs, with a bounded 256-result conversation window. Latest result numbering remains local to displayed cards. A bounded window is not an unlimited stable snapshot cursor.
- Optional request IDs reconcile an immediate retry of the latest saved turn without duplicating history; fresh details are retrieved for replayed property cards. Changed message with the same ID is rejected. Historical retries after intervening turns are not a general-purpose idempotency API.
- Hosted owner/IP counters and expiring concurrency leases share the existing PostgreSQL rate-limit table across replicas. Local development retains its existing in-memory limits. Capacity leases expire after interrupted-process failure; normal completion removes them. No new table or DDL is required.
- Detail reads run concurrently with a maximum of eight. SQL still enforces public status, expiry, deletion and active-builder checks. Final visibility recheck remains.
- Basic deterministic housing-steering refusal and provider policy instructions were added. This is defense in depth, not a complete multilingual legal/compliance guarantee.
- HTTP 429 from the model has a dedicated user-facing message. Provider verification reports only safe status categories; no secrets/provider payloads are printed.
- UI shows applied filter chips, original budget currency, privacy link and sensitive-information reminder. Existing Stop/retry/reset, SSE validation, account isolation and card actions remain.

## Gap disposition

| Audit gap | Current disposition |
|---|---|
| G01 | Fixed: model clarification question retained |
| G02 | Implemented five-currency budget matching and snapshot disclosure; live FX availability remains external |
| G03 | Bathrooms, company, area and sort implemented; locality/state/rental-period capabilities require additional source semantics and are clarified rather than invented |
| G04 | Individual removal/category movement implemented |
| G05 | Pending drafts implemented within existing JSONB locality state |
| G06 | Bounded show-more and sorting implemented; unlimited stable snapshot cursor remains optional |
| G07 | Bounded concurrent details implemented; geography/amenity batching/cache and measured load tuning remain future optimization |
| G08 | Shared hosted limits/capacity implemented and tested across instances |
| G09 | Baseline refusal and safety prompt implemented; jurisdiction/legal review and broad adversarial evaluation remain release work |
| G10 | No destructive deletion policy invented; Q02 remains a manual business/legal gate |
| G11 | Latest-turn retry reconciliation and clearer status/errors implemented |
| G12 | Existing HTTP operational logging remains; dedicated semantic quality/cost observability is not implemented. Expanded evaluation harness and regression coverage added |
| G13 | Inventory-bound aliases added; canonical global geography IDs/gazetteer remain a separate data/model enhancement |
| G14 | Public company filtering implemented; private organization tenancy is not added |
| G15 | Provider instructed to canonicalize multilingual input; full localization and multilingual quality remain unverified |
| G16 | Recorded area and builder provenance added to factual answers; a separate comparison matrix UI remains optional |
| G17/G18 | Semantic/document retrieval and canonical offer dedup are not required to fix current search and remain separately scoped architecture/data enhancements |

## Verification evidence

- API TypeScript build passed.
- Expanded chatbot API/unit and isolated local PostgreSQL integration run: 28 tests passed, zero failed, including shared hosted limiter instances, native-currency constraints, area conversion, pending clarification, retry replay and pagination.
- Client suite: 10 tests passed in the recorded run; final post-change rerun recorded in completion report.
- Web typecheck and API lint passed in recorded runs; final rerun recorded in completion report.
- Real Groq smoke: search, comparison, classification and general guidance passed initially. Expanded run passed its first three interpretation cases, then returned HTTP 429; remaining international/unit/company/multilingual real-model cases are NOT VERIFIED. Do not equate mocked plans with inference accuracy.
- Playwright against actual local web/API at 1366px and 390px: greeting worked, native USD filter chips visible, missing-FX explanation preserved constraints, no horizontal page overflow. Screenshots: `docs/verification/chatbot-updated-390.png`, `chatbot-updated-1366.png`, `chatbot-filters-390.png`, `chatbot-filters-1366.png`. This is not exhaustive screen-reader/device testing.
- Verified localhost/development target before DB testing. Integration fixtures created and removed isolated test schemas. Local browser smoke created synthetic visitor conversations; no production data was changed.

## Operator work and release limits

Now: no new credentials or migrations are required for these local fixes. Groq's actual 429 quota must recover or be increased before broad live-model acceptance can pass. Verify FX provider availability or explicitly managed valid currency-rate overrides; missing rates are now handled honestly. No arbitrary fallback rates are supplied.

Before release: approve retention/processor/privacy and applicable housing policy, verify hosted streaming/cookies, run the remaining real-model evaluation after quota recovery and approve deployment. These block production acceptance, not local review. No claim of perfect or legally compliant international recommendations is made. Dedicated semantic telemetry, fully localized responses, global canonical geography, stable snapshot pagination, vector/document retrieval and cross-company asset dedup remain explicitly unimplemented enhancements.
