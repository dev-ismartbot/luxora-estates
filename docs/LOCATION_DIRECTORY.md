# Canonical location directory

User-authorized location correction, 2026-10-24. This replaces free-text city identity with a shared reference directory; it does not advance the numbered production-release gate.

## Behavior

- `location_cities.id` is Luxora's permanent UUID. `geonames_id` is the unique source mapping, retained on every upsert. City names are display labels, not keys.
- `location_aliases` stores normalized alternate, historic, transliterated and local-language names. An alias may legitimately refer to multiple cities. It is unique only within one city.
- Suggestions show city, state/region and country. Selecting a suggestion passes its UUID; the API verifies the selection and derives the stored labels. Typing Bangalore and selecting the result stores Bengaluru.
- Property submission, edit moderation, direct administrator updates, development/asset/office creation all use the same backend location service. Drafts retain the selected UUID.
- Home and catalog selectors use `GET /locations/cities?q=&country=`. Catalog search also uses `GET /locations/countries?q=` so a country-only query can filter all listings in that country. `GET /properties/search` and the price ceiling accept `cityId`; old `city` links still resolve aliases. Legacy `/properties/cities` output deduplicates unambiguous names.
- Chat loads the same aliases for available inventory, resolves city IDs, and asks for a country or region when multiple available cities match. A city change clears a previous resolved ID.
- Property coordinates remain optional and are preserved on an unchanged existing address. City centroids are never copied onto property records. Listing authoring no longer calls Geoapify or asks the builder to review a map pin. Homepage browser-location discovery remains separate and uses the existing reverse-geocoding setup.
- Directory queries are served by Nest/PostgreSQL. New tables have RLS enabled and browser-role access revoked. Public access is through the bounded suggestions endpoint; no database credentials go to the browser.

## Reference data and coverage

