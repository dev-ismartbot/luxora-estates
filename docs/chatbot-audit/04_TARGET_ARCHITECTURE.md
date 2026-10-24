# Target architecture

2026-10-22. Retain Next.js, NestJS, Drizzle and PostgreSQL. Refactor incrementally; SQL and public authorization remain authoritative. No vector database, autonomous tools or provider migration is needed for the next milestone.

| Layer | Current | Proposed |
|---|---|---|
| Interpretation | Rules then validated model patch | Supported/unsupported constraints, typed operations, locale and clarification slots |
| State | Filters, messages, results, focus | Versioned state, pending draft, original budget/unit, turn identity |
| Search | Exact predicates, preferences/newest, eight | Shared public predicate, batch details, cursor/sort and explainable ranking |
| Response | Factual cards and generic model clarification | Precise question, applied filters, unknowns, FX metadata, hasMore |
| Operations | Local limits, bounded calls | Topology-appropriate shared budget, redacted metrics, regression corpus |

```mermaid
flowchart LR
 A[Next chat and filter summary] --> B[Nest ownership and budget]
 B --> C[Validated intent and operations]
 C --> D[Clarification or versioned state]
 D --> E[Server public search policy]
 E --> F[PostgreSQL hard predicates]
 F --> G[Optional lexical score]
 G --> H[Fresh facts and provenance]
 H --> I[Persist turn and emit validated SSE]
 I --> A
```

## Proposed contracts, not implemented

Keep `/rag/recommend` for compatibility. Version state/events before extending them. Proposed plan: operations `{field,op:set|add|remove|clear,value}`, original budget `{currency,minimum,maximum,period}`, area `{kind,unit,minimum,maximum}`, canonical geography, public builderId, sort/cursor. Clarification: reasonCode, question, requestedSlot, safeOptions and pendingDraftId. Results: items, appliedFilters, unsupportedConstraints, matchedPreferences, hasMore/nextCursor and FX source/asOf. Reject unknown schema versions safely.

## Retrieval and authorization

Resolve typed geography, validate conflicts, derive exact SQL predicates, convert decimal money once using an explicit FX snapshot, then score preferences. Preserve required/excluded constraints regardless of semantic ranking. Distinguish gross/net/plot area and rent periods; ask when ambiguous. Unknown facts remain unknown. Re-read facts or define freshness tolerance before display.

Company selection uses canonical owner identity. Public marketplace search can span builders. If private organizations are later approved, authentication supplies membership scope below every search/details/compare/cache/retrieval tool. Caller-supplied company IDs are filters, never authorization. DTOs expose only public contact facts. No model-generated SQL or arbitrary write tool.

## Providers and sourced guidance

Keep Groq/Ollama adapters until task-specific evaluation supports a change. Strict structured output where supported plus application semantic validation always. An OpenAI adapter is an optional comparative experiment. Hosted agents/sandboxes add unnecessary permissions to bounded property search. General education needs uncertainty and market boundaries; sourced legal/tax guidance would require authorized dated documents, citations and review, not model confidence.

## Reliability and costs

Retain lock-token compare-and-set and owner checks. Add turn identity to reconcile save-before-delivery interruptions. Bound queues/tokens/calls/retries under one deadline. Separate DB/provider/first-card timings; set SLOs only after baseline measurement. Log outcome/version/latency/token aggregates without raw transcripts or secrets. Cache bounded public geography and batch detail reads before adding services. Hybrid retrieval remains benchmark gated and explicitly optional.
