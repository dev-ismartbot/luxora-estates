# Step 15 — Chat backend verification

Date: 2026-10-16. Scope: backend only, on the existing local schema through 0015. Step 16 UI remains pending. Changes are uncommitted at the review checkpoint; the preceding Steps 13–14 checkpoint is `0694028`.

Follow-up 2026-10-20: Step 16 UI is now implemented locally; see `STEP_16_VERIFICATION.md`. The backend evidence and real-provider limitations below remain unchanged.

Status: complete locally. Real-provider quality/latency and hosted/browser verification remain explicitly unverified.

## Implemented behavior

- `POST /api/v1/rag/recommend` accepts only a message and optional signed session token. Missing authentication creates an HttpOnly visitor identity; explicitly invalid authentication fails. Visitor/user ownership never transfers implicitly on login/logout.
- Purpose-separated signing/visitor hashing, 24-hour signed tokens, successful-turn sliding 30-minute context, database-atomic 100-second leases, matching-token save/release and expired-lease recovery. Expired rows are retained; expired context is not revived. Caps remain 12 messages, four result turns, eight IDs/turn, two focus IDs and eight cards.
- Deterministic supported searches/refinements and fixed rules; ambiguous language uses a validated model interpretation. Filters include locations, listing/type, bedroom/budget ranges and required/preferred/excluded amenities. Known contradictions, multiple locations/types and unverified required amenities clarify without changing filters. Reset phrases are exact rebuild fixtures, not asserted legacy literals.
- Parameterized SQL retrieval, explicit amenity spelling aliases, preferred-feature ranking and stable newest/UUID ties. Budget matching uses existing INR rates and D44 lower-bound semantics; contact prices cannot pass numeric budgets. Missing required rates fail rather than fabricating a conversion.
- Budget interpretation uses exact decimal/BigInt arithmetic, including lakh/crore and fractional notation. Zero, negative and oversized amounts clarify rather than broadening a search; overflowing amenity constraints are rejected rather than silently truncated.
- Owned numbered references, comparison, detail and similarity; reference IDs never come from the caller/model. Deleted/hidden listings and deleted builders fail public visibility checks. Final visibility is checked again before card emission.
- Cards stream before grounded factual text and useful suggestions. Listing answers are rendered from strict public records; descriptions are excluded from factual inference. Quoted labels and bounded amenity excerpts distinguish recorded content from assistant assertions. General real-estate guidance is model generated and retains a real-provider quality gate.
- Safe SSE errors/completion, heartbeat comments, write backpressure, a fixed 90-second server deadline, disconnect cancellation, bounded model requests and recovery without late cancelled writes. A persisted successful turn may survive a subsequent network disconnect; the stream does not promise exactly-once delivery.
- Groq/Ollama native HTTP adapters, strict schema wire format for documented supported Groq models and Ollama, validated JSON fallback for other Groq models, bounded response bytes and safe error handling. No new runtime dependency, model tools, vector database, autonomous lead write or destructive cleanup.

## Acceptance fixtures and evidence

These are newly authored rebuild fixtures, not recovered legacy transcripts. Required gates: all finite critical fixtures pass; zero observed ownership leaks, hidden-result emissions, hard-filter violations or unsupported listing claims within this fixture set. This is not a guarantee over every possible user message.

