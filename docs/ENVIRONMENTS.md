# Initial hosted environment

Decision (2026-10-14): The initial release uses one hosted environment from `main`: one Vercel frontend project, one Render NestJS service, and one Supabase project for PostgreSQL and Storage. A second hosted environment is deferred until after project completion. Local development remains available with `APP_ENV=local` and `NODE_ENV=development`; the existing `APP_ENV` values remain supported. The eventual hosted release uses `APP_ENV=prod` and `NODE_ENV=production`.

No cloud resources, URLs, IDs, credentials, or deployments have been independently verified from this repository. The user confirms that the frontend and backend were deployed and a Supabase project was created using the documented guidance. Their exact identities, URLs, configuration, runtime health and database migration state remain unverified here. Names below are configuration proposals until matched to actual resources. Render's configured region is Singapore and its web service plan is `free`; the Supabase region and plan are not recorded. Repository configuration permits automatic Git deployment after provider connection; do not infer its current behavior from these files.

| Resource | Initial release | Status |
|---|---|---|
| Git branch | `main` | Local worktree was clean on `main` at `4b56e64` before this documentation update; it tracked `origin/main`. Remote state was not queried. |
| GitHub repository | One private repository | Local `origin` is configured as `https://github.com/dev-ismartbot/luxora-estates.git`; repository visibility and current remote state were not queried. |
| Vercel project | `luxora-web` | User confirms frontend deployment; actual project identity, URL, Production branch and runtime health are unverified. Repository config sets root `apps/web` and enables Git deployments for `main` only. |
| Render service | `luxora-api` | User confirms backend deployment; actual identity, URL, connection and runtime health are unverified. Blueprint specifies `free`, `singapore`, branch `main` and `autoDeployTrigger: checksPass`. |
| Supabase project | `luxora` | User confirms creation; actual project ref, region, plan, database/storage configuration, credentials and migration state are unverified. |
| Runtime | `APP_ENV=prod`, `NODE_ENV=production` | Render blueprint sets both; set `APP_ENV=prod` in Vercel. Vercel manages `NODE_ENV=production` for hosted builds. |
| Frontend/API origins | Exact HTTPS URLs after provisioning | Set Render `FRONTEND_URL` and API CORS origins to the Vercel origin; set Vercel `NEXT_PUBLIC_API_URL` to the Render HTTPS `/api/v1` base. |

## Hosting configuration

- Vercel Root Directory is `apps/web`; include source files outside that root for workspace package access. Install: `corepack pnpm@11.25.0 install --frozen-lockfile`. Build: `corepack pnpm@11.25.0 --filter @luxora/contracts build && corepack pnpm@11.25.0 --filter @luxora/web build`. The Git rule enables `main` and disables other branches. Set the project's Production branch to `main` in Vercel's Production environment Branch Tracking; `vercel.json` does not select the Production branch. Once connected, pushes to `main` create production deployments.
- Render builds from the repository root in Singapore on the `free` web service plan using `render.yaml`, starts `pnpm --filter @luxora/api start`, and checks `/api/v1/health`. After the service is connected to GitHub `main`, `autoDeployTrigger: checksPass` deploys commits only after CI checks pass. Verify free-tier availability and runtime limits before provisioning.
- The Blueprint defines no Render database. Supabase provides PostgreSQL and Storage. Nest owns application authentication and database access. Store database and service credentials in backend secrets only; never in Vercel public variables or Git.
- Provider connection may trigger an initial deployment; review the provider setup flow and release readiness before connecting. This task changes repository configuration only. Step 19 performs release readiness and acceptance locally or with approved nonproduction fixtures; Step 20 owns provider setup and the first hosted rollout after explicit release authorization.

## Configuration ownership

| Destination | Values |
|---|---|
| Vercel (public) | `APP_ENV=prod`, `NEXT_PUBLIC_API_URL=<Render HTTPS URL>/api/v1`; platform `NODE_ENV=production`. |
| Render (server) | `APP_ENV=prod`, `NODE_ENV=production`, `HOST=0.0.0.0`, exact `FRONTEND_URL`, and backend-only secrets as features land. |
| Supabase | One project ref, database connection and storage credentials, held in the corresponding backend secret store. |
| Local development | `APP_ENV=local`, local Next/Nest URLs on `localhost`, and local PostgreSQL when Step 4 adds database access. Keep local database credentials out of Git; no hosted credentials required for the skeleton. |

`NEXT_PUBLIC_API_URL` contains no credentials. Never put database URLs, Supabase service-role keys, JWT/OAuth/payment secrets, or storage service keys in public frontend variables, browser code, examples, logs, or Git. Do not point local development or previews at release data by default. The runtime secret set will be finalized as features land.

## Ordered manual actions

