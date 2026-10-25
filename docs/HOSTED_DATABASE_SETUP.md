# Hosted database setup

Status: tooling prepared locally; no hosted migration or admin promotion has run.

Run from the reviewed release checkout on a trusted computer with Node and pnpm installed. The API package dependencies must be installed. The scripts do not read local `.env` files. Use the same Supabase project as Render. Do not copy local demo records into it. Keep application traffic disabled until migration and configuration finish.

1. In Supabase, confirm the intended project reference and database backup/recovery readiness. For a new empty database, verify that it contains no application records. Existing databases require a recoverable backup before applying migrations. Review the migration files in `apps/api/drizzle` against the release commit.
2. In Supabase Connect, copy the direct connection or Session pooler connection on port 5432. Replace the password placeholder; percent-encode special characters in the password. Use the project database URL, not the HTTPS API URL. This command requires certificate-verified TLS. Resolve certificate issues with the provider CA; do not disable verification.
3. Open PowerShell in the repository root. Enter the following commands. The connection string prompt hides input; do not paste credentials into chat or commit them.

```powershell
$env:APP_ENV = 'prod'
$env:RELEASE_SUPABASE_PROJECT_REF = Read-Host 'Intended Supabase project reference'
$setupSecret = Read-Host 'Database connection string' -AsSecureString
$env:DATABASE_URL = [System.Net.NetworkCredential]::new('', $setupSecret).Password
pnpm --filter @luxora/api db:setup:hosted verify
```

4. Check the printed project reference against the Supabase dashboard. If incorrect, stop and replace the connection information. The verification command reports connectivity, public table count and whether migration history exists. It does not claim full schema parity.
5. After backup/recovery and target verification, run the following once. It uses Drizzle's migration journal to apply pending migrations, with a database advisory lock. If interrupted or failed, inspect the migration state before rerunning; never delete the journal or manually mark failed migrations applied.

```powershell
$env:RELEASE_BACKUP_CONFIRMED = $env:RELEASE_SUPABASE_PROJECT_REF
$env:RELEASE_CONFIRM = 'migrate:' + $env:RELEASE_SUPABASE_PROJECT_REF
pnpm --filter @luxora/api db:setup:hosted migrate
```

6. Verify that Supabase Table Editor contains the application tables and refresh the API readiness URL. Readiness only tests a database query, not schema completeness. Enable auth in Render with `AUTH_ENABLED=true`, a server-only JWT secret, and an explicitly verified hosted cookie policy. Google login also requires hosted OAuth credentials/callbacks. For the current cross-site Vercel/Render origins, test secure cross-site cookies and browser restrictions before relying on persistent login. These are separate from database migration.
7. Register an individual account through the live app using an email controlled by the intended administrator. Do not use Supabase Auth to create it: Nest owns application accounts. Run this setup only for the intended registered account:

```powershell
$env:RELEASE_ADMIN_EMAIL = Read-Host 'Registered individual email for the first administrator'
$env:RELEASE_CONFIRM = 'first-admin:' + $env:RELEASE_SUPABASE_PROJECT_REF
pnpm --filter @luxora/api db:setup:hosted first-admin
```

The command refuses a second active administrator and refuses builder or deleted accounts. It revokes existing refresh sessions for the promoted account. Sign out and sign in again to obtain the admin role. Existing short-lived access tokens expire normally.

8. Open `/admin/settings` and set the free property limit to the chosen business value. No allowance, paid plan or demo property is seeded by this tool. Register a separate builder account, submit a real listing, and review it through admin moderation.
9. Remove setup credentials from this terminal when finished:

```powershell
Remove-Item Env:DATABASE_URL, Env:RELEASE_ADMIN_EMAIL, Env:RELEASE_CONFIRM, Env:RELEASE_BACKUP_CONFIRMED, Env:RELEASE_SUPABASE_PROJECT_REF -ErrorAction SilentlyContinue
Remove-Variable setupSecret -ErrorAction SilentlyContinue
```

Never add this migration command to the app start command or each replica startup. Migration, first-admin promotion, publishing/pushing setup code, and hosted provider verification are distinct release actions. No real-money tests are implied.
