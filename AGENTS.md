# Luxora Estates — implementation instructions

## Scope and reading order
This is a fresh rebuild. Complete only the user-requested numbered step; do not automatically start the next one. Step 1 creates documentation only.

Read `docs/PROJECT_STATE.md`, `docs/DECISIONS.md`, `docs/OPEN_QUESTIONS.md`, `docs/PARITY_MATRIX.md`, and the relevant contract/UI sections before editing. Read the complete `docs/PRODUCT_SPECIFICATION.md` before the first feature implementation. Use `docs/IMPLEMENTATION_PLAN.md` for step prompts and acceptance gates.

The 20-step plan is the locked baseline. Follow its Plan change control section: one requested step and one review/commit checkpoint at a time. Routine technical choices do not create extra phases; only an explicit user scope change or evidenced blocking constraint can change the numbered plan.

The product audit is the single source for legacy functional scope. Explicit user decisions override it. Preserve behavior unless an accepted correction applies. The new UI deliberately replaces old branding/screens. Working proposals and recovered summaries are labeled; do not silently promote them to approvals or executable truth. For a conflict, finish independent work and identify the narrow decision needed before the affected step.

## Fixed architecture
- One pnpm-workspace monorepo: `apps/web`, `apps/api`, `packages/contracts` (created in Step 2).
- Next.js App Router + TypeScript + Tailwind CSS frontend.
- NestJS + TypeScript owns authentication, authorization, business rules, persistence and chatbot streaming.
- Drizzle ORM + Drizzle Kit + PostgreSQL; database access belongs in NestJS, not Next.js.
- Shared Zod contracts are the selected implementation direction; resolve schemas from documented semantics, not invented legacy DTOs.
- Next.js `/api/upload` is a thin authenticated adapter to NestJS-owned upload logic; see the unresolved internal route decision.
- React Three Fiber / Three.js / GSAP implement the approved visual direction. Spline is optional, not a required dependency.
- Initial release uses `main` and one hosted Vercel/Render/Supabase set; local development remains separate. The user reports those hosted resources exist, but their identities and settings are not verified by repository files. A second hosted environment is deferred until after project completion.

## Implementation discipline
- Preserve API-only LinkedIn OAuth, self-account deletion and direct admin editing. Do not add missing product UI to expose them.
- No new analytics, vector database, rental-authoring UI, role editor, CRM/inbox, email campaigns, calendar scheduler, notifications or automatic agent handoff.
- Do not preserve vulnerabilities as parity: no public admin signup, unauthorized uploads, caller-set payment amount, unverified paid upgrade or ownership bypass.
- Auth transport and payment edge defaults are recorded in D44–D52. Retention rules, actual commercial values, provider behavior and unknown legacy constants retain explicit gates in OPEN_QUESTIONS.md. Do not invent approval or copy unrelated project decisions.
- Keep real secrets out of code, example files, logs and reports. Public frontend variables must not contain privileged credentials.
- Keep preview/dev credentials isolated from prod. Apply migrations once through a controlled environment-verified process, not every replica startup. Do not deploy production or mutate production data without release authorization.
- Favor modular domain services, explicit DTO allowlists, SQL constraints and transactions over frontend-only protections.
- Step 2 pinned compatible versions and installed the lockfile. Check current official docs before later dependency changes.
- Use meaningful tests for authorization, transactions, payment idempotency, visibility and conversation ownership. Do not claim mock tests prove provider integration.
- Verify rendered UI, keyboard flow, responsiveness and reduced motion. Never use generated concept text as production inventory, validation limits or pricing.
- Do not spawn additional agents unless the user explicitly requests parallel agent work.

## Completion report
For each step: summarize changed files/behavior; list actual checks and results; list manual actions and blockers; update PROJECT_STATE.md and relevant parity statuses; state complete/partial/blocked. Keep later steps pending. Record mock-only/provider-unverified/deployment-not-run conditions truthfully.

After every step, explicitly tell the user whether they have manual work. If none, say "Manual work: none." Otherwise list concrete actions, distinguishing actions needed now from provider/release checks needed later, and state whether each blocks the next numbered step. Never request secrets in chat.
