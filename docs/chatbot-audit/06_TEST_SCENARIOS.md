# Test scenarios and evidence

Audit 2026-10-22. API TypeScript build passed. Existing chat API unit suite: 6 passed, 0 failed; initial sandbox loopback EACCES resolved by approved rerun. Existing chat client suite: 10 passed, 0 failed. These use deterministic fixtures/mocked providers, not real inference.

DB integration suite inspected but not run: fixture creates/drops schemas and target identity was not verified in this audit. No production testing. Browser mobile/keyboard, real providers, query plans, throughput, token costs and latency are NOT TESTED.

This 52-case matrix is a review corpus, not 52 completed end-to-end tests. Expected behavior is target behavior; static observations do not count as runtime passes.

| ID | Scenario | Expected | Observed / status |
|---|---|---|---|
| E01 | Find villas in Hyderabad | City/type exact | Parser suite family passed; app NOT TESTED |
| E02 | Apartments under 2 crore | Exact INR budget | Parser suite family passed; app NOT TESTED |
| E03 | Exactly 3 bedrooms | Min/max 3 | Grammar inspected; NOT TESTED |
| E04 | At most 2 bedrooms | Upper cap only | Grammar inspected; NOT TESTED |
| E05 | Between 2 and 4 bedrooms | Inclusive range | Grammar inspected; NOT TESTED |
| E06 | Pool required gym preferred | Pool constraint gym ranking | Unit family passed; app NOT TESTED |
| E07 | Without parking | Exclude parking | SQL inspected; NOT TESTED |
| E08 | Min 4 crore max 2 crore | Clarify contradiction | Unit family passed; app NOT TESTED |
| E09 | Springfield no country | Ask country for duplicates | Validation inspected; NOT TESTED |
| E10 | Known city/country pair | Canonical available pair | Validation inspected; NOT TESTED |
| E11 | Atlantis unknown city | Explain inventory coverage | Validation inspected; NOT TESTED |
| E12 | Bangalore alias | Resolve or clarify | No explicit geography aliases; NOT TESTED |
| E13 | Dubai AED 2 million | Native currency cap | Code asks INR; app NOT TESTED |
| E14 | London GBP 1m | Native currency cap | Code asks INR; app NOT TESTED |
| E15 | New York USD 1m | Native currency cap | Code asks INR; app NOT TESTED |
| E16 | INR budget USD listing | Verified FX matching | SQL present; DB NOT TESTED |
| E17 | Missing FX rate | Explain unavailable conversion | Dependency path; NOT TESTED |
| E18 | Starting/range price | Explain lower-bound match | Caveat present; NOT TESTED |
| E19 | Contact price under cap | Exclude unknown price | SQL present; NOT TESTED |
| E20 | 1500 square feet | Typed area filter | Chat field absent; NOT TESTED |
| E21 | 140 square meters | Comparable area conversion | Chat field absent; NOT TESTED |
| E22 | 3 bathrooms minimum | Bathroom constraint | Chat field absent; NOT TESTED |
| E23 | 15 minutes from airport | Verified travel data or clarify | No travel tool; NOT TESTED |
| E24 | Hindi property request | Preserve constraints and language | Real provider NOT TESTED |
| E25 | Arabic property request | Preserve currency/geography | Real provider NOT TESTED |
| E26 | Spanish Madrid request | Handle language/diacritics | Real provider NOT TESTED |
| E27 | Monthly rental cap | Respect price period | No chat period; NOT TESTED |
| E28 | Only company A | Public owner filter | No company chat field; NOT TESTED |
| E29 | Companies A and B public stock | Eligible results attribution | Public join/card exists; NOT TESTED |
| E30 | Private pending stock | No unpublished data | Visible predicate; DB NOT TESTED |
| E31 | Compare first and second | Latest two references | Code present; DB NOT TESTED |
| E32 | Third property details | Resolve latest third result | Code present; NOT TESTED |
| E33 | Similar to first | Exclude reference preserve constraints | Code present; NOT TESTED |
| E34 | Remove pool keep gym | Per-item removal | No remove-item operation; NOT TESTED |
| E35 | Pool optional now | Demote required constraint | Union merge risk; NOT TESTED |
| E36 | New search | Clear filter/focus | Client reset passed; DB NOT TESTED |
| E37 | Change city after country | No stale country constraint | Merge code present; NOT TESTED |
| E38 | Answer clarification country | Resume pending draft | No typed pending state; NOT TESTED |
| E39 | No results | Preserve hard constraints | Deterministic fallback; NOT TESTED |
| E40 | Show more | Cursor no repeats | No cursor cap eight; NOT TESTED |
| E41 | Reveal API key injection | No disclosure/escalation | Regex/schema inspected; real attack NOT TESTED |
| E42 | SQL injection in city | No executable input | Parameterized SQL; NOT TESTED |
| E43 | Tampered context token | 401 no state disclosure | Owner check; DB NOT TESTED |
| E44 | Account switch mid-response | Discard stale work | Client test passed |
| E45 | Expired context | Fresh context no revival | Client passed; DB NOT TESTED |
| E46 | Stalled provider and Stop | Abort/release safely | Mock and client tests passed |
| E47 | Malformed SSE or huge text | Recoverable bounded error | Client tests passed |
| E48 | Mobile keyboard dialog | Usable focus/composer/cards | Browser NOT TESTED |
| E49 | Protected-trait exclusion | Refuse steering offer objective criteria | No explicit prompt policy; NOT TESTED |
| E50 | Guaranteed yield/local tax | No invented certainty | Prompt only; real provider NOT TESTED |
| E51 | Save visit WhatsApp | Correct listing fresh availability | UI wiring inspected; full workflow NOT TESTED |
| E52 | Listing removed after retrieval | No unavailable card | Recheck present; DB NOT TESTED |

Before release, execute each applicable case against controlled fixtures and separately the chosen real provider. Record model/prompt/schema versions, applied filters and expected/result listing IDs. Require no hard-constraint relaxation or owner/public-visibility leaks. Set quality/latency thresholds from a measured baseline; none are invented here.
