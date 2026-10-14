# Luxora Estates

The Step 2 monorepo foundation is initialized: Next.js frontend, NestJS backend and shared contracts. **Database/provider integration and deployment are pending.**

Start with [GETTING_STARTED.md](docs/GETTING_STARTED.md). Actual checks and limitations are in [STEP_2_VERIFICATION.md](docs/STEP_2_VERIFICATION.md).

## Start here

1. Read [project state](docs/PROJECT_STATE.md).
2. Read [agent instructions](AGENTS.md) and [decision register](docs/DECISIONS.md).
3. Use the [20-step implementation plan](docs/IMPLEMENTATION_PLAN.md).
4. Check [open questions](docs/OPEN_QUESTIONS.md) before the affected implementation gate.

## Documents

| File                                                      | Purpose                                                                          |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [PRODUCT_SPECIFICATION.md](docs/PRODUCT_SPECIFICATION.md) | Unmodified 280-line source-code audit; legacy scope, not new deployment evidence |
| [SOURCE_REGISTER.md](docs/SOURCE_REGISTER.md)             | Provenance and limits of recovered decisions                                     |
| [DECISIONS.md](docs/DECISIONS.md)                         | Confirmed choices, recovered acceptance and working proposals                    |
| [API_CONTRACTS.md](docs/API_CONTRACTS.md)                 | Proposed rebuilt API inventory and detailed behaviors                            |
| [WORKFLOWS.md](docs/WORKFLOWS.md)                         | E–F workflow handoff and role journeys                                           |
| [UI_UX_SPEC.md](docs/UI_UX_SPEC.md)                       | New design tokens, screen layouts, 3D and accessibility                          |
| [PARITY_MATRIX.md](docs/PARITY_MATRIX.md)                 | Source-line, page, endpoint and approved-change traceability                     |
| [IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)     | Numbered Codex prompts, outcomes and manual actions                              |
| [OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md)               | Missing facts and contradictions with resolution gates                           |
| [ENVIRONMENTS.md](docs/ENVIRONMENTS.md)                   | Dev/prod boundaries and release sequence                                         |
| [PROJECT_STATE.md](docs/PROJECT_STATE.md)                 | Honest completion status and exact next step                                     |
| [VALIDATION_REPORT.md](docs/VALIDATION_REPORT.md)         | Documentary checks, not application test results                                 |

## How to use with Codex on your computer

Extract the ZIP. Open the contained `luxora-estates` folder as the project workspace. Keep `AGENTS.md` at its root. Ask Codex to read it and complete Step 3 from `docs/IMPLEMENTATION_PLAN.md`.

The chosen Windows parent directory is up to you. This package has no node_modules, credentials, live inventory, Git remote or app runtime. Step 2 has added the actual workspace files; run the setup commands before starting them. The original audit is included as a source snapshot; do not rewrite it to pretend old defects never existed.

## Step 1 acceptance

The baseline is complete when all source items are mapped, proposed decisions remain labeled, missing A–D evidence is identified, and the handoff files validate. This does not mean every future implementation decision is resolved.
