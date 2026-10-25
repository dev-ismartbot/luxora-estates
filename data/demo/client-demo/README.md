# Luxora client-presentation demo inventory

This presentation dataset contains **300 fictional property listings**: 100 in India and 200 across seven international markets. It includes 23 fictional builder profiles, canonical GeoNames city IDs, varied property types, invented asking prices/specifications, 300 distinct illustrative Pexels photos and three illustrative Pexels videos.

Listing titles are presentation-ready and omit a `[DEMO]` prefix. Descriptions and media captions still identify the content as fictional or illustrative. The photos/videos are stock media and are not photos or tours of the listed homes. These records must not be represented as available real properties, verified builders or genuine offers.

| Market               | Listings |
| -------------------- | -------: |
| India                |      100 |
| United States        |       40 |
| United Kingdom       |       35 |
| United Arab Emirates |       35 |
| Australia            |       25 |
| Canada               |       25 |
| Spain                |       20 |
| Portugal             |       20 |
| **Total**            |  **300** |

## Prepare the local demo

This command refreshes an existing local fixture; it does not initialize an empty database. Prerequisites are the application migrations, the canonical GeoNames directory, all 300 reserved `d1000000-0000-4000-8000-*` properties, and the two original fictional builder profiles. The basic `db:seed:demo:local` command creates only six properties and is insufficient by itself. The existing workstation already has the full fixture. A fresh checkout must first restore that local fixture and download the GeoNames source files documented in `docs/LOCATION_DIRECTORY.md`.

After those prerequisites, from Git Bash run:

```bash
cd ~/OneDrive/Desktop/luxora-estates
pnpm db:seed:client-demo:local
```

The importer requires `APP_ENV=local`, `NODE_ENV=development`, and a PostgreSQL URL pointing exactly to `localhost/luxora_estates_local`. It downloads the selected stock files into the ignored `apps/api/.local-media/` directory and inserts/upserts only the 300 reserved client-demo listing IDs and demo builder/media IDs. It refuses hosted database URLs. The six existing local workflow fixtures keep their IDs, owners and statuses; their `[DEMO]` title prefix is removed, non-verified street/postal details are replaced with an explicit demo placeholder, and city-centre coordinates are cleared. Separate `[DEMO CHAT]` chatbot fixtures are not targeted.

To see the photos on the site, start the local API with `MEDIA_STORAGE_DRIVER=local` (the default) and open the web app. The file `listings.json` is a non-secret review manifest; `media-manifest.json` includes each asset's Pexels source page, credit metadata, license URL, checksum and local media key. Binary images and videos are gitignored and do not get pushed to Render/Supabase with the code.

## Media license and use

