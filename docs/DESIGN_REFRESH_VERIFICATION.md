# Editorial design refresh — 2026-10-20

## Scope and status

The user rejected the former dark procedural-pavilion appearance, approved the warm editorial concept image, and requested that look across the application. The visual refresh is complete locally. The numbered implementation sequence is unchanged; Step 19 remains next. A finished interactive 3D asset is not included or claimed.

## Changed presentation

- `apps/web/src/app/globals.css`: warm limestone/ink/bronze shared palette, editorial headings and wordmark, lighter forms/cards/catalog/chat/account surfaces, and responsive full-bleed home composition.
- `apps/web/src/components/home-discovery.tsx`: live home headline and search over a clearly labeled illustrative architectural hero; existing discovery sections and API behavior remain.
- `apps/web/public/luxora-editorial-hero.webp`: 178,452-byte WebP made from an AI-generated architectural image in the user-approved direction. It contains no UI text and is used only as illustrative home artwork. The previous R3F pavilion files remain in source but are no longer imported into the home route.
- On the mobile home page, the floating advisor launcher is hidden because it covered a search field at 320px; the Advisor route remains available from the mobile menu.
- `docs/EDITORIAL_DESIGN.md`, `UI_UX_SPEC.md`, `DECISIONS.md`, `OPEN_QUESTIONS.md`, `PROJECT_STATE.md`, and `PARITY_MATRIX.md` record the approved change and retain earlier functional parity statuses.

## Actual checks

- `pnpm check`: lint, typecheck, formatting, 18 API tests and 24 workspace/client tests passed on the approved outside-sandbox rerun. The initial sandbox run had seven local HTTP test failures from `connect EACCES 127.0.0.1`; they did not recur outside the sandbox.
- `pnpm --filter @luxora/web exec next build --webpack`: passed after the final CSS change, including compilation, TypeScript and generation of all 20 static routes. An earlier sandbox build hit a Windows `EPERM` while writing generated `.next` files; the approved outside-sandbox build passed.
- Local production preview screenshots were inspected at 1440px home/catalog/login/chat, 390px home, and 320px home. The 320px follow-up confirmed the advisor launcher no longer overlays the search. Evidence is in `docs/verification/editorial-*.png`.
- `git diff --check`: passed; line-ending notices only.

## Limits and manual work

The local API was not running during screenshots, so property sections showed truthful fetch errors. Real listing photography, authenticated admin/account screens, provider integrations, 200% zoom, human screen-reader review and representative-device Web Vitals were not checked in this visual pass. No hosted resource, migration, production data, deployment or payment was touched.

Manual work now: none. Before visual release, approve actual property/agency media and decide whether to commission a realistic 3D model/source/poster package with provenance. These are release gates, not blockers for Step 19 local work.
