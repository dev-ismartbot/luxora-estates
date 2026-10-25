# Industry research

Accessed through Firecrawl on 2026-10-22. OpenAI Developers Agents guidance consulted as an alternative; no provider execution or credentials required. Living documentation publication dates were not stated unless noted. No quality/latency/cost benchmark was measured.

| Source | Date | Relevance |
|---|---|---|
| [OpenAI Structured Outputs](https://platform.openai.com/docs/guides/structured-outputs) | Living docs | Schema-constrained plans are appropriate; application must still validate meaning and permissions. Luxora already applies this pattern. |
| [PostgreSQL full text search](https://www.postgresql.org/docs/current/textsearch-intro.html) | PostgreSQL 18 docs | Lexical parsing/ranking can extend descriptive recall without extra datastore; keep price/visibility constraints exact. |
| [pgvector](https://github.com/pgvector/pgvector) | Living repository | Optional exact/approximate similarity inside PostgreSQL; not justification for adding vector infrastructure now. |
| [Ollama](https://github.com/ollama/ollama) | Living repository | Existing local-serving option; hosting hardware and operations are real costs. |
| [Promptfoo](https://github.com/promptfoo/promptfoo) | Living repository | Potential evaluation/red-team runner; not installed or benchmarked here. |
| [OWASP LLM01](https://genai.owasp.org/llmrisk/llm01-prompt-injection/) | 2025 taxonomy | Layered permission/data boundaries matter; prompt instructions and schema compliance alone do not ensure safety. |
| [Zillow official announcement](https://investors.zillowgroup.com/news-and-events/news/news-details/2023/Zillows-new-AI-powered-natural-language-search-is-a-first-in-real-estate/default.aspx) | 2023-01-26 | US example of natural descriptions and saved search. Historical product claim, not independently tested performance. |
| [Bayut](https://www.bayut.com/) | Publication unknown | Search excerpt advertises UAE BayutGPT and drive-time/map search. Page scrape hit human verification 503; interaction and feature depth unverified. |
| [HUD housing discrimination](https://www.hud.gov/helping-americans/fair-housing-act-overview) | Living official guidance | US housing protections make demographic steering a policy concern; does not establish worldwide compliance. |

## Architectural comparison

| Approach | Benefit | Cost/complexity | Luxora decision |
|---|---|---|---|
| Rules + constrained model plan + SQL | Exact hard filters and explainable facts | Low incremental infrastructure; fallback model latency | Retain; first fix interpretation/state correctness |
| Above + PostgreSQL lexical retrieval | Description keywords/aliases | Medium: dictionaries, indexes and ranking evaluation | Pilot after structured search coverage |
| Above + embedding/hybrid reranking | Subjective phrases and semantic recall | Medium/large: embedding refresh, index recall, evaluation and model costs | Optional measured experiment; never relax hard constraints |

No evidence justifies a standalone vector DB, autonomous agent framework or model-written SQL. Structured inventory retrieval already grounds answers. Document RAG requires authorized, dated material and citations; it is useful only if sourced guidance becomes an approved capability. Current Groq/Ollama adapters can remain. OpenAI is an optional future evaluated provider, not an approved migration.

Zillow emphasizes natural property descriptions in a US market; Bayut's excerpt emphasizes UAE-local exploration. Neither reveals internal ranking/security architecture. Luxora should first preserve currency, unit and geographic identity before adopting lifestyle/commute features. No competitor hands-on UX was tested.

Measure hard-filter violation rate, clarification resolution, parser-only rate, plan validation, result relevance, zero-result recovery, p50/p95 database/provider/first-card latency, tokens and cost. Compare providers on one versioned corpus; no invented thresholds or prices. Cost model: interpreted turns × measured tokens × current provider rates + hosting/geodata/FX/monitoring.

Privacy/retention and processor terms need market-specific review. US protected-trait exclusion/steering should be refused in favor of objective property requirements; accessibility needs must not be confused with discriminatory exclusion. Other jurisdictions require their own review. No global legal compliance is claimed.
