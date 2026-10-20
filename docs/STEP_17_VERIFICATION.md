# Step 17 — Admin, content and parity

Date: 2026-10-20. Status: complete locally, pending this step's review/commit checkpoint. Steps 18–20 remain pending. Existing uncommitted Step 15–16 work was preserved. HEAD remains `0694028`; no commit or push occurred.

## Implemented

- Admin overview now reads server-derived counts for active accounts, builders and available listings, normalized fixed-price portfolio value, and up to six latest active account registrations.
- Fixed-price portfolio sums only currently available, undeleted `fixed` listings with active builder owners. Values convert to INR through the existing D44 rate service. When any included listing cannot convert, the total is null and the response reports the unconverted count instead of showing a partial total.
- Admin-only `GET /properties/admin/stats` and `GET /users` have strict shared response schemas. User records use an allowlist; password hashes and credentials are never serialized. The all-account list includes soft-deleted accounts so their retained state remains visible.
- `/admin/users` searches by name or email and shows active/deleted status, loading, empty, error and success states. A confirmation dialog names the account and explains soft deletion, session revocation, retention and pending-payment behavior. Admin and self deletion use the same transactional service. An unresolved payment returns `PENDING_PAYMENT`; no permanent deletion or retention schedule was added.
- The admin sidebar now activates its Users destination.
- Footer Terms/Privacy links now navigate. `/terms` and `/privacy` render the same static sections. They are clearly marked as draft because approved legal text, jurisdiction, operator contact and retention facts are absent (Q02/Q13).
- `/notfound` remains available and the root Next.js not-found route now displays the same return-home view. Site-wide title, description, keywords and Open Graph defaults are present; property pages provide title/description/Open Graph data from the public detail API. The viewport allows user scaling.
- The 226 source/add/fix rows in `PARITY_MATRIX.md` were reviewed. Implemented earlier steps now point to their evidence, accepted exclusions/API-only boundaries are labeled, and remaining external/legal/business inputs stay assigned to their documented gates. Only the two overall product-summary rows remain `NOT IMPLEMENTED` while the remaining numbered steps are pending. Synthetic inventory remains confined to QA fixtures/design preview; no app-facing dummy listings were added.
- The source audit's nonexistent role-update call was already absent. No role editor or `/favourites` page was added. LinkedIn sign-in, self-account deletion, and direct property editing remain API-only as instructed; direct plan upgrade remains disabled by the Step 13 security correction.

## Files changed for Step 17

- API/contracts: `packages/contracts/src/admin.ts`, `packages/contracts/src/index.ts`, `apps/api/src/properties/properties.controller.ts`, `apps/api/src/properties/properties.service.ts`, `apps/api/src/users/users.controller.ts`, `apps/api/src/users/users.service.ts`, `apps/api/src/users/account-deletion.service.ts`, `apps/api/src/http/api-exception.ts`.
- Web: `/admin`, `/admin/users`, `/admin/layout`, `/terms`, `/privacy`, `/notfound`, root `not-found.tsx`, `components/legal-content.tsx`, `components/not-found-content.tsx`, global metadata/viewport, footer links and admin/legal styles.
- Documentation: `PROJECT_STATE.md`, `DECISIONS.md`, `OPEN_QUESTIONS.md`, `API_CONTRACTS.md`, `UI_UX_SPEC.md`, `WORKFLOWS.md`, `PARITY_MATRIX.md`, and this report.

## Checks and boundaries

| Check | Result |
|---|---|
| `pnpm lint` | Passed for workspace packages. |
| `pnpm typecheck` | Passed contracts, API, web and tooling TypeScript checks. |
| `pnpm format:check` | Passed. |
| Production Next.js webpack build | Passed; generated all 20 routes, including `/admin/users`, `/terms`, `/privacy`, and `/_not-found`. The first sandboxed attempt hit Windows `EPERM` creating generated output; the approved retry passed. |
| `git diff --check` | Passed after the final source and documentation review. |

No test suite was run in this step. The account deletion service and payment checks have prior local test evidence in Steps 8/13; the new admin listing/statistics routes were not exercised against a local database in this step. No schema/migration, provider call, hosted access, deployment or production-data change occurred.

## Manual work

Manual work: none now. At the final manual/release pass, supply approved terms/privacy/contact text, company jurisdiction and responsible-operator details (Q13), plus the category retention/anonymization schedule (Q02). These block legal publication and permanent cleanup; they do not block Step 18 implementation. OAuth, payments, hosted storage/transport and chatbot provider quality also remain final release checks.
