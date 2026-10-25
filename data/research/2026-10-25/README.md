# Luxora research catalogue and media — 25 October 2026

This package contains 300 researched residential **development candidates**, with source links, unknown fields retained as null, media references and a private SQL import. It is a review dataset. It is not 300 complete, individually available properties ready for your public website.

The target split is India 100, United States 40, United Kingdom 35, United Arab Emirates 35, Australia 25, Canada 25, Spain 20 and Portugal 20. Refer to `data-quality.json` for actual counts and independent source-check coverage. Names found in a captured page are marked separately from candidates needing a source check. A name match does not validate every other field. A page fetch date does not establish that its underlying information is current.

## Files

- `review.html`: offline searchable catalogue with country filter, source links, source-check flags and links to media references. It loads no external property images automatically.
- `catalogue.csv`: reviewable development records, builders, reported locations, original price claims where provided, unknown details and source links. Open in Excel or another CSV viewer. Values that could be interpreted as spreadsheet formulas are escaped; JSON preserves original strings.
- `catalogue.json`: complete structured review dataset, including research developer groups, reported geographic labels, candidates, media references, source-check flags and import blockers.
- `media.csv`: property/development image references and official external video references with source/permission status. These are references, not downloaded or licensed property files.
- `illustrative-media.json`: four Pexels photos and three Pexels videos whose source pages and license were inspected. These are illustrative stock assets, unrelated to the researched developments.
- `import-research.sql`: creates five private tables under `luxora_research_20261025`, enables RLS and revokes public/browser-role access. It does not write to the 35 application tables, authentication tables or Storage.
- `source-checks.csv`: independent source-page name checks and retrieval gaps. `details_verified` remains false because complete unit facts/ownership/availability were not verified.
- `application-table-policy.csv`: covers every one of the 35 app tables and specifies its legitimate population workflow. Customer, consent, authentication, moderation and payment records must arise from actual application actions.
- `data-quality.json`: exact counts, gaps and limitations. `complete_app_publishable_listings` is zero.
- `build-package.mjs`: regenerates artifacts from the retained local research evidence. It never connects to a database.
- `download-illustrations.mjs`: downloads only the seven licensed illustrative assets into ignored local artifacts. No researched property images are downloaded by this script.

## Insert the research dataset into Supabase

These steps make the research records available in Supabase SQL Editor. **They do not make properties appear on the website.** The application requires a genuine listing owner, specific unit/asset facts, a complete address, correct currency, authorized media and moderation before public listing creation.

1. Open the Supabase dashboard and select the intended Luxora project. Your previously reported project reference is `vpjiktgfdagymwidarsq`.
2. Open **SQL Editor** and create a **New query**.
3. From Git Bash in the project folder, run:

   ```bash
   cd ~/OneDrive/Desktop/luxora-estates
   clip.exe < data/research/2026-10-25/import-research.sql
   ```

4. Click inside the SQL Editor and press **Ctrl+V**. Confirm the first comments say **REVIEW DATA ONLY** and the script uses `luxora_research_20261025`.
5. Read the script, then click **Run**. It runs in a transaction and upserts stable research keys. Re-running this same file does not create duplicate candidates. No existing app data is deleted.
6. Check the results by running:

   ```sql
   select payload->>'country' as country, count(*) as candidates
   from luxora_research_20261025.catalogue
   group by 1 order by 1;

   select count(*) as total_candidates
   from luxora_research_20261025.catalogue;

   select payload->>'kind' as kind, count(*) as references
   from luxora_research_20261025.media
   group by 1;
   ```

The candidate count should be **300**. Use `data-quality.json` for media and other exact counts. These tables are private; do not expose this schema in the browser API or add broad public access policies.

For local PostgreSQL, use SQL Editor in your database client with the same file, or, if `psql` is installed and `DATABASE_URL` points to your intended local database:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f data/research/2026-10-25/import-research.sql
```

## Photos and videos

Actual downloaded illustrative files are under `.artifacts/research-2026-10-25/illustrations/`, with a manifest containing file sizes and SHA-256 hashes. Download them again with:

```bash
node data/research/2026-10-25/download-illustrations.mjs
```

The source pages identify photos by Max Vakhtbovych and videos by Kindel Media. The [Pexels License](https://www.pexels.com/license/) permits website/app use subject to its terms. Preserve the provided captions when using them in a demo: they are **illustrative stock, not photographs or tours of a researched listing**. Do not imply endorsement by a depicted person or brand. Do not use this package to operate a stock redistribution service. The full-size videos are review/source files; optimize delivery before adding them to a live page.

Development-specific images in `media.csv` have `permission_required`. Official video references are external source pages, not owned playable MP4 uploads. Do not paste a YouTube/Vimeo page URL into an app field that expects an uploaded MP4. Obtain the actual permitted file from the owner and use the normal uploader. Research media can include architectural renders; no claim is made that they are photographs of a completed property.

## Put approved inventory on the website

1. Review each selected record against its linked original source. Correct its city, developer identity, unit details, price and availability. Do not convert project land area into a home's floor area or a development price range into a specific unit price.
2. Use an actual builder/agency account authorized to represent the inventory. A researched company name is not a claimed account or verified agency.
3. Obtain authorized project/property photos and videos. Use illustrative assets only in editorial sections or clearly fictional demos.
4. Create the actual organization/development/asset where applicable using the builder workspace, and select the canonical city from the app's suggestions.
5. Submit the specific listing through the app and let the admin review it. Fill missing address/room/price details from the owner; never use invented numbers to satisfy required fields.

Current app/database price constraints support INR, USD, EUR, GBP and AED. Original AUD/CAD amounts must remain in research until those currencies are supported correctly; do not relabel or silently convert them. No paid plans, free allowance, legal operator details, customer activity or testimonials are invented here.

The source research and media preparation are partially complete for production use: the 300 review candidates are present, but complete source fact checks, content rights, actual owners and publication readiness remain open. No production import, Storage upload, listing publication or deployment was executed while preparing this package.
