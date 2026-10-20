# Replacing environment placeholders with real values

This guide covers the values this repository currently reads. Keep local development, provider test accounts and hosted production values separate. The example files are templates; the application reads local `.env.local` / `.env` files or the hosting provider's environment settings.

## 1. Keep real values private

- Never paste credentials into chat, screenshots, tickets, source code or this guide.
- Never put a secret in a variable whose name starts with `NEXT_PUBLIC_`. Those values are included in browser code.
- Keep provider keys in the API environment only. The only current frontend values are the public API URL and optional browser Geoapify key.
- `.env.local` files are ignored by Git. Do not force-add them. Do not replace an existing `.env` or `.env.local` file with an example.
- Use test credentials for local payment verification. Do not configure live payment credentials during local setup.

## 2. Identify which environment you are setting up

| Environment | API settings go in | Web settings go in | Use |
|---|---|---|---|
| Local computer | `apps/api/.env.local` | `apps/web/.env.local` | Development against localhost and a local database |
| Hosted release | Render service environment | Vercel project environment | The one production environment; use the actual verified URLs and resources |

Do not copy hosted secrets into local files. Do not use production database or storage credentials for local development.

## 3. Create local files without overwriting anything

Open PowerShell at the repository root (`luxora-estates`). Check whether the files already exist:

```powershell
Test-Path apps/api/.env.local
Test-Path apps/web/.env.local
```

If a command prints `True`, keep that file and edit it; do not copy over it. If it prints `False`, create just that missing file from its example:

```powershell
if (!(Test-Path apps/api/.env.local)) { Copy-Item apps/api/.env.example apps/api/.env.local }
if (!(Test-Path apps/web/.env.local)) { Copy-Item apps/web/.env.example apps/web/.env.local }
```

Open each `.env.local` in VS Code or another plain-text editor. Change only the lines needed for the local features you want to use. Leave optional lines commented (a leading `#`) until you have configured that integration. Do not send anyone the contents of these files.

## 4. Configure the local web and API addresses

In `apps/web/.env.local`, use:

```dotenv
APP_ENV=local
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
```

In `apps/api/.env.local`, use:

```dotenv
APP_ENV=local
NODE_ENV=development
PORT=4000
HOST=0.0.0.0
FRONTEND_URL=http://localhost:3000
```

The browser origin and `FRONTEND_URL` must match exactly. If you open the site at `http://127.0.0.1:3000`, set `FRONTEND_URL=http://127.0.0.1:3000`. Keep the API URL at port 4000 unless you intentionally changed the API port; if you do, update the web API URL to match. The API URL ends in `/api/v1` and contains no credentials.

## 5. Configure local PostgreSQL only if you need database-backed features

Local liveness can start without a database URL. Database features and migrations need a local PostgreSQL database named exactly `luxora_estates_local`.

1. Install/start PostgreSQL locally and create a database named `luxora_estates_local`.
2. In `apps/api/.env.local`, uncomment and replace the database URL:

   ```dotenv
   DATABASE_URL=postgresql://YOUR_LOCAL_USER:YOUR_LOCAL_PASSWORD@localhost:5432/luxora_estates_local
   ```

3. Replace the username/password with your local PostgreSQL credentials. If the password contains URL-reserved characters, URL-encode those characters in the URL.
4. Keep the host loopback (`localhost` or `127.0.0.1`) and the database name exact. The local API deliberately rejects hosted database URLs.
5. Run only the documented local migration command when you intend to initialize/update this local database. Never point it at production.

If you only want to start the app skeleton or check the liveness URL, leave `DATABASE_URL` commented.

## 6. Enable local sign-in

Email/password authentication is optional for basic startup. This repository provides a command that generates a local signing key without printing it:

```powershell
pnpm auth:setup:local
```

Run it from the repository root if local sign-in is not already enabled. It preserves an existing key in the ignored API environment. Restart the API after changing auth settings. Do not invent or reuse a production JWT secret locally. For hosted authentication, set a unique secret of at least 32 characters through Render's secret environment controls and set the cookie policy only after verifying the actual site/API origin arrangement.

