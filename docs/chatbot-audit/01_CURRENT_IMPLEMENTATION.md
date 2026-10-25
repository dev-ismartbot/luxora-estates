# Current chatbot implementation

Audit: 2026-10-22, current working tree. Analysis only; no application/configuration/schema changes. Static findings are distinguished from executed tests. Legacy PRODUCT_SPECIFICATION describes earlier code; current source wins where appointment persistence and expired-row retention differ.

## Architecture and lifecycle

```mermaid
flowchart TD
 UI[Next.js dialog or chat page] --> Store[Owner-scoped sessionStorage store]
 Store --> SSE[POST rag/recommend]
 SSE --> Guard[Validation, ownership, limits and DB lease]
 Guard --> Rules[Rules and local parser]
 Rules -->|unresolved input| Model[Groq or Ollama validated plan]
 Rules --> SQL[Validated filters and Drizzle SQL]
 Model --> SQL
 SQL --> Facts[Public details and visibility recheck]
 Facts --> Save[Persist state and deterministic factual answer]
 Save --> Events[SSE cards, text and suggestions]
 Events --> UI
 Model -->|general intent| General[Bounded educational answer]
 General --> Save
```

1. Floating dialog and `/chat` share state: `apps/web/src/components/chat-provider.tsx:24`, `chat-advisor.tsx:175,397`, `apps/web/src/lib/chat-store.ts:61`. Browser retains up to 20 turns per owner.
2. Fetch-based POST SSE sends cookies, optional bearer and conversation token. Same-account refresh retries once: `apps/web/src/lib/chat-stream.ts:19`.
3. Nest validates a 500-character request, resolves user/visitor identity, rate limits and acquires an atomic database lease: `apps/api/src/chat/chat.controller.ts:37`, `chat.sessions.ts:37,73`.
4. Rules handle greeting/reset/basic attack patterns; city/country inventory feeds English parsing; unresolved requests use a provider plan: `chat.service.ts:99–121`, `chat.interpretation.ts:22,45`.
5. Provider returns strict Zod intent/filter data, never executable SQL. General education is model prose; property answers are deterministic facts: `chat.provider.ts:72`, `chat.service.ts:21,132`.
6. SQL applies hard constraints, ranks preferred amenities then newest/ID, and returns eight: `chat.inventory.ts:108–155`. Details are sequential; final visibility recheck removes unavailable records: `chat.inventory.ts:157,168`.
7. State saves before answer chunks are sent. Provider calls use `stream:false`; SSE is transport streaming, not model-token streaming: `chat.provider.ts:169–187`, `chat.service.ts:231–253`. Controller provides heartbeat, backpressure, cancellation and 90-second deadline: `chat.controller.ts:53–136`.

## Implemented versus missing

| Area | Actual status and evidence |
|---|---|
| Search | Country/city, type, sale/rent, bedroom range, INR budget and required/preferred/excluded amenities; `packages/contracts/src/chat.ts:9–23` |
| International prices | Foreign listing prices convert for INR matching; foreign user budgets explicitly ask for INR (`chat.interpretation.ts:139–140`, `chat.inventory.ts:120`) |
| Memory | 12 messages, four result sets, two focus IDs, 30-minute sliding context and 24-hour signed token (`chat.sessions.ts:145–214`) |
| References | Latest numbered results/focus; compare two; details and similar search (`chat.service.ts:138–198`) |
| Companies | Public cross-builder search, builder attribution; no chat company selector, organization membership or private tenant scope in filter contract |
| Actions | Details, favorites, fresh-checked WhatsApp and appointment form wiring exist (`chat-advisor.tsx:10,42–65,137–144`). Saved-search subscriptions absent from chat contract/store |
| Geography/units | No chat bathroom, area/unit, state/locality or geospatial filter; listing inventory has more fields than chat exposes |
| Language | English rules/fixed answers; model multilingual accuracy unverified; no locale contract |
| UI | Stop/retry/reset, live status, focus/dialog and responsive styling exist; rendered keyboard/mobile behavior not tested in this audit |

## Security assessment

Owner-bound signed tokens, hashed visitor identity, lease compare-and-set, parameterized SQL, strict plans and public eligibility are strengths. Visibility requires available, unexpired, undeleted listing and active builder (`chat.inventory.ts:15`). Public cross-company discovery is intended behavior, not a demonstrated leak. No raw model SQL execution was found.

Regex/prompt defenses are incomplete against prompt injection; general prose is ungrounded. The inspected safety prompt lacks explicit housing-steering instructions (`chat.provider.ts:25`). Process-local rate/concurrency counters do not form a fleet budget (`chat.limits.ts:7–35`). Expired context is retained (`chat.sessions.ts:108`); context expiry does not establish retention compliance. Q02 remains open. Same-origin script can read browser transcripts/token, making XSS and privacy controls material.

Final recheck verifies visibility but does not atomically refresh every price/fact field (`chat.inventory.ts:168–187`); define freshness tolerance rather than claim transactional snapshot consistency.

No Critical exploit was confirmed. DB isolation tests exist but were not rerun because the fixture creates/drops schemas and this audit did not verify its target. No real inference, production request, browser audit, query-plan or load test was performed.
