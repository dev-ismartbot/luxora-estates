# Multinational real-estate data model — working proposal

20 October 2026. This is a requirements/design proposal requested during the project audit. It is not an approved schema, migration plan, replacement for the locked implementation plan or authorization to add the tables below. Preserve existing IDs, account ownership, payment evidence, moderation history and accepted sale-only scope. Business values, retention periods, supported market policies and provider contracts are not invented here.

## Assessment

The current 19-table model is a transactional foundation for a small sale-listing marketplace: server-owned auth, refresh rotation, protected ownership, moderation snapshots, exact monetary conversion helpers, unique favorite/payment constraints and idempotent payment/form workflows already exist. Those are useful foundations.

The model is not yet sufficient for multinational development inventory. A `properties` row currently represents both an advertised home and its listing, while a `users` row also represents a builder's company. It lacks project/unit hierarchy, measured area, country-aware addressing, structured local attributes and a durable listing lifecycle. Search and moderation read paths are not bounded for large inventory. Environment setup cannot fix these structural gaps.

## Essential distinctions

1. **Person:** a human who signs in. Account sessions/provider identities belong here.
2. **Organization:** a verified developer/agency with legal and public identity; multiple people may work for it. The organization is not a shared login.
3. **Real asset:** a physical apartment, house or parcel. It persists when an advertisement is withdrawn or a publisher changes.
4. **Development:** a named project/community containing phases/buildings/unit types/units. It can have a starting price and multiple configurations; it is not automatically an individual available home.
5. **Listing:** the time-bound offer to sell an asset or approved development offering, with publisher, mandate, price, visibility, source, dates and moderation/version history.

The researched 300 developments must not become 300 invented individual units. A two-to-four-bedroom development should store available configurations, not an arbitrary bedroom count of three. Its starting price must not be presented as a specific unit's fixed price.

```mermaid
erDiagram
  USER ||--o{ ORGANIZATION_MEMBERSHIP : belongs
  ORGANIZATION ||--o{ ORGANIZATION_MEMBERSHIP : has
  ORGANIZATION ||--o{ DEVELOPMENT : publishes
  DEVELOPMENT ||--o{ BUILDING : contains
  BUILDING ||--o{ UNIT : contains
  DEVELOPMENT ||--o{ UNIT_TYPE : offers
  UNIT_TYPE ||--o{ UNIT : describes
  UNIT ||--o{ LISTING : advertised_as
  ORGANIZATION ||--o{ LISTING : publishes
  LISTING ||--o{ LISTING_REVISION : versions
  LISTING ||--o{ LISTING_MEDIA : presents
  MEDIA_ASSET ||--o{ LISTING_MEDIA : attaches
  LISTING ||--o{ LISTING_STATUS_EVENT : records
```

This diagram is conceptual. Detached houses and land need an asset route without a building. Development-level offers need an explicit target type; do not implement unchecked polymorphic IDs. Choose enforceable foreign keys or a shared asset identity with subtype tables. A listing must reference exactly one permitted offer target.

## Proposed domains

| Domain | Candidate entities | Required behavior |
|---|---|---|
| Accounts | Existing users, auth identities, sessions | Keep Nest as identity authority; add recovery/contact verification and stronger admin authentication only through accepted scope |
| Organizations | Organizations, offices, memberships, verified identifiers | Separate people from companies, record ownership/verification evidence, scope actions by organization and market; no unapproved public role editor |
| Geography | Countries, administrative regions, localities, addresses | ISO country codes, country-dependent address/postcode rules, translations, IANA timezone where scheduling semantics actually need it |
| Development inventory | Developments, phases/buildings, unit types, physical units/parcels | Distinguish shared amenities/configuration from exact available unit; model real parent relations and unique local references |
| Listings | Listings, revisions, status events, source references | Unique publisher/reference keys, explicit approval/publication/expiry transitions, duplicate prevention, seller authority and last-verification date |
| Measurements | Typed area measurements, unit conversion basis | Decimal values, original area unit, carpet/built-up/saleable/plot basis; no comparison between incompatible area definitions |
| Property attributes | Governed types/features and market-specific attribute definitions | Searchable canonical values with local names; controlled extensions for market-specific requirements, not one unrestricted JSON bag |
| Prices | Listing offer terms, price changes, FX observations | ISO currency identity, exact decimals/minor-unit policy, starting/range/fixed distinctions, original currency, provider timestamp and conversion provenance |
| Media | Assets, variants, attachments, rights/provenance | Separate object metadata from listing associations; bytes/MIME/checksum/dimensions/duration, room/category, order/cover, alt text, approved permissions and visibility |
| Verification/documents | Mandates, relevant registrations, verification evidence | Restricted access, evidence status and expiration; country-specific regulatory fields only when confirmed necessary; avoid publicly exposing private documents |
| Moderation/audit | Existing requests extended with decisions and actor evidence | Reviewer, reason, time, version, before/after state, conflict protection and append-only business audit events |
| Commerce | Existing plans/orders/events/entitlements | Preserve idempotency and immutable purchase/provider evidence; approved tax/invoice/refund rules need separate requirements before expansion |
| Customer requests | Existing enquiries and appointment preferences | Actual consented records linked to listing and publisher; define who handles them without implying a CRM or calendar feature |
| Privacy/operations | Consent evidence, retention policy metadata, safe operational events | Purpose and disposition rules, actor traceability, redacted diagnostics, backup/recovery and measured operational targets |