| Scenario | Evidence / expected result |
|---|---|
| City/type/INR budget, lakh/crore and bedroom ranges | `chat-fixtures.mjs`, `chat.test.mjs`; explicit structured patches |
| Multi-turn search → required pool → preferred gym → compare | `chat-database.test.mjs`; constraints retained, preferred match ranks first, comparison uses recorded facts |
| Negative amenities and explicit required facts | Exclusions filter results; unrecorded required amenities ask for clarification |
| Unknown/ambiguous city and contradictory ranges | Clarification with unchanged valid search filters |
| Numbered references and similar listings | Owned history only; similarity excludes referenced IDs |
| Starting/range/contact and foreign-currency prices | Recorded amounts, configured conversion, lower-bound caveat, no contact-price numeric match |
| Visibility change during retrieval | Final visibility check removes hidden/deleted listings; deleted builder prevents references |
| Visitor/user/login/logout ownership and tampering | 401 for mismatched owners, deleted account bearer, tampered token or explicit invalid bearer |
| Context/token lifetimes and storage caps | New context after expiry, old row retained, signed token lifetime 86400 seconds; 12/4/8/2/8 caps |
| Concurrency and lease recovery | 409 for active turn; expired lease recovers; old token cannot release new lease |
| Malformed model plan and missing provider | Safe retryable SSE error; no partial turn write; lock released |
| Disconnect with late model completion | Cancelled response cannot overwrite a subsequent turn |
| 90-second server deadline | Controlled-clock controller test ends stalled work and releases lock/capacity |
| Provider wire format and failure handling | Groq fetch mock plus local simulated Ollama HTTP; schema/null normalization, oversized/malformed response and provider timeout |
| Stream order and allowlists | Shared event schemas validate every emitted fixture event; cards precede text and completion |

Checks run:

- `pnpm check`: passed after the final parser/deadline hardening: lint, types, formatting, all 18 API tests and all 14 workspace tests.
- `pnpm --filter @luxora/api test:db`: final run passed all 41 tests, including all 15 chat scenarios, unknown/ambiguous location coverage and disconnect recovery.
- `pnpm --filter @luxora/api db:verify:local`: passed; nineteen tables, nineteen FKs/PKs, twelve unique constraints and sixteen migration journal entries. No migration was applied.
- Configuration-only provider check: `provider=groq`, `providerConfigured=false`, `sessionSigningConfigured=true`, `inferenceRun=false`. No secret, raw environment value or private endpoint was printed.
- `git diff --check`: passed; no schema journal or applied migration changed. No web build/browser QA was required or run for this backend-only step; workspace frontend types/lint passed against the shared contracts.

Initial sandbox execution blocked localhost connections (`EACCES`); local HTTP/database tests passed on the approved outside-sandbox execution. Early parser/format failures were corrected; they are not counted as passing checks.

## Provider and release boundaries

The actual Groq account/model and real Ollama inference were not contacted. The Ollama server in tests is a local simulated HTTP fixture. Provider mocks establish request/validation/recovery behavior, not real reasoning quality, throughput, cost or latency. Configuration presence is not provider readiness. Model comparison and client approval remain unverified.

The opt-in command `pnpm --filter @luxora/api chat:verify:provider:local` runs three synthetic interpretation checks plus one guidance request within a 60-second overall deadline, without printing prompts/results/keys. It returns a nonzero status if unavailable or failed. A smoke pass alone does not establish client readiness: run the conversation corpus against the chosen model and actual inventory, record factual accuracy and response times, then exercise the Step 16 UI/mobile/retry flows and the existing Step 19 hosted stream gates. Model availability and schema support must be verified for the chosen account at that time.

Implementation references checked: [Groq structured output support](https://console.groq.com/docs/structured-outputs) and [Ollama chat API](https://docs.ollama.com/api/chat). Groq schema guarantees concern structure, not semantic accuracy; backend validation and fixture testing remain necessary.

No migration, hosted request, dashboard access, deployment, commit or push was performed in this step. Database tests use generated temporary schemas in the guarded local database and remove those test schemas afterward; retained application chat records are not purged. Rate/concurrency limits are process-local; the database lease protects a conversation across replicas. Multi-replica aggregate limits, actual cookies/proxy buffering and provider performance remain deployment checks.

Manual work: none now. Provider access/model evaluation and hosted/browser checks are deferred to the final manual/release pass and do not block Step 16 implementation. Q02 retention approval is required before production data release or destructive cleanup. Appointment-form integration belongs to Step 16 per the locked plan; stale Step 15 references were corrected without changing the numbered scope.