## 7. Add optional integrations only when you need them

All of these values belong in `apps/api/.env.local` unless marked **Web**. Get credentials from the named provider's account/dashboard. Provider console labels can change; use its API keys, OAuth credentials, or project settings area. Keep provider test and production accounts separate.

| Feature | Values to replace | Where to get them / notes |
|---|---|---|
| Address geocoding | **Web:** `NEXT_PUBLIC_GEOAPIFY_API_KEY` | Geoapify account API key. This is intentionally public in the browser; restrict it to your local/deployed website origins and usage quotas. Needed for the listing address flow, not for basic startup. |
| AI chat via Groq | `CHAT_PROVIDER=groq`, `GROQ_API_KEY`, optionally `GROQ_MODEL` | Groq account API key and a model identifier supported by that account. The key stays API-side. Without a key, real Groq calls are unavailable. |
| AI chat via local Ollama | `CHAT_PROVIDER=ollama`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | Install and start Ollama locally, then use the local service URL and a model you have pulled. No cloud key is needed. Defaults are `http://127.0.0.1:11434` and `mistral`. |
| Google sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Create OAuth credentials in your Google developer project. Configure the exact authorized redirect URI to match the callback. Local callback: `http://localhost:4000/api/v1/auth/google/callback`. Set all three together. |
| LinkedIn OAuth callback | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_CALLBACK_URL` | Create an app and OAuth credentials in LinkedIn's developer portal. Local callback: `http://localhost:4000/api/v1/auth/linkedin/callback`. Set all three together. This is API-only; the application has no LinkedIn sign-in UI. |
| Payments (local test only) | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_MODE=test` | Razorpay dashboard test credentials. Use the `rzp_test_` key ID and test mode. Set all three together. The key secret is API-only. Do not use `live` credentials for local verification. |
| Hosted media storage | `MEDIA_STORAGE_DRIVER=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_MEDIA_BUCKET` | Use the intended Supabase project URL and service role key, and the exact private Storage bucket name. API-side only. Do not share the service-role key with the browser or put it in a web variable. Local development can keep `MEDIA_STORAGE_DRIVER=local`. |
| Currency overrides | `USD_TO_INR`, `EUR_TO_INR`, `GBP_TO_INR`, `AED_TO_INR` | Optional positive numeric values representing INR per one unit of that currency. Leave unset to use the application's documented rate provider. Do not enter guessed rates. |

For Google or LinkedIn, register the exact callback URL in the provider console and in the API environment. When hosted, replace `localhost:4000` with the verified HTTPS API origin and register that exact URI. Never mix local callback URLs with hosted credentials.

## 8. Leave defaults alone unless you have a reason

The API example already sets local ports, request limits, timeouts, database pool settings, chat limits, and local media storage. These have validated ranges and defaults in the application. You do not need to replace values such as `REQUEST_BODY_LIMIT_BYTES`, `RATE_LIMIT_WINDOW_MS`, `DB_POOL_MAX`, or chat timeout/token limits to get started. Change them only for a specific documented operational requirement.

Do not create `FREE_PROPERTY_LIMIT`, plan prices, currencies, or plan durations in environment files: these are business configuration in the application and must use values supplied by the business owner. Do not make up property rules or listing prices to remove setup warnings.

## 9. Start locally and verify without exposing credentials

1. Save the two local files.
2. From the repository root, start the app with `pnpm dev`.
3. Open `http://localhost:3000` (or the exact local host you put in `FRONTEND_URL`).
4. Check API liveness at `http://localhost:4000/api/v1/health`; an `ok` response proves the API process is serving, not that the database or provider credentials work.
5. For database readiness, use `http://localhost:4000/api/v1/health/ready` only after configuring the guarded local database.
6. If you changed API environment values, stop and restart the API. If you changed a `NEXT_PUBLIC_*` value, restart the web dev server; public values are compiled into frontend code.
7. Check browser/API errors by their field names and messages only. Do not paste environment values or credential-bearing logs into chat.

## 10. Configure the existing hosted services when the release step is authorized

