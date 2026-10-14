# Local setup — Step 2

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
Only copy examples when the destination does not already exist. PowerShell can use `Copy-Item` instead of `cp`.

- Frontend: http://localhost:3000
- Backend liveness: http://localhost:4000/api/v1/health
- Expected JSON: `{"data":{"status":"ok"}}`

The root dev script builds contracts first, then watches contracts and starts both apps. Use Ctrl+C to stop. The frontend is a minimal Step 2 page, with a client-side service connection indicator. Its final fonts, navigation, property UI and 3D are later steps.

API defaults: port 4000, local environment, frontend origin http://localhost:3000. Next binds 127.0.0.1 explicitly. If using the browser at http://127.0.0.1:3000 rather than localhost, set FRONTEND_URL accordingly; CORS intentionally uses an exact origin.

## Checks
```bash
pnpm check
pnpm build
pnpm verify:runtime
```
`check` runs lint, typechecks, formatting and four foundation tests. `build` builds contracts, API and frontend in dependency order. `verify:runtime` builds, starts both compiled apps, checks HTTP/contract/CSS/CORS/404, stops them, then checks the dev apps. Ports 3000 and 4000 must be free; stop `pnpm dev` first. A browser-rendering test is not bundled or claimed.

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
API loads `.env.local` then `.env` from apps/api; existing platform variables take precedence. Next loads its standard environment files from apps/web. Never place real secrets in NEXT_PUBLIC_* or examples.

Both API and Next configuration validate APP_ENV/NODE_ENV and URL values through the shared Zod package. Hosted dev/prod require NODE_ENV=production and explicit HTTPS service origins. Validation errors report field names/messages without credential values. DATABASE_URL is optional in the skeleton; it does not create a connection or prove database readiness.

Do not set hosted APP_ENV=local as a workaround. Set the correct environment values when Step 3 provisions resources. NEXT_PUBLIC_API_URL is compiled into the frontend; changing it requires rebuilding/redeploying.

## Drizzle and providers
Drizzle schema, migrations and the PostgreSQL driver integration are implemented in Step 4. Supabase, Google/LinkedIn OAuth, Razorpay, geocoding and AI credentials are not required here. Authentication/guards, full API error envelopes and rate-limit infrastructure belong to later steps.

## Troubleshooting
- Node engine error: use the selected Node 24 line and pnpm 11.25.0.
- Package import error after extracting: run the root build/dev command so contracts are compiled before consumers.
- Service unavailable: confirm API is running, API URL and frontend origin match, and port 4000 is available.
- Frozen-lockfile mismatch: preserve the supplied package files and lockfile; do not silently substitute versions.
- Build scripts: pnpm 11 uses allowBuilds in pnpm-workspace.yaml. Approved native build packages are explicit; other new packages need a deliberate decision.
- No readiness claim: health only confirms the Nest process is serving requests.