The sources are Pexels stock assets. Review the [Pexels License](https://www.pexels.com/license/) and each source page before any broader/public use. Pexels says attribution is not required, but these demo captions retain a clear source notice. The source photos and videos remain illustrative and must never imply that a real property was photographed or filmed.

The generated inventory and builder identities are invented demo records, not researched listings or real companies. No authentication identities, payments, enquiries, subscriber consent, viewing requests or other customer activity is added by this importer.

## Import into the Supabase project currently used by the deployed app

The owner authorized the completed import to Supabase project `vpjiktgfdagymwidarsq` for the deployed client presentation. **The active `apps/api/.env.local` now points to local PostgreSQL again.** Its hosted settings were preserved separately in ignored `apps/api/.env.supabase.local`. Use that file explicitly; do not replace the working local runtime settings. No hosted import runs during application startup or deployment.

Both hosted modes require a verified backup/recovery point and an exact operation confirmation before any writes, including city preparation. The explicit existing-project mode below checks that the Supabase URL, database connection and confirmed project reference all identify the same target. Descriptions and captions retain the fictional/illustrative disclosures. Existing business records are not reconciled by the targeted city-preparation operation.

Hosted validation requires the 303 binary media files under ignored `apps/api/.local-media/`; they are not in Git. On another workstation, restore those files from the prepared demo assets or complete the local preparation workflow above before using `validate-package`. No command below is necessary just to view the already imported deployed dataset.

From Git Bash, at the repository root:

```bash
export CLIENT_DEMO_CURRENT_PROJECT_REF=vpjiktgfdagymwidarsq
export DB_TLS_CA_FILE="$(cygpath -w "$HOME/Downloads/prod-ca-2021.crt")"

# Check the prepared listing and media files offline
pnpm --filter @luxora/api db:seed:client-demo:hosted validate-package

# Read-only check using the separate hosted settings file
pnpm --filter @luxora/api db:seed:client-demo:hosted preflight --current-env --settings-file=.env.supabase.local

# Only after verifying the intended project's backup/recovery point
export RELEASE_BACKUP_CONFIRMED="$CLIENT_DEMO_CURRENT_PROJECT_REF"

# Only if the target is missing canonical demo cities
export RELEASE_CONFIRM="client-demo-locations:$CLIENT_DEMO_CURRENT_PROJECT_REF"
pnpm --filter @luxora/api db:seed:client-demo:hosted prepare-locations --current-env --settings-file=.env.supabase.local

# Read-only database/bucket check before the main listing/media import
unset RELEASE_CONFIRM
pnpm --filter @luxora/api db:seed:client-demo:hosted preflight --current-env --settings-file=.env.supabase.local
export RELEASE_CONFIRM="client-demo-current:$CLIENT_DEMO_CURRENT_PROJECT_REF"
pnpm --filter @luxora/api db:seed:client-demo:hosted import --current-env --settings-file=.env.supabase.local

unset CLIENT_DEMO_CURRENT_PROJECT_REF DB_TLS_CA_FILE RELEASE_CONFIRM RELEASE_BACKUP_CONFIRMED
```

The completed import for project `vpjiktgfdagymwidarsq` is recorded in `docs/PROJECT_STATE.md`. Do not rerun unless you need verification; the import is idempotent and refuses reserved IDs whose contents differ.

## Import to a separate Supabase demo project

The default hosted mode requires a dedicated demo Supabase project, the hosted schema migrations and canonical city directory, a private Storage bucket, and project-specific backup/confirmation. It refuses a target matching the configured production reference. It imports 23 non-loginable fictional builder profiles, organizations/memberships, 300 available listings and 303 media records/files. It does not copy chat fixtures, authentication sessions, payments, customers, consent or workflow requests.

1. Copy `apps/api/.env.demo.example` to `apps/api/.env.demo.local` and fill it with the **new demo project's** values. Never reuse the production `.env.local` for this operation. Confirm the project reference differs from production and the media bucket is private.
2. In Git Bash, from the repository root, load the isolated demo settings for this shell:

   ```bash
   set -a
   source apps/api/.env.demo.local
   set +a
   ```

3. Check the local files and media without credentials or network access:

   ```bash
   pnpm db:seed:client-demo:hosted validate-package
   ```

4. Verify the new database, then migrate it. The setup command uses the configured TLS CA and the project-specific backup acknowledgement:

   ```bash
   pnpm --filter @luxora/api db:setup:hosted verify
   export RELEASE_CONFIRM="migrate:$RELEASE_SUPABASE_PROJECT_REF"
   pnpm --filter @luxora/api db:setup:hosted migrate
   unset RELEASE_CONFIRM
   ```

5. Import the canonical location directory to the demo project. The repository's `.artifacts/geonames/` files must be present. This adds the app's global city directory; the importer has its own project and backup confirmation guard:

   ```bash
   export RELEASE_CONFIRM="locations:$RELEASE_SUPABASE_PROJECT_REF"
   pnpm --filter @luxora/api db:locations:import
   unset RELEASE_CONFIRM
   ```

6. Run the read-only Supabase/Storage preflight:

   ```bash
   unset RELEASE_CONFIRM
   pnpm db:seed:client-demo:hosted preflight
   ```

7. Review the output. Only if it names your dedicated demo project, shows a private bucket and resolves all locations/media, run:

   ```bash
   export RELEASE_CONFIRM="client-demo:$RELEASE_SUPABASE_PROJECT_REF"
   pnpm db:seed:client-demo:hosted import
   unset RELEASE_CONFIRM
   ```

8. Confirm the command reports 300 available demo-project listings, 23 builders, 300 distinct images and three videos. This does not connect the live Vercel/Render deployment to the new demo database; that requires a separate demo app/API deployment configuration.

Never put the demo service-role key in Vercel or a `NEXT_PUBLIC_` variable. Existing deployed-project imports require explicit owner authorization, the matching backup acknowledgement, the existing-project flags and the exact operation confirmation. Do not present fictional inventory as genuine listings.
