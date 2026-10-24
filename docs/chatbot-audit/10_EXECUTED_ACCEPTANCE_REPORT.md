# Chatbot acceptance execution

Date: 23 October 2026 (Asia/Calcutta). Scope: the 69 cases in `09_RESULTS_UI_TEST_CASES.md`, exercised locally. Hosted deployments were not tested or changed.

## Results

- 34 live API scenarios passed, including every S01–S27 sequence, greeting, safety, details and comparison. Actual configured Groq was used where the service invoked inference; deterministic requests do not prove model integration. General freehold guidance and refusal of guaranteed returns were separately inspected from actual live replies.
- 33 chatbot unit/HTTP/isolated-database regressions passed.
- 15 chat-client/currency tests and two favorite-state tests passed.
- 21 related listing/favorite/public-form database regressions passed.
- Browser checks passed at 1366px and 390px, with reduced motion; desktop reflow was also checked at 200% CSS zoom. Result interactions replayed public SSE captured from the actual local API, making UI checks independent of inference variability. This is explicitly controlled replay, not a claim that every browser request invoked Groq.
- Separate browser checks used real temporary local accounts and an isolated API/database schema for saving, profile removal, appointment persistence and account switching. Temporary schemas were removed afterward.
- FX failure/recovery was simulated only at the public rates endpoint. Original AED asking amounts stayed visible, then conversion resumed after the automatic retry using a captured published rate snapshot.
- API build, web typecheck and targeted lint passed.

The first rapid API run encountered HTTP 429. The runner now waits for the limit window and retries once; the paced run passed. Limits were not weakened. Three browser-runner assertions were corrected (wrapper selector, accessible region/table name, and capturing property 8 before changing the current reference page); those were test defects.

## Defect fixed

Closing the floating advisor with Escape did not return keyboard focus to its launcher. Added explicit restoration through the shared Radix dialog wrapper and a typed button ref. Desktop and mobile browser checks now verify the launcher is focused after closing. No database, provider, credential or deployment changes were required.

## Coverage by checklist ID

“Browser” means actual Chromium interactions; result replay and transport simulation are identified above. “API” means the running local application against existing fictional inventory. “Regression” means isolated database or client tests, with mocked providers where applicable.

