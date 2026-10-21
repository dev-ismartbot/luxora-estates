# Operator setup and release checklist

Updated 20 October 2026. The implementation is local. No production migration, deployment, provider-account change or real payment was performed.

## What you need to do now

No manual work is needed to keep reviewing the local application. Existing local account/provider configuration was preserved. New recovery email and administrator MFA need the optional configuration below before those features can be exercised with real providers/devices.

Never paste credentials into chat, Git, a screenshot, or a `NEXT_PUBLIC_*` variable.

## Local optional feature configuration

For local email/MFA testing, use the same server key names in `apps/api/.env.local`. Public browser keys belong in `apps/web/.env.local`. Preserve existing values, add only the missing keys, and restart `pnpm dev` after local changes. There is no need to modify local environment files merely to review the changes; ordinary local sign-in and the existing configured features are preserved.

## Render: server environment

Keep the values already configured, then check these in the API service's Environment screen:

| Key | Value or action |
| --- | --- |
| `APP_ENV` | `prod` |
| `NODE_ENV` | `production` |
| `FRONTEND_URL` | `https://luxora-estates-eta.vercel.app` |
| `DATABASE_URL` | The intended Supabase database connection string; server only. Confirm the target before migrations. |
| `AUTH_ENABLED` | `true` when authentication is ready |
| `JWT_SECRET` | Preserve the strong existing server secret; rotating it signs users out. |
| `AUTH_COOKIE_SAME_SITE` | `lax` for the new same-origin web authentication flow |
| `MEDIA_STORAGE_DRIVER` | `supabase` |
| `SUPABASE_URL` | Your project's HTTPS URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only service role credential |
| `SUPABASE_MEDIA_BUCKET` | The existing private media bucket name |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Existing OAuth web client credentials |
| `GOOGLE_CALLBACK_URL` | `https://luxora-estates-eta.vercel.app/api/auth/google/callback` |
| `GROQ_API_KEY` | Your server-only Groq key, if AI chat is enabled |
| `GROQ_MODEL` | Existing supported configured model; verify hosted inference separately |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_MODE` | Configure together if paid plans are offered. Use test mode before any real charge. |
| `RESEND_API_KEY` | A transactional-email sending key, if recovery/verification emails are enabled |
| `EMAIL_FROM` | An email sender verified with the email provider; do not invent a sender you do not control |
| `MFA_ENCRYPTION_KEY` | Stable, randomly generated 32-byte key encoded as base64url; protect it in your secret manager and recovery backups |
| `ADMIN_MFA_REQUIRED` | Set `true` after the encryption key and operator recovery process are ready; admins are then routed to authenticator enrollment/verification |
| `DB_TLS_REQUIRED` | `true` for explicit verified runtime TLS |
| `DB_TLS_CA_FILE` | Optional absolute path to the provider CA certificate, e.g. a Render Secret File; needed if system trust does not validate its chain |
| `TRUST_PROXY_CIDRS` | Only hosting ingress IPs/CIDRs verified for your topology. Leave empty until verified. Never use blanket forwarded-header trust. |

For explicit `DB_TLS_*` configuration, remove `sslmode`, `sslrootcert`, `sslcert` and `sslkey` query overrides from `DATABASE_URL`. The application rejects conflicting policies. Do not use `NODE_TLS_REJECT_UNAUTHORIZED=0` or `rejectUnauthorized:false`.

To generate the MFA key in your own Git Bash terminal:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Copy that value directly into the server secret setting. Do not send it here. Losing or replacing this key prevents decryption of enrolled authenticator secrets. Operator-assisted MFA recovery requires verified identity and an audited database procedure; password reset does not bypass MFA. There is no public MFA reset endpoint.

**Blocks:** hosted email delivery until sender/key setup; required administrator MFA until key/enrollment; verified TLS until trust setup. These do not block local code review.

## Vercel: frontend environment

Set these for Production and redeploy the frontend after changing public variables:

```dotenv
APP_ENV=prod
NEXT_PUBLIC_API_URL=https://luxora-estates-api.onrender.com/api/v1
NEXT_PUBLIC_GEOAPIFY_API_KEY=<your-public-restricted-geocoding-key>
```

Do not copy server secrets into Vercel public variables. Authentication uses the website's `/api/auth` proxy automatically on hosted domains. Large files upload directly to the authenticated Nest API, retaining server size/signature/ownership checks. The old Next upload adapter remains for compatibility; the application no longer sends gallery/profile bytes through it.

Optional local transport check: set `NEXT_PUBLIC_AUTH_TRANSPORT=same-origin` in the local frontend environment. The browser verification script sets this in its isolated preview automatically.

**Blocks:** deployed browser API access/geocoding if missing or incorrect. No paid website domain is required.

## Google, email, storage and payments

1. In the existing Google web OAuth client, add the exact Vercel callback above to Authorized redirect URIs. Retain the local API callback if local Google sign-in is still needed. Verify the app's publishing/branding/audience settings for the accounts you intend to support.
2. Verify the transactional sender with Resend and set its two server variables. Test a real password-reset and verification email, including expiry, spam-folder delivery and one-use behavior. Delivery has not been provider-tested by this implementation.
3. Keep the Supabase media bucket private. Verify upload/read rights with real media after release, including a file over 4.5 MB and a video seek request. Do not enable public table or storage policies to bypass an error.
4. Restrict the public Geoapify key to the intended browser origins according to the provider's settings. Test location lookup on the real frontend domain.
5. Verify Groq inference and Razorpay test checkout/recovery on the hosted deployment. Confirm approved plan prices/durations and free allowance in Admin settings. Real charge, tax, refund and invoice rules remain business/provider work.
6. Enroll each administrator at `/admin/security` using a time-based authenticator app. Store/recover the authenticator securely. Enrolled accounts always need a code on a new session, even if global MFA enforcement is disabled.

## Controlled hosted migration and deployment

These changes add migrations **0016 through 0022** after the previous 0015 baseline. They retain existing user, listing, session and payment IDs. The local database now has 32 application tables; table count is not a quality target.

1. Confirm the intended Supabase project, backup/export availability, a tested restore procedure, runtime database privileges, and maintenance/recovery arrangements. No backup restoration was tested against your hosted account.
2. Use a clean release checkout containing all migrations. Do not run the old 19-table demo SQL against production. Existing fictional demo data and research candidates are not licensed live inventory.
3. Follow `HOSTED_DATABASE_SETUP.md` in one controlled terminal. Reuse its project verification, CA trust and target confirmation. Run the setup tool's `verify`, then the guarded `migrate` once. Do not add migration commands to each API startup.
4. Review the RLS/revoke migration with the runtime database role. Nest needs application-table access while Supabase `anon`/`authenticated` roles must not. A non-owner runtime role needs deliberately scoped grants/policies; do not disable RLS or grant browser roles broad access.
5. Deploy the reviewed API and frontend, coordinate the callback/cookie change, then check `/api/v1/health/ready`. Readiness checks required schema columns; it is not a provider integration certificate.
6. Sign in as admin, open **Settings → Runtime configuration**, then test email/password login, Google login, page reload/refresh, logout, individual versus builder access, builder gallery submission, moderation, saved listings, media privacy, AI chat and payment recovery. Verify Brave/Safari/privacy-mode behavior on the hosted domains.
7. Confirm proxy topology and set only the trusted ingress CIDRs. Hosted HTTP/auth/public-write counters are shared in PostgreSQL; without verified proxy configuration, users behind the same proxy can share a quota. Chat-specific process budgets and provider concurrency must be sized across instances before adding replicas.
8. Keep the previous compatible application artifact and backup available. Migrations are additive; do not blindly roll back by dropping tables containing new drafts/audit/security records. Plan rollback/restoration before release.

**Blocks:** production release until these checks are complete. Local implementation/review can continue.

## Business facts and assets only you can supply

- Real operator identity, contact details, jurisdiction, privacy/terms approval and retention/deletion rules. Current legal content remains a draft.
- Licensed listing descriptions/photos/video/3D assets, seller authority and actual property measurements/prices/registrations. No researched source links establish republication rights.
- Market-specific compliance/verification evidence, organization membership/support authority, legal multi-agent publication rules and approved commercial values.
- Availability/latency and recovery targets, hosting capacity, provider quotas, backup retention and restore evidence. Free hosting does not establish enterprise availability.

Optional publication expiry is explicit per listing in UTC; no arbitrary default listing lifetime or automatic destructive retention job was invented. Large-scale geography registries/translations, regulated-document workflows, processed video/image variants, PostGIS adoption and multi-region infrastructure need their source data/workload/policies before activation. No licensed 3D property model is present, so the approved illustrative homepage has not been replaced with fabricated property geometry.

## Local review commands

```bash
pnpm check
pnpm test:db
pnpm verify:enterprise:ui
pnpm build
pnpm --filter @luxora/api db:verify:local
```

The UI verifier creates temporary test accounts in an isolated local schema and removes the schema afterward. Screenshots are written to ignored `.artifacts/enterprise/`. Provider mocks/fixtures do not prove real Google/email/payment/storage integration.
