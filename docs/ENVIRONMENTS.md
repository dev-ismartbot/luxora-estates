# Initial hosted environment

Decision (2026-10-14): The initial release uses one hosted environment from `main`: one Vercel frontend project, one Render NestJS service, and one Supabase project for PostgreSQL and Storage. A second hosted environment is deferred until after project completion. Local development remains available with `APP_ENV=local` and `NODE_ENV=development`; the existing `APP_ENV` values remain supported. The eventual hosted release uses `APP_ENV=prod` and `NODE_ENV=production`.

No cloud resources, URLs, IDs, regions, plans, credentials, or deployments are verified. Names below are proposals, not provisioned resources. Automatic Git deployment stays disabled until the deployment step.

| Resource | Initial release | Status |
|---|---|---|
| Git branch | `main` | Local empty `main`; staging/commit previously blocked by `.git` write denial. Remote and push pending. |
| GitHub repository | One private repository | Pending creation; URL pending. |
| Vercel project | `luxora-web` | Proposed; not created. Root `apps/web`; `apps/web/vercel.json` disables Git deployments. URL pending. |
| Render service | `luxora-api` | Proposed; not created. Repository-root build context; `render.yaml` uses `main` and `autoDeployTrigger: off`. URL pending. |
| Supabase project | `luxora` | Proposed; not created. Region, project ref, database/storage URLs and credentials pending. |
| Runtime | `APP_ENV=prod`, `NODE_ENV=production` | Render blueprint sets both; set `APP_ENV=prod` in Vercel. Vercel manages `NODE_ENV=production` for hosted builds. |
| Frontend/API origins | Exact HTTPS URLs after provisioning | Set Render `FRONTEND_URL` and API CORS origins to the Vercel origin; set Vercel `NEXT_PUBLIC_API_URL` to the Render HTTPS `/api/v1` base. |

## Hosting configuration

- Vercel Root Directory is `apps/web`; include source files outside that root for workspace package access. Install: `corepack pnpm@11.25.0 install --frozen-lockfile`. Build: `corepack pnpm@11.25.0 --filter @luxora/contracts build && corepack pnpm@11.25.0 --filter @luxora/web build`. Keep `git.deploymentEnabled: false` until the deployment step.
- Render builds from the repository root using `render.yaml`, starts `pnpm --filter @luxora/api start`, and checks `/api/v1/health`. Keep `autoDeployTrigger: off` until the deployment step. The blueprint omits region and plan pending account/billing choice; select and record them before applying it.
- Supabase provides PostgreSQL and Storage. Nest owns application authentication and database access. Store database and service credentials in backend secrets only; never in Vercel public variables or Git.
- Do not connect a provider in a way that starts an initial deployment during setup. The first hosted rollout belongs to Step 20 after explicit release authorization. Step 19 performs release readiness and acceptance locally or with approved nonproduction fixtures; it does not create a second hosted environment.

## Configuration ownership

| Destination | Values |
|---|---|
| Vercel (public) | `APP_ENV=prod`, `NEXT_PUBLIC_API_URL=<Render HTTPS URL>/api/v1`; platform `NODE_ENV=production`. |
| Render (server) | `APP_ENV=prod`, `NODE_ENV=production`, `HOST=0.0.0.0`, exact `FRONTEND_URL`, and backend-only secrets as features land. |
| Supabase | One project ref, database connection and storage credentials, held in the corresponding backend secret store. |
| Local development | Existing `.env.example` defaults and local scripts; no hosted credentials required for the skeleton. |

`NEXT_PUBLIC_API_URL` contains no credentials. Never put database URLs, Supabase service-role keys, JWT/OAuth/payment secrets, or storage service keys in public frontend variables, browser code, examples, logs, or Git. Do not point local development or previews at release data by default. The runtime secret set will be finalized as features land.

## Ordered manual actions

1. Create one private GitHub repository without generated starter files. From a shell with `.git` write access, review and commit on `main`, add the remote, and push `main`.
2. Select provider regions, plans, billing and domains. Confirm actual hosting limits, availability, CORS origins and callback URLs before provisioning.
3. At the authorized deployment step, create one Vercel project, one Render service and one Supabase project. Disable automatic and initial deployments until the coordinated release is ready; enter secrets through provider controls.
4. Record actual resource IDs, URLs, regions, plans and status here. Apply reviewed migrations once through a controlled, environment-verified process; coordinate backend/frontend release and smoke checks.
5. Revisit a second hosted environment only after project completion. Design its isolation, credentials, storage and branch flow then; no second resource is approved or required for the initial release.

## Build and release boundaries

- `packages/contracts` is built into both consumers and has no separate deployment. Shared-contract and lockfile changes require both application builds.
- Use a controlled migration runner, not migration on each replica startup. Backups, restoration and rollback require a tested runbook before release. Do not copy local/test records into release data.
- The `/api/upload` adapter and 90-second chat stream require actual hosting request-size and streaming tests. Q01/Q09 govern routing decisions.
- Vercel and Render releases are not atomic. Coordinate deployment order and preserve compatibility between old frontend and new backend during rollout.
- Preview deployments must remain disabled or isolated from release secrets and data. A second hosted environment can be considered after completion.

## Environment inventory

| Class | Examples / owner |
|---|---|
| Public frontend config | `NEXT_PUBLIC_API_URL`; public checkout key or restricted browser Maps key only if required |
| Server frontend config | Nest forwarding target/auth adapter config; no privileged browser keys |
| Nest database | `DATABASE_URL`; migration-only URL/credential through release runner |
| Nest auth | `JWT_SECRET`, `JWT_REFRESH_SECRET`, expiration values; session/CSRF design Q01 |
| Nest OAuth | Google and LinkedIn client IDs/secrets/callback URLs |
| Nest payments | Razorpay key ID/secret; environment-validated mode |
| Nest storage | Supabase project/storage config and server-only service credential |
| Geocoding/chat/currency | Provider settings and documented fallback overrides from the source inventory |
| Deployment | `APP_ENV`, `NODE_ENV`, `PORT`, `FRONTEND_URL`, exact allowed origins |

Full legacy variable inventory is in `PRODUCT_SPECIFICATION.md` section 7. Keep `.env.example` placeholders only. Schema validation should reject missing critical values while allowing a documented feature-disabled skeleton mode; placeholders are not provider readiness.

## Deployment verification

Verify health/config, DB pool and migration state, HTTPS/CORS/cookies, provider callbacks, uploads at the allowed limit, visibility/ownership, exactly-once payment application, stream duration, mobile behavior and reduced-motion fallback. Record provider and deployed evidence separately from local mocks/builds.
