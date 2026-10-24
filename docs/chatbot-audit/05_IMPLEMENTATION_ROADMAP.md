# Implementation roadmap — proposal only

2026-10-22. This audit does not authorize code changes or amend the locked numbered plan.

| Priority | Milestone | Acceptance and dependencies | Effort / risk |
|---|---|---|---|
| P0 | Release policy/security gates | Retention/processor terms, housing steering policy, deployment topology and global budget; preserve ownership/visibility boundary tests | Medium; business/legal/operator inputs |
| P1.1 | Clarification and filter correctness | G01/G04/G05: precise question, typed amenity remove/move, pending-slot resumption and reset/expiry compatibility | Medium; state migration |
| P1.2 | International structured search | Original currency/period, supported bathrooms/area/geography/company filters; FX provenance and no silently dropped hard constraints | Medium/large; data completeness |
| P1.3 | Retrieval/delivery reliability | Batch reads, bounded geography cache, stable pagination/sort, latest references and interrupted-turn reconciliation | Medium; cache invalidation/cursors |
| P1.4 | Evaluation gate | Controlled dataset plus separately authorized real provider corpus; baseline quality/latency/cost, zero hard-filter/owner leaks | Medium; provider and fixture access |
| P2 | Localization/geography/company comparisons | Canonical location/aliases, locale/unit tests and verified comparison facts; private tenancy only if separately approved | Large; scope and data model |
| P3 | Lexical/hybrid or sourced-guidance pilot | Evidence SQL cannot meet target recall; measured improvement justifies operational cost | Large; optional product approval |

Recommended first implementation milestone: P1.1 with an offline regression corpus. Preserve existing routes and deterministic listing answers, use additive versioned state/contracts and a reversible interpretation rollout. Avoid simultaneous model/schema/retrieval replacement.

Verification should combine pure state/parser tests, isolated local DB ownership/visibility/lease tests, mock protocol failure tests, separately authorized real-provider evaluation, browser keyboard/mobile checks and representative query-plan/load measurements. Mock tests prove contracts, not provider quality. Readiness does not prove inference.

Manual work now: none to review these documents. Before live evaluation: securely configure the chosen provider and authorize spending, provide representative authorized inventory. Before release: approve retention/privacy/provider terms and applicable housing policy, verify real-host streaming/cookies/FX/global budgets. These block relevant release claims, not isolated local correctness work. No secrets should be shared in chat.
