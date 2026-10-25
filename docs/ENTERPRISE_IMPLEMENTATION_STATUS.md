# Enterprise implementation work log

## Scope

User authorization: 20 October 2026 — implement the audit corrections and enterprise application improvements autonomously, without numbered-step/chunk approval checkpoints. This overrides the previous one-step limitation. Keep Next/Nest/Drizzle/PostgreSQL/Zod, existing identities and payment protections. Excluded products remain excluded. No production mutation/deployment or invented business/provider approval.

## Implemented locally

- Persistent multi-selection media queue, deduplication, preview, reorder/cover selection, removal, alt text/caption/category, drag/drop, per-file progress, cancellation and retry. Server verifies media rights for new assets, MIME signatures, limits and attachment ownership. Direct Nest uploads avoid the Vercel payload bottleneck. Video range requests are supported.
- Deleted-builder media is no longer public. Private owner/admin media previews require authenticated reads. First-image covers are consistent in discovery and saved listings.
- Exact decimal authoring/range validation; nonnegative rooms in UI/contracts/SQL; optional postcodes and supported country validation; conservative country/type/feature alias normalization without inventing unknown geography facts.
- SQL pagination, deterministic sorting, price/radius/specification filtering, bounding-box prefilter and property/media indexes. Management pages are bounded/paginated and property hydration is batched. Buyer budget currency conversion, area-basis filtering, location lookup/radius search and mobile filter drawer.
- Separate organizations/offices/memberships, developments/buildings/unit configurations, physical assets, listing drafts, media assets, revisions/status events, append-only business audit and shared rate-limit counters. Cross-organization inventory links and conflicting live asset offers are constrained in SQL and services.
- Builder inventory creation and organization/development/asset linking, save/resume/versioned owner-private drafts, listing preview/completeness/errors, typed specifications, map-location review and address precision control.
- Explicit under-offer/sold/withdrawn/expired/republication transitions, concurrency checks and moderation reasons. Side-by-side change/media review, revision history and actor evidence. Optional UTC publication expiry is enforced consistently across public discovery/detail/media/chat/contact/saved-listing availability.
- Same-origin hosted auth proxy; direct local mode remains available. Password reset/email verification use hashed, expiring, single-use tokens and password reset revokes sessions. Resend adapter requires manual verified sender setup.
- Administrator TOTP enrollment/verification, encrypted secrets, replay prevention, account attempt caps, session verification and actual recent-authentication enrollment checks. Required MFA is configurable; no public bypass/reset flow.
- Shared shadcn Button/Input/NativeSelect wrappers and Radix modal behavior, keyboard/outside dismissal, focus management, gallery, responsive authoring/inventory, and repaired admin allowance/plan submit buttons and duplicated workspace shell.
- RLS/revokes for Nest-owned tables, immutable event triggers, verified runtime TLS options/conflict validation, explicit trusted proxy ranges, PostgreSQL-hosted rate counters, schema-aware readiness and admin configuration diagnostics.
- Local migrations 0016–0022 applied. All 302 existing local listings retained. No hosted data was imported or changed.

## Verification evidence

- Final standalone `pnpm check` passed: lint, all TypeScript checks, Prettier, **20 API/tooling tests + 24 client/workspace tests**, including RFC 6238 vectors and per-user secret encryption.
- Database suite: **49 tests passed**, including expiry visibility, typed expiry edit moderation, private/public media, organization/draft isolation, shared counters, MFA, payment idempotency and existing chat/contact workflows.
- Browser checks passed for same-origin login/refresh, separate file selections, reorder, save/resume drafts, organization creation, gallery Escape/outside dismissal, mobile filters/search/width/reduced motion and saving a custom admin allowance. Final clean rerun passed.
- Local schema verification passed: 13 added tables with RLS, no public/browser-role grants, five required event/scope triggers, 302 preserved listings and 23 journal entries. EXPLAIN ANALYZE for a 12-row discovery query on the 302-listing local demo measured 5.295 ms planning and 1.254 ms execution on one run; this is not a production load benchmark.
- Final production Webpack build passed, including all new routes, security/expiry/authoring flows and generated route types. Turbopack repeatedly failed to start/connect its Windows CSS compiler, including outside the sandbox, so the build script now uses supported Webpack without changing dependency versions.

## Manual and product-policy boundaries

See `ENTERPRISE_MANUAL_SETUP.md` for exact env keys and release order. Manual work is required before production release: provider keys/sender/callback/trust setup, MFA enrollment, hosted backup/migration/deployment, real provider/browser checks, legal/operator facts, licensed inventory/media and workload/recovery targets. None blocks reviewing local code/UI.

The proposal's wider country/locality registry/translations, jurisdiction-specific registrations/documents, formal organization support/invitation authority, processed image/video variants, large-catalog paging extensions, PostGIS and regional infrastructure are not claimed as complete enterprise capabilities. They need authoritative data/policies/workload evidence. Current normalization is conservative, inventory creation views are bounded, organization membership roles are enforced but no unapproved role-editor UI was added. Legal text remains draft and actual provider integration remains unverified.

## Final status

**Local core implementation: complete for the concrete changes listed above. Overall enterprise/production readiness: partial**, pending the manual work and data/policy-dependent extensions described above. No claim is made that every candidate enterprise domain or provider integration is finished.

Final evidence: `pnpm check` passed; `pnpm test:db` passed all **49** tests; `pnpm verify:enterprise:ui` passed; `pnpm build` passed; `db:verify:local` passed; `git diff --check` passed. Total API/client/database tests: **93**. Credential-pattern scan of 102 changed/new files found zero matches; this is a limited pattern check, not an independent security audit. A Next generated-type race occurred when build and typecheck overlapped; the final quality gate was rerun successfully on its own after build/preview generation finished.

Manual work now: **none to review the local changes**. Before release: complete `ENTERPRISE_MANUAL_SETUP.md`. Existing environment files were preserved. Local migrations are applied; hosted migrations, backup restore, provider configuration/integration and deployment are not run. Current implementation changes remain uncommitted for review; no push or deployment occurred.

Hosted HTTP/auth/public-write rate counters are shared in PostgreSQL. Chat-specific in-memory provider/concurrency budgets remain per process, alongside database conversation leases and the shared HTTP limiter; aggregate chat capacity needs explicit sizing before adding replicas. Large inventory workspaces are bounded and full registry/translation/document/variant/organization-support expansion remains explicit rather than claimed as implemented.

## Implementation references

The transactional mail adapter follows [Resend's send API](https://resend.com/docs/api-reference/emails/send-email). Administrator codes use the [RFC 6238 TOTP algorithm](https://www.rfc-editor.org/rfc/rfc6238), with published test vectors exercised locally. These references do not establish provider delivery, independent security audit or compliance certification.