The repository records that Vercel, Render and Supabase resources exist, but their exact IDs, URLs and runtime settings have not been verified here. First sign into each provider and identify the actual intended project/service; do not create duplicates or guess names/URLs.

### Vercel (web)

In the intended Vercel project's environment settings, add:

| Variable | Value |
|---|---|
| `APP_ENV` | `prod` |
| `NEXT_PUBLIC_API_URL` | The verified Render HTTPS origin followed by `/api/v1`, for example `https://YOUR-API-HOST/api/v1` (replace with the real host) |
| `NEXT_PUBLIC_GEOAPIFY_API_KEY` | Optional restricted browser key if the deployed listing geocoding flow needs it |

Vercel supplies `NODE_ENV=production`. Set the Production branch to `main` as documented in `ENVIRONMENTS.md`. Because `NEXT_PUBLIC_API_URL` is compiled into the site, changing it requires a new web build/deployment. Do not add database, JWT, OAuth, payment-secret, or Supabase service-role values to Vercel.

### Render (API)

In the intended Render service's environment settings, configure the following using verified service/project values:

| Variable | Value/source |
|---|---|
| `APP_ENV` | `prod` |
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `FRONTEND_URL` | Exact HTTPS origin of the intended Vercel site, with no path or trailing route |
| `DATABASE_URL` | PostgreSQL connection string from the intended Supabase database settings; keep it server-side |
| `AUTH_ENABLED` | `true` when hosted sign-in is ready |
| `JWT_SECRET` | Unique random server secret of at least 32 characters; store using Render's secret controls |
| `AUTH_COOKIE_SAME_SITE` | `lax` or `none` only after checking actual frontend/API origins and cookie behavior; do not guess |
| `MEDIA_STORAGE_DRIVER` | `supabase` |
| `SUPABASE_URL` | URL from the same intended Supabase project |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key from that project; secret, API-only |
| `SUPABASE_MEDIA_BUCKET` | Exact private bucket name created in that project |

Add OAuth and other provider settings only when those features are configured. For hosted OAuth, use HTTPS callbacks on the verified Render API origin and register each exact callback with its provider. Payments should remain unconfigured until plan values and test verification are ready; live payments require the separate release authorization described by the project plan. Confirm Supabase connection pooling/SSL requirements in its current project settings before choosing the database connection string.

### Supabase (database and media)

Use the intended Supabase project, not a guessed project reference. Obtain its database connection details for Render and API URL/service-role credentials for Render. Create a private Storage bucket for media and use its exact name for `SUPABASE_MEDIA_BUCKET`. Do not put the service-role key in Vercel, frontend code or local files. Apply migrations only once through the controlled, environment-verified process in the project release plan; do not run a migration from every app startup.

Do not deploy, run production migrations, or switch real users/data during this setup guide. Those actions remain behind the project's release authorization step.

## 11. Troubleshooting

- **Environment validation error:** check the named variable and its allowed format; the API intentionally does not print its secret value.
- **CORS/browser request failure:** make `FRONTEND_URL` match the browser's scheme, host and port exactly; verify `NEXT_PUBLIC_API_URL` points to the running API.
- **Auth works locally but not hosted:** verify HTTPS origins, the registered OAuth callback, and cookie SameSite/Secure behavior. Do not weaken cookie policy to silence an error.
- **Database connection failure:** verify the local database name/loopback URL or the correct hosted Supabase connection settings. Never test a local migration against hosted data.
- **Provider feature unavailable:** check that all required variables for that provider are set together in the correct environment and restart/rebuild the relevant app.
- **Secrets accidentally exposed:** revoke/rotate the affected credential in its provider immediately, update the correct secret store, and remove the exposed copy from the place it was shared. Deleting the visible text alone does not revoke it.

## What to fill in first

For ordinary local startup, set only the local web/API URLs and matching frontend origin. Add a local database URL only for database-backed features. Use `pnpm auth:setup:local` for local email/password auth. Add Geoapify or an AI provider key only when you want those integrations. Hosted Vercel/Render/Supabase values belong in provider settings during the authorized hosted-release step.
