# Local chatbot scenario data

Created 2026-10-22 with explicit user authorization. Eighteen fictional listings are titled `[DEMO CHAT]`; they are not real inventory. The local-only seeder requires APP_ENV=local, NODE_ENV=development and a loopback DATABASE_URL and reuses an existing demo builder. It inserts deterministic IDs with ON CONFLICT DO NOTHING inside one transaction. No credentials, media, production data or schema changes are involved.

From `apps/api`, run `node scripts/seed-chatbot-cases-local.mjs` if the fixtures need restoring after a local reset. Repeated execution does not create duplicates or overwrite edits.

| Search | Actual local API result |
|---|---|
| Find apartments in Dubai under AED 2 million | 2; above-budget control excluded |
| Find houses in London below GBP 1 million | 2; above-budget control excluded |
| Find properties with carpet area between 1000 and 2000 square feet | 8 in first result window |
| Show cheapest villas in Hyderabad | 8 |
| Show more | 4 additional results |
| Compare the first and second properties | 2 verified property records |
| Show details for the first property | 1 verified property record |
| Find properties similar to the first | 8 |

API lint passed. These are actual local database/API checks, not real-provider language-quality benchmarks. Existing successful bathroom/amenity/company and safety behavior did not need extra data. Missing measurement basis continues to ask for clarification.

Manual work: none. Do not import or present these fixtures as genuine production property offers.