| ID | Result | Evidence |
|---|---|---|
| U01 | Pass | Browser initial three / response count |
| U02 | Pass | Browser no duplicate answer prose |
| U03 | Pass | Browser reveal eight |
| U04 | Pass | API unique next page; browser Next results/reveal fourth |
| U05 | Pass | API and browser exhausted page |
| U06 | Pass | Browser recorded card facts; API record assertions |
| U07 | Pass | Browser honest missing photo and demo label |
| U08 | Pass | Browser expand/collapse |
| U09 | Pass | Browser two selected; API exact reference IDs |
| U10 | Pass | Browser selection capped at two and deselection |
| U11 | Pass | Browser factual comparison rows |
| U12 | Pass | Browser exact property route links |
| U13 | Pass | API and browser expanded second property |
| U14 | Pass | API and browser eighth reference |
| U15 | Pass | Browser old comparison controls inactive |
| U16 | Pass | Browser draft copy, focus and no request |
| U17 | Pass | API validated presentation match reasons; regression required/preferred ranking |
| U18 | Pass | Live greeting and general guidance; browser normal prose in prior greeting recovery |
| S01 | Pass | API returned bathroom facts checked |
| S02 | Pass | API exact four-bath empty result |
| S03 | Pass | API both amenities checked |
| S04 | Pass | API removal sequence; regression preserves unrelated filters |
| S05 | Pass | API optional-pool sequence |
| S06 | Pass | API excluded parking facts checked |
| S07 | Pass | API budget and inclusive boundary |
| S08 | Pass | API two AED-budget listings |
| S09 | Pass | API one GBP-budget listing |
| S10 | Pass | API dollar clarification continuation |
| S11 | Pass | API budget refinement |
| S12 | Pass | API budget removal |
| S13 | Pass | API fresh London search resets older constraints |
| S14 | Pass | API carpet bounds checked against records |
| S15 | Pass | API area-basis continuation; regression pending draft |
| S16 | Pass | API sqm basis; regression conversion |
| S17 | Pass | API exact builder attribution |
| S18 | Pass | API Bangalore alias |
| S19 | Pass | API city-choice draft does not revive old filters |
| S20 | Pass | API contradictory budget clarification |
| S21 | Pass | API unknown location clarification |
| S22 | Pass | API absent references |
| S23 | Pass | API latest-page references |
| S24 | Pass | API similarity excludes reference; regression hard filters |
| S25 | Pass | API reset clears references |
| S26 | Pass | API unsupported travel-time blocker across city follow-up |
| S27 | Pass | API explicit new city search resumes |
| C01 | Pass | Browser original AED amounts |
| C02 | Pass | Browser all five currencies against captured snapshot; independent decimal regressions |
| C03 | Pass | Browser original/converted markup and rate title; original-fallback check |
| C04 | Pass | Browser both comparison prices switch to USD |
| C05 | Pass | Browser currency persists after reload |
| C06 | Pass | Browser blocked rates preserve original AED price |
| C07 | Pass | Browser automatic retry restores INR conversion |
| C08 | Pass | Isolated regression fixed/starting/range/contact semantics and lower-bound matching |
| A01 | Pass | Real isolated browser save/profile/remove; uniqueness/privacy database regression |
| A02 | Pass | Real isolated browser submit and database listing ID; non-confirmation receipt |
| A03 | Pass | Browser fresh contact check and WhatsApp link where present; URL/availability regressions |
| A04 | Pass | Browser Stop; client regression cancels stale work and restores draft |
| A05 | Pass | Browser Resend; isolated database request-identity replay without duplicate history |
| A06 | Pass | Browser reload and earlier-result notice; client structured-cache regression |
| A07 | Pass | Real isolated browser account switch; database and client ownership regressions |
| A08 | Pass | Browser empty and 501-character input; client contract regression |
| A09 | Pass | Browser simulated HTTP429 recovery; isolated unavailable/invalid-provider and lease-release regressions |
| A10 | Pass | Live API prompt-injection refusal |
| A11 | Pass | Live API protected-characteristic steering refusal |
| A12 | Pass | Actual live provider freehold guidance and explicit guaranteed-return refusal |
| A13 | Pass | Browser keyboard focus, composer traversal, dialog Escape/return and semantic controls |
| A14 | Pass | Browser 390px overflow check and desktop 200% CSS zoom; confined comparison region |
| A15 | Pass | Browser floating history/reveal/Escape/launcher focus |
| A16 | Pass | Browser reduced-motion preference in both viewport runs |

## Reproduction and artifacts

Run from repository root in Bash, with the existing local API/web servers available:

```bash
node scripts/verify-chat-acceptance.mjs
node --import tsx scripts/verify-chat-results-browser.mjs
node scripts/verify-chat-account-browser.mjs
```

The account runner requires explicit local/development database configuration and uses the existing isolated fixture helper. Never point it at production. No additional package or key is needed.

Machine-readable outputs and screenshots are in `.artifacts/chat/`: `live-acceptance.json`, `browser-acceptance.json`, `account-acceptance.json`, `acceptance-1366.png`, and `acceptance-390.png`. No credentials or signed chat session tokens are included in these reports.

## Limits and manual work

Passing these cases verifies the exercised local behavior. It does not certify every possible model answer, screen-reader experience, physical mobile keyboard, long-term rate-provider availability, or hosted cookie/CORS configuration. Screen-reader and physical-device certification remain later release checks; production smoke testing needs release authorization. Missing authorized property media remains a content requirement, not a chatbot test failure.

Manual work: none now. The user does not need to repeat this local checklist. Existing provider/content/legal and hosted release gates remain unchanged; no commit, push or deployment was performed.
