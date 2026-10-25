# Luxora property research — 20 October 2026

Research dataset for review only. The user selected publicly researched links/facts, no assumed republication permission, and allowed residential developments as well as homes. This first delivery consists of **300 residential developments/communities**, not 300 individually verified units. No production database was read or changed. No accounts, affiliations, photos, customer activity or financial records were invented.

## Files

- `review.html`: self-contained searchable review table with country and developer filters.
- `properties-300.csv` and `properties-300.json`: the complete dataset.
- `india-100.csv`: 100 Indian developments.
- `international-200.csv`: 200 international developments.
- `all-tables-plan.csv` and `.json`: disposition for all 19 application tables.
- `summary.json`: actual counts, source failures and extraction coverage.

## Coverage

| Country              | Records | Official publishers                    |
| -------------------- | ------: | -------------------------------------- |
| India                |     100 | SOBHA Limited 35; Godrej Properties 65 |
| United States        |      96 | Toll Brothers                          |
| United Kingdom       |      29 | Berkeley Group                         |
| United Arab Emirates |      50 | Emaar                                  |
| Spain                |      25 | Taylor Wimpey Spain                    |

The assortment includes apartments/condominiums, villas, townhouses/row houses, plotted developments and communities. Types are extracted only when mentioned in detail-page titles/descriptions. A type absent from metadata stays unspecified; this is not a guarantee that each category is a currently available unit. The dataset is concentrated in six developers and four international countries, not an exhaustive global-market sample.

## Evidence and limitations

406 detail-page requests were checked, 405 returned successfully. Locality-only pages, duplicate canonical URLs, coming-soon placeholders and a 404 were excluded from the 300 selected records. Every selected row retains the exact source URL, canonical URL, page title, check timestamp, publisher and catalog discovery URL. Pages and metadata were retrieved automatically, not manually field-verified with sellers. HTTP success does not guarantee current sale availability.

173 records have an extracted published offer amount or price range; 212 have at least one type mentioned in source metadata. Prices, addresses and source availability are source claims, not independently verified facts. Addresses/coordinates can identify sales offices, and development prices can apply to an aggregate or starting offer. The dataset keeps those qualifications explicitly. Bedrooms are configuration text from page titles, not a unit-level bedroom count. Bathrooms, area, owner IDs and other unsupported facts remain empty. One Emaar page contains JSON-LD for another project: the mismatch is flagged and the page's structured facts were ignored.

This is **not an import-ready SQL seed**. The current schema requires an authenticated builder owner, full location, bedrooms/bathrooms and original approved listing copy. Missing fields must be resolved with the authorized publisher, not filled with invented data. Every row has `approvedForImport=false`. A researched publisher is not a registered Luxora builder or partner. No image files were downloaded or hotlinked into the app. Reuse permission remains unconfirmed.

## All 19 tables

Property research supports review candidates for `properties`. Authorized media would later support `property_media`. Actual owners must register through the app. Subscription plans and system settings need the operator's chosen business values.

Auth sessions, OAuth identities/flows, favorites, moderation requests, enquiries, appointments, newsletter opt-ins, payment evidence, entitlement history, form idempotency and chat state are produced by real app activity. They are not public property research. Their correct production state can be empty. The table plan lists the source and next action for every table; no fake records are supplied. Existing isolated local QA fixtures can be used separately for tests.

## Research sources

- [SOBHA project catalog](https://www.sobha.com/sobha-projects/)
- [Godrej sitemap](https://www.godrejproperties.com/sitemap)
- [Toll Brothers communities](https://www.tollbrothers.com/luxury-homes/i)
- [Berkeley developments](https://www.berkeleygroup.co.uk/developments)
- [Emaar properties](https://www.emaar.com/en/property-for-sale)
- [Taylor Wimpey Spain developments](https://taylorwimpeyspain.com/property/)

Individual source links in each row are the supporting evidence. No availability guarantee, seller mandate or partnership is implied by inclusion.
