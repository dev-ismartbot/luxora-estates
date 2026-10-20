# Local setup and verification

## Prerequisites
Use Node.js 24.19.0 (or compatible 24.x >=24.15) and pnpm 11.25.0. A `.nvmrc` is included. Node 24 is selected consistently for the ESM backend, shared package and Next config loader. Git setup is Step 3.

Install pnpm once if needed:
```bash
npm install --global pnpm@11.25.0
```

Extract the Step 2 ZIP and open its `luxora-estates` folder. If merging into an existing local copy, preserve any real `.env` files and personal changes. The ZIP excludes dependencies, generated builds and secrets.

## Start both applications (Git Bash / macOS / Linux)
```bash
pnpm install --frozen-lockfile
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm dev
```
Only copy examples when the destination does not already exist. Replace the example values in the copied files with your own environment values; leave optional provider entries commented until you configure them. PowerShell can use `Copy-Item` instead of `cp`.

- Frontend: http://localhost:3000
- Backend liveness: http://localhost:4000/api/v1/health
- Expected JSON: `{"data":{"status":"ok"}}`

The root dev script builds contracts first, then watches contracts and starts both apps. Use Ctrl+C to stop. Step 7 supplies the fonts, shared navigation, UI components and static architectural hero. Step 8 adds `/profile` and a local file-backed upload flow. Property workflows and live 3D remain later steps.

API defaults: port 4000, local environment, frontend origin http://localhost:3000. Next binds 127.0.0.1 explicitly. If using the browser at http://127.0.0.1:3000 rather than localhost, set FRONTEND_URL accordingly; CORS intentionally uses an exact origin.

## Checks
```bash
pnpm check
pnpm build
pnpm verify:runtime
```
`check` runs lint, typechecks, formatting and unit tests. `pnpm test:db` runs isolated local PostgreSQL/HTTP integration tests, including auth, profile/media ownership, upload limits, listing lifecycle, payment recovery and chat. `build` builds contracts, API and frontend in dependency order. `verify:runtime` builds, starts both apps in production and development modes, checks HTTP/contract/CSS/CORS/404 and preview exclusion, then uses headless Chromium to verify the mobile menu, account signup navigation and mobile overflow. Install the Chromium binary once with `pnpm exec playwright install chromium`. Ports 3000 and 4000 must be free; stop `pnpm dev` first.

## Design system review

After `pnpm dev`, open `/`, `/login`, `/signup` and `/internal/design-system` on http://localhost:3000. The internal preview is development-only and returns 404 in production; it has no public navigation link. Its prices, records and actions are explicitly labeled QA fixtures. Check keyboard controls, confirmation/drawer Escape and focus return, phone layouts and currency selection. Space Grotesk and Geist are self-hosted with their licenses; there is no font setup action. Later route labels stay unavailable until the corresponding feature step implements them. Step 7 evidence and remaining human checks are in `STEP_7_VERIFICATION.md`.

`pnpm test:db` requires the existing ignored API environment to explicitly select local/development and `localhost/luxora_estates_local`. It creates and drops uniquely named test schemas plus one temporary transaction table; it does not change application records. Normal `pnpm test` requires no database/provider credentials. Backend foundation defaults and remaining deployment limits are in `STEP_5_VERIFICATION.md`.

To run apps separately:
```bash
pnpm dev:api
pnpm dev:web
```
Each command belongs in a separate terminal. Production builds can be started after `pnpm build`:
```bash
NODE_ENV=production pnpm --filter @luxora/api start
pnpm --filter @luxora/web start
```
`pnpm smoke` checks already-running servers; environment overrides SMOKE_API_URL and SMOKE_WEB_URL are available. The verification script uses its own local ports and local environment only.

## Configuration boundaries

For a step-by-step list of every currently supported environment value, where to obtain it, and where to enter it, see [Replacing environment placeholders with real values](ENV_VALUE_REPLACEMENT_GUIDE.md). It separates local setup from hosted configuration and keeps credentials out of Git.

Step 6 local auth: `pnpm auth:setup:local` enables email/password auth and generates a signing key only if missing in ignored API configuration, without printing it. It has already been run in this workspace; restart the local API to load the change. OAuth additionally needs the server-only provider values in the API example. See `STEP_6_VERIFICATION.md`; never paste secrets into chat or public variables.

`pnpm test:db` now also runs auth HTTP tests in generated local test schemas, removed after the tests. `pnpm preview:auth:local` serves disposable local auth UI on ports 13000/14000 with a separate `.next-auth-preview` directory. In its interactive terminal, type `stop` and press Enter to close it and remove its schema. When normal ports are occupied, use `pnpm verify:runtime --api-port=14001 --web-port=13001` for isolated startup checks.
API loads `apps/api/.env.local` then `apps/api/.env`; existing platform variables take precedence. Next loads its standard environment files from apps/web. Use `apps/api/.env.example` for server settings and secrets (database, auth, OAuth, AI provider, payment, and hosted storage). Use `apps/web/.env.example` for public frontend settings (`NEXT_PUBLIC_API_URL` and optional restricted Geoapify key). Never place real secrets in `NEXT_PUBLIC_*` or examples. Keep real values in ignored `.env.local` files or the host's secret settings; do not commit them.

Both API and Next configuration validate APP_ENV/NODE_ENV and URL values through the shared Zod package. Hosted dev/prod require NODE_ENV=production and explicit HTTPS service origins. Validation errors report field names/messages without credential values. DATABASE_URL is optional for liveness-only startup; the pool connects lazily when readiness or a database operation is requested. Local URLs must select loopback and `luxora_estates_local` without query parameters or fragments.

Do not set hosted APP_ENV=local as a workaround. Set the correct environment values when Step 3 provisions resources. NEXT_PUBLIC_API_URL is compiled into the frontend; changing it requires rebuilding/redeploying.

## Drizzle and providers
Drizzle schema and migrations began in Step 4; Step 5 adds managed API database access, safe error envelopes, guard infrastructure and process-local limits. Step 6 implements local email/password authentication and session revocation; OAuth requires separately configured credentials and real provider verification. Step 8 stores local uploads in ignored `apps/api/.local-media` by default. Hosted mode requires `MEDIA_STORAGE_DRIVER=supabase`, a private Supabase Storage bucket and backend-only `SUPABASE_SERVICE_ROLE_KEY`; do not put this key in web variables. The local API rejects hosted database targets; the database connectivity probe is at `/api/v1/health/ready`.

## Troubleshooting
- Node engine error: use the selected Node 24 line and pnpm 11.25.0.
- Package import error after extracting: run the root build/dev command so contracts are compiled before consumers.
- Service unavailable: confirm API is running, API URL and frontend origin match, and port 4000 is available.
- Frozen-lockfile mismatch: preserve the supplied package files and lockfile; do not silently substitute versions.
- Build scripts: pnpm 11 uses allowBuilds in pnpm-workspace.yaml. Approved native build packages are explicit; other new packages need a deliberate decision.
- No readiness claim: health only confirms the Nest process is serving requests.