1. Git `main` and `origin` exist locally. Before release, verify remote repository access, visibility and the intended release commit.
2. When hosted verification is authorized, match the user-reported Vercel, Render and Supabase resources to actual project IDs, URLs, regions and plans. Confirm hosting limits, CORS origins, callback URLs and billing. Avoid creating duplicates.
3. At the authorized deployment step, verify Vercel's Production branch is `main` and Render's Git connection/checks-pass behavior. Review deployment behavior before changing connections or settings; enter secrets through provider controls.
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
| Nest payments | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, required `RAZORPAY_MODE=test|live` when credentials are present, and optional `RAZORPAY_API_TIMEOUT_MS` (default 8000 ms). The `rzp_test_`/`rzp_live_` key prefix must match the selected mode. Keys are server-only; never add them to frontend variables. |
| Nest public forms | `PUBLIC_WRITE_RATE_LIMIT` defaults to 10 writes per endpoint/client socket address within `RATE_LIMIT_WINDOW_MS` (default 60 seconds). This is process-local and uses the socket address; forwarded headers are not trusted. |
| Nest chat identity | Optional server-only `CHAT_SESSION_SECRET` (at least 32 characters), otherwise purpose-derived `JWT_SECRET` keys. Signing and visitor hashing use different derivation purposes. No random startup fallback; missing keys fail closed. Hosted visitor cookies share the explicitly verified `AUTH_COOKIE_SAME_SITE` policy and use Secure. |
| Nest chat provider | `CHAT_PROVIDER=groq|ollama` (default groq); server-only `GROQ_API_KEY`, `GROQ_MODEL` (default `qwen/qwen3.8-27b`), optional `GROQ_FAST_MODEL`; `OLLAMA_BASE_URL` (default local `http://127.0.0.1:11434`) and `OLLAMA_MODEL` (default mistral). Native HTTP adapters require no added SDK. Readiness never returns keys or the Ollama URL. |
| Nest chat limits | Defaults: `CHAT_PROVIDER_TIMEOUT_MS=20000`, `CHAT_MODEL_MAX_TOKENS=900`, `CHAT_MODEL_CALL_LIMIT=2`, `CHAT_VISITOR_RATE_LIMIT=10`, `CHAT_USER_RATE_LIMIT=20`, `CHAT_IP_RATE_LIMIT=30`, `CHAT_MAX_CONCURRENT=4`. Request limits share `RATE_LIMIT_WINDOW_MS` and `RATE_LIMIT_MAX_KEYS`; use socket IP, never forwarded headers. These are bounded, process-local rebuild defaults, not recovered legacy values. Conversation locks are database-backed across replicas; rate/concurrency counts are per process. |
| Nest storage | `MEDIA_STORAGE_DRIVER=supabase`, `SUPABASE_URL`, private `SUPABASE_MEDIA_BUCKET`, server-only `SUPABASE_SERVICE_ROLE_KEY`; local uses ignored `.local-media` |
| Geocoding/chat/currency | Provider settings and documented fallback overrides from the source inventory |
| Deployment | `APP_ENV`, `NODE_ENV`, `PORT`, `FRONTEND_URL`, exact allowed origins |

Full legacy variable inventory is in `PRODUCT_SPECIFICATION.md` section 7. Keep `.env.example` placeholders only. Schema validation should reject missing critical values while allowing a documented feature-disabled skeleton mode; placeholders are not provider readiness.

Chat provider verification is explicitly opt-in: `pnpm --filter @luxora/api chat:verify:provider:local --configuration-only` reads configuration and prints booleans without inference; omitting that flag runs a bounded synthetic provider smoke check and may consume provider quota. Neither command runs on startup, migration, `check`, tests or CI. Real inference, model selection by measured quality/latency, and hosted buffering/cookie/deadline checks remain deferred to the final authorized manual/release pass. No real provider was contacted during Step 15.

## Local chat QA

Step 16 local browser QA helper: after building contracts/API, run `pnpm --filter @luxora/api exec node scripts/preview-chat-local.mjs` in a controlled local session. It requires the existing guarded local database, creates an isolated test schema with clearly labelled synthetic records, binds port 14001 by default and disables real inference. Its default frontend origin is `http://localhost:13001`; a separately launched frontend can use the existing `LUXORA_AUTH_PREVIEW=true` output directory and a process-only `NEXT_PUBLIC_API_URL=http://localhost:14001/api/v1`. This helper is not a deployment/startup path. Use a terminal with stdin and enter `stop` for teardown; after stopping the preview, `--cleanup-orphans` removes only generated local test schemas with the exact synthetic user/property signature. Never use it to purge application records. Existing normal development commands remain unchanged.

## Deployment verification

Verify health/config, DB pool and migration state, HTTPS/CORS/cookies, provider callbacks, uploads at the allowed limit, visibility/ownership, exactly-once payment application, stream duration, mobile behavior and reduced-motion fallback. Record provider and deployed evidence separately from local mocks/builds.