Do not choose table counts as a quality metric. Some candidate entities can be combined after invariants and queries are defined. The appropriate result is a coherent transactional model with explicit boundaries, not a target of 50 or 100 tables.

## Field/invariant requirements

- Property type controls relevant fields: studios, plots and houses should not have identical required inputs. Negative room counts are invalid. Unknown must remain distinct from zero. Country rules determine which address fields are meaningful. Full address visibility requires an explicit privacy choice.
- Store original area and area basis as decimal facts; derive display conversions consistently. Keep floor number/total floors, parking, furnishing, tenure and possession/construction information where relevant. Unknown facts should remain null instead of becoming plausible-looking defaults.
- Use stable canonical country/property-type/amenity identifiers. Keep local display strings and translations separately. Deduplicate sources by provider/external ID and record verification dates; descriptions and photos require provenance and allowed use.
- A development may have many unit types, a unit type many actual units, and a unit multiple historical listings. Prevent simultaneously conflicting published listings by an accepted publisher/asset uniqueness rule. The exact legal multi-agent rule is a business requirement, not an assumption.
- Published listing fields should satisfy documented completeness rules; a draft can be incomplete. Revisions should preserve the approved version while new changes await moderation. A sold/withdrawn/expired listing should not be treated as available inventory. Soft deletion is a retention state, not a substitute for the sales lifecycle.
- Keep display currency conversion separate from charge currency and original asking price. Persist the rate/snapshot used for transactional decisions where needed. Never let caller-supplied totals create entitlements. Existing provider-order and verification protections should be retained.
- Enforce check constraints, foreign keys, required uniqueness, ownership scopes and atomic transitions in PostgreSQL and Nest. Frontend checks improve UX but do not define authorization. Avoid broad public database policies.

## Search and performance

For a measured larger inventory, move pagination and appropriate filtering into indexed SQL. Use deterministic sort/cursor boundaries. Evaluate composite/partial indexes for publication status, publisher/owner, location, property type and supported price queries; add child-FK lookup indexes where needed. Replace per-listing moderation queries with bounded joined/batched reads.

Evaluate PostGIS geography points and GiST indexes for radius/map bounds in metres; maintain explicit coordinate precision and exact/approximate location policy. Current code computes distance in application memory. Inspect EXPLAIN plans and representative data volumes before adding a separate search service. PostgreSQL text search may be sufficient initially. No vector database or new analytics is required by this proposal.

Represent FX filtering explicitly rather than writing mutable converted money back over original values. Avoid loading every listing and all media just to return one page. Cache only safe public data with documented visibility invalidation. Sensitive and pending assets must preserve authorization checks.

## Security and deployment boundaries

- Keep a modular Nest application with PostgreSQL; no evidence currently requires microservices, regional database sharding or Kubernetes. Set availability/latency, recovery point and recovery time targets first, then size deployment and monitoring to those targets.
- Audit actual Supabase Data API grants/RLS. Application tables need not be exposed to browser database roles because Nest owns access. Separate migration and runtime privileges; verify database TLS. Public storage permissions are separate from private application records.
- Scope organizational actions by membership and permission, retain actual user identity, and define global support/admin boundaries. A user must not be able to switch organizations by editing an ID. Implement organization isolation only when the organization feature is approved and tested.
- Record business decisions in an audit trail without copying passwords, tokens, full request bodies or private documents into logs. Define retention before cleanup. A blanket permanent-delete cascade conflicts with payment/verification evidence.
- Handle large uploads outside Vercel's function payload bottleneck while preserving upload authority, signatures, size checks and attachment ownership. Add safe processing/variants only after workload and hosting choices are understood.
- Cross-site cookie failures need a tested transport design; buying a domain is not the only possible resolution. Verify same-origin proxy implications, callback registration and upload limits rather than changing SameSite repeatedly.

## User journeys to redesign with this model

1. Builder onboarding and verified company profile, followed by the appropriate development/unit/listing choice.
2. Saveable authoring draft with country-aware address, typed specifications, precise price semantics and a persistent media workspace.
3. Listing preview and completeness review, then moderated publication with actionable feedback.
4. Buyer discovery with meaningful area/location/budget controls, mobile filter experience, trust/source/freshness details, accessible gallery and contact request.
5. Admin review of exact changed fields/media, bounded queues, decision evidence and ownership verification.

Batch multi-image selection, cover selection and upload recovery are immediate usability work. Project/unit support, organizations, additional lifecycle states and market-specific compliance are schema/contract changes requiring an accepted requirements update. Rental authoring, CRM/inbox, marketing campaigns, calendar scheduling, notifications and role-editor UI remain outside existing approved scope. Interactive 3D/virtual tours require authorized assets and device/performance acceptance; the current homepage uses an approved illustrative static image.

## Safe evolution of the existing system

Write and review the revised entity definitions and invariants before migrating. Use additive tables/columns and an explicit old-to-new identity map, backfill verified facts only, validate counts/FKs/money/visibility and cut over compatible APIs/UI deliberately. Preserve existing payment/session/ownership IDs and history. Test restoration and rollback before release. Keep demo fixtures separate from real inventory and do not derive missing bedroom/bathroom/price facts from research guesses.

The immediate bug/configuration fixes in `PROJECT_AUDIT_2026-10-20.md` can be scoped independently. The enterprise model remains proposed; the locked 20-step baseline is unchanged until an explicit accepted scope change.
