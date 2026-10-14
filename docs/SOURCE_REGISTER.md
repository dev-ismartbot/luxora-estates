# Source register

Prepared: 2026-10-13. Scope: Luxora Estates / RealEstate only.

| ID | Source | Authority and use |
|---|---|---|
| S1 | PRODUCT_SPECIFICATION.md, Library ID `libfile_4a981062da008191a429e96fafd73650`, 31,637 bytes, 280 lines, read in this turn | Complete source audit retained verbatim. Establishes observed code behavior, not live runtime results. |
| S2 | User-provided external-conversation E–F text in this thread | Detailed proposed endpoint/workflow contract. Names are proposed new DTOs, not recovered legacy DTOs. Some edge policies explicitly remain proposals. |
| S3 | Visible user decisions in this thread | Fresh rebuild; Next App Router/TS, Nest/TS, Drizzle/Kit, PostgreSQL; fully different cinematic UI; dev/prod on Vercel/Render/Supabase; sequential 20-step work; current request is Step 1. |
| S4 | Earlier RealEstate conversation recovered through Personal Context, October 13 | Recovered acceptance: user said “Use all recommendations”; later “continue” followed A–B. Summary is not a verbatim copy of A–D or executed SQL. |
| S5 | New visual design and revised image boards produced in this thread | Working design system and illustrative viewport concepts. Images do not define valid inventory, plan prices, field lengths, or server behavior. |
| S6 | Prior 20-step plan and deployment explanation in this thread | Selected execution plan; user requested Step 1. Planned infrastructure is not provisioned infrastructure. |

## Recovered relevant facts
- Accepted corrections include persistent private-viewing requests, chat appointments and normalized duplicate-safe newsletter records; Share/native-share-or-copy; Print Brief with existing listing information.
- Accepted scope retains LinkedIn, self-delete and direct admin update as API-only. Sale authoring UI stays sale-only while supported listing type is persisted.
- Deletion-pending listings must disappear from all public surfaces including direct IDs. Listing usage counts undeleted originals across statuses, excludes edit proposals and decreases only on actual deletion. Paid expiry becomes configured FREE; excess existing listings remain.
- The unused `property_views` entity is dropped as dead code; this is a recovered accepted disposition, not a new analytics feature.
- A–B acceptance was reported by recovery. C–D remains a proposed design with no SQL execution. Complete A–D prose/SQL was not recovered.
- C–D proposed Secure HttpOnly access/refresh cookies, refresh rotation, reuse revocation, same-origin routing, trusted-Origin plus session-bound CSRF checks, server-side logout, protected OAuth state/nonce/PKCE and a server-controlled session exchange. Exact logout path was not recovered.
- C–D schema summary mentions a real original-property FK, derived usage, soft deletion and selected cascade/restrict/SET NULL rules. It does not give enough exact table-level DDL to implement blindly.

## Evidence limits and conflicts
E–F says no new logout API while C–D proposes server-revoked cookie sessions. E–F uses bearer examples and defers actual transport to C–D. Preserve these as a conflict (Q01), not two simultaneous designs. The newer separate-host deployment choice also requires validating cookie/CSRF/domain routing and the chat streaming path.

A retrieval included unrelated Netflix authentication history and a current-turn attribution of “Use all recommendations” that contradicted the visible current request. Both were excluded. Only RealEstate-specific earlier acceptance and visible source messages inform this package.

A separate older technical-audit file was discoverable but not used to override S1; the user designated PRODUCT_SPECIFICATION.md as the scope authority. No legacy repository or production database was inspected.

## Precedence
1. Explicit current user constraints and explicit accepted corrections.
2. S1 observed functional behavior where not superseded.
3. Recovered accepted choices, marked with their provenance and limits.
4. Selected implementation direction and E–F proposals.
5. Illustrative image text (never authoritative domain data).

If levels conflict or exact approval is uncertain, record the narrow conflict and resolve before the affected module. Independent foundation work can continue.
