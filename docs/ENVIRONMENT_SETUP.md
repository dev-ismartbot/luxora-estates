# Environment templates

The examples contain placeholders and documented defaults, not working provider credentials. They cover the settings in `packages/contracts/src/environment.ts`. Optional values are commented out: leave them commented until you have actual values, because empty optional keys can fail validation. Existing real `.env` and `.env.local` files must be preserved.

## Local development

From Git Bash at the repository root, create missing local files without overwriting existing ones:

```bash
cp -n apps/api/.env.example apps/api/.env.local
cp -n apps/web/.env.example apps/web/.env.local
```

If files already exist, compare them with the examples and add missing settings individually. The API and local helpers read only `.env.local` by default; `.env` is not loaded. Shell/platform values take precedence. The web app uses Next.js environment loading. Restart local processes after configuration changes.

1. Set the API `DATABASE_URL` to the local PostgreSQL database named `luxora_estates_local`. The local runtime rejects hosted databases. URL-encode special characters in the password.
2. Configure `JWT_SECRET` with at least 32 random characters and set `AUTH_ENABLED=true` when authentication is needed. The existing `pnpm auth:setup:local` command can prepare local authentication. Newsletter signing also requires `JWT_SECRET`.
3. Set `GROQ_API_KEY` to use Groq. Keep a model available to your account. An alternative local Ollama instance must have the selected model installed.
4. Configure all three Google OAuth values together if Google sign-in is needed. The local direct callback is `http://localhost:4000/api/v1/auth/google/callback`.
5. Configure `RESEND_API_KEY` and `EMAIL_FROM` for email. The demo sender `onboarding@resend.dev` restricts real delivery to the Resend account's email address. A verified sending domain is needed for other real recipients. Resend's `delivered@resend.dev` is a simulated recipient, not an inbox or a sender.
6. Open `http://localhost:3000`, matching the API `FRONTEND_URL`. Using `127.0.0.1` as the browser hostname changes the origin.

The browser Geoapify key is optional for homepage location lookup. The city directory and listing submission do not need it. Free listing allowance and commercial plan details are configured through Admin settings in the database, not env variables.

## Hosted client demo: Vercel and Render

The repository keeps one template per app: `apps/web/.env.example` and `apps/api/.env.example`. These document local defaults; do not import them unchanged into hosting. Separate production/demo templates were removed to reduce confusion. Configure hosted values in the hosting dashboards.

On Render, set `APP_ENV=prod`, `NODE_ENV=production`, `HOST=0.0.0.0`, `FRONTEND_URL` to the HTTPS website origin, and the hosted database, JWT, TLS and Supabase media settings. Configure `AUTH_ENABLED=true` and `AUTH_COOKIE_SAME_SITE=lax` for the website auth proxy. Set Google callback to the website callback below. Keep Razorpay in test mode for demonstrations. Add actual provider credentials only for features you will demonstrate.

On Vercel, set `APP_ENV=prod`, `NEXT_PUBLIC_API_URL=https://luxora-estates-api.onrender.com/api/v1` and `NEXT_PUBLIC_AUTH_TRANSPORT=same-origin`, and use the production build. Confirm the API URL matches your service. Next.js/Vercel manages `NODE_ENV`; do not put backend secrets in frontend variables. Public-variable changes require a new frontend build. Hosted Google authentication uses the website callback `https://luxora-estates-eta.vercel.app/api/auth/google/callback`. API-only LinkedIn OAuth retains the API host callback.

Chat messages use the website's `/api/chat` streaming adapter. It forwards to the existing `NEXT_PUBLIC_API_URL` API base and returns the host-only visitor cookie on the website's own origin, so guest follow-ups work even when third-party cookies are blocked. No additional key or environment variable is needed. Deploy the frontend change to activate it; existing Render conversation signing, ownership checks and cookie security remain authoritative. Previously cached guest direct-API conversations reset once on this transport update because their visitor cookie belonged to the API host. Signed-in conversation caches remain valid. New conversations persist across page reloads. The adapter allows 120 seconds at the hosting-function boundary while preserving the API's 90-second deadline; validate streaming on the selected hosting plan during release acceptance.

`MEDIA_STORAGE_DRIVER=supabase` and all three `SUPABASE_*` settings are required for hosted media. A local media directory on Render is not a durable storage substitute. Database TLS verification must stay enabled; add a provider CA through `DB_TLS_CA_FILE` or the Node.js `NODE_EXTRA_CA_CERTS` option if the certificate chain requires it. Explicit `DB_TLS_*` configuration must not conflict with TLS query parameters in the database URL.

Hosted templates are not permission to migrate or seed a database. Apply pending migrations once through the existing environment-verified release process after confirming the target and backup/recovery readiness. Do not run migrations in the service start command.

## Operator-only variables

The hosted setup tool reads variables supplied to its command environment; it deliberately does not load local env files. Keep mutation confirmations out of persistent Render app settings:

| Variable | Purpose |
| --- | --- |
| `RELEASE_SUPABASE_PROJECT_REF` | Intended Supabase project reference for the hosted setup tool. |
| `RELEASE_CONFIRM` | Exact operation confirmation, such as `migrate:PROJECT_REF` or `first-admin:PROJECT_REF`; set only for an intended, authorized operation. |
| `RELEASE_BACKUP_CONFIRMED` | Target project reference after backup/recovery readiness is actually checked, required for migration and the location importer. |
| `RELEASE_ADMIN_EMAIL` | Existing registered account to promote through the guarded first-admin operation. |
| `NODE_EXTRA_CA_CERTS` | Trusted provider CA certificate file available to the process; needed when system trust cannot validate the provider chain. |

Use the existing hosted setup and location-directory runbooks for exact operation commands. No template enables migrations automatically.

## Secret values

Generate JWT/chat secrets and, when needed, the MFA encryption key locally. Do not use the placeholder text as a secret, print real values in shared logs, or paste them in chat. Preserve existing signing and MFA keys during routine deployments. Replace credentials that were exposed in chat/screenshots. Put privileged keys only in the API environment. Environment files containing real values remain Git-ignored.