Official source: [GeoNames download documentation](https://download.geonames.org/export/dump/readme.txt), [cities500.zip](https://download.geonames.org/export/dump/cities500.zip), [countryInfo.txt](https://download.geonames.org/export/dump/countryInfo.txt), [admin1CodesASCII.txt](https://download.geonames.org/export/dump/admin1CodesASCII.txt).

The imported 2026-10-24 dataset contains **236,652 populated places** and **1,163,407 normalized names**. `cities500` is a broad global settlement dataset, not an exhaustive directory of every village, neighborhood or building. More detailed GeoNames country files may be imported by supplying their extracted filename. Names and source accuracy are not guaranteed by GeoNames.

The data is CC BY 4.0. Footer attribution links to GeoNames and the license. Source downloads and the local review report are ignored under `.artifacts/geonames/`. No additional runtime API key is needed for city search. `NEXT_PUBLIC_GEOAPIFY_API_KEY` is still used for the separate homepage browser-location flow.

Official Geoapify references: [structured geocoding](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/) and [autocomplete](https://apidocs.geoapify.com/docs/geocoding/address-autocomplete/).

## Controlled import

Apply migrations `0024_canonical_locations` and `0025_inventory_locations` once, then run the importer. It never runs during API startup. Re-imports preserve existing city UUIDs, upsert source metadata and add aliases without deleting referenced places. Display labels on linked records follow that identity; their coordinates are preserved. Identical source rows do not produce unnecessary updates.

From the repository root in Bash:

```bash
mkdir -p .artifacts/geonames
curl -fL https://download.geonames.org/export/dump/cities500.zip -o .artifacts/geonames/cities500.zip
curl -fL https://download.geonames.org/export/dump/countryInfo.txt -o .artifacts/geonames/countryInfo.txt
curl -fL https://download.geonames.org/export/dump/admin1CodesASCII.txt -o .artifacts/geonames/admin1CodesASCII.txt
unzip -o .artifacts/geonames/cities500.zip -d .artifacts/geonames
pnpm --filter @luxora/contracts build
pnpm --filter @luxora/api db:migrate:local
pnpm --filter @luxora/api db:locations:import
pnpm --filter @luxora/api db:verify:local
```

The local runner requires `APP_ENV=local`, `NODE_ENV=development`, a loopback PostgreSQL host and the exact database `luxora_estates_local`. The connection identity is checked before importing. The hosted importer uses the existing project-specific `hostedTarget` validator, verified TLS, `RELEASE_CONFIRM=locations:<project-ref>` and `RELEASE_BACKUP_CONFIRMED=<project-ref>`. These gates are technical safeguards; they do not grant release authorization.

For directory updates that should not reconcile existing properties, offices, developments or assets, supply `--reference-only`. This limits writes to `location_cities` and `location_aliases`, retains existing city UUIDs and skips every business-record reconciliation step. The importer reports final city/alias totals and progress every 10,000 source places. `--env-file=<filename>` explicitly selects an ignored settings file rather than the active local environment. Run this option directly with Node from `apps/api` (pnpm may intercept the Node env-file option): `node scripts/import-locations.mjs --env-file=.env.supabase.local --reference-only`. Set the hosted project, TLS and operation confirmations in the shell only after checking the target and saving a reference-table backup. This does not change the local app's `.env.local`.

Before an authorized hosted rollout: check database capacity, take the required backup, apply migrations, import the directory, then deploy the API and frontend. The local reference tables and indexes used approximately 264 MiB at verification; hosting capacity must include existing data and operational headroom. Do not deploy a new form before its matching API and initialized directory.

## Existing-record reconciliation

The importer links an unassigned property only when its exact normalized name/alias and country identify exactly one candidate within 100 km of the recorded coordinates. This conservative reconciliation distance is an implementation review heuristic, not a verified city boundary. Zero or multiple candidates stay unassigned. Office/development/asset records have no coordinates and are linked only for an exact name/country match with exactly one candidate.

The initial local run linked **6 of 320 listings**. **314** retained their original text and coordinates: 312 had no coordinates and two had ambiguous matches. The report `.artifacts/geonames/location-review.json` lists their IDs and reasons (`unknown_name`, `coordinates_missing`, `coordinates_disagree`, `ambiguous`, or a record changed during import). Concurrently edited records are not overwritten. Review the source property address and map before correcting these records through the normal edit flow; do not guess coordinates or choose the nearest city automatically.

Search compatibility includes an unassigned listing under a selected city only when its recorded alias identifies that one city within its recorded country. It does not persist an inferred city ID or certify coordinates. Ambiguous legacy labels are not attached to a selected city. Unknown labels retain exact-text discovery. This prevents loss of existing inventory during staged correction.

## Verification and release boundary

Local migration and reference import completed. The repeated import retained the city mappings and made no further listing assignments. The read-only verifier checks five foreign keys to the city directory, both tables' RLS settings, reference counts and unresolved listing counts.

Integration coverage includes alias autocomplete, country isolation, server-derived labels, same-country ambiguity, mismatched ID/address rejection, two builders using different spellings, city-ID discovery, legacy coordinate preservation and shared chat matching. The full database regression suite and final static/unit checks are recorded in PROJECT_STATE.md. Browser review covered keyboard city selection, country autofill, city-ID URL navigation and 390px autocomplete bounds. No live Geoapify geocoding call, production data mutation or deployment was performed.

## Deployed directory import — 2026-10-25

The owner authorized the full prepared cities500 directory in Supabase project vpjiktgfdagymwidarsq. The reference-only run completed with 236,652 places and 1,163,407 aliases. A verified local snapshot preserves the previous 45 cities and 2,322 aliases under ignored .artifacts/hosted-location-backups. Final checks confirmed all 45 earlier city UUIDs survived, zero orphan aliases, and all 300 client-demo property city links remained present. Deployed API suggestions returned matches for Bhimavaram, Tokyo and Paris. This run deliberately skipped business-record reconciliation and did not change active local environment settings. No new city-search provider key is required.
