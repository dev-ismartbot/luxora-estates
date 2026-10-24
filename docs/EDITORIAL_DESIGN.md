# Luxora Estates — warm architectural editorial design

Approved direction: the user rejected the former dark procedural-pavilion presentation, approved the generated warm editorial concept, and asked to apply its look across the application on 2026-10-20 (D55). This document replaces the visual language of `UI_UX_SPEC.md` while preserving its functional states, accessibility requirements, and product boundaries.

## Art direction

- Visual references: architectural editorial photography, quiet premium hospitality, warm natural materials, precise information hierarchy. The atmosphere should feel credible and globally relevant rather than a tech demo.
- Palette: warm limestone `#f5f2ec`, off-white panels `#fffdfa`, ink `#181a18`, secondary text `#5e625e`, restrained bronze `#8b684b`, subtle dividers `#d9d4cb`. The token names in CSS are retained temporarily for compatibility with existing components; their new values define the current look.
- Typography: Georgia editorial headings and wordmark, Geist for controls and body text. Headings use generous scale and spacing; tables, prices, forms and status text stay crisp and flat.
- Components: squared or lightly softened surfaces, fine rules, quiet shadows, clear focus outlines, real property media in cards and galleries. Avoid toy geometry, glassmorphism, heavy dark panels, decorative icons and motion that competes with listing content.

## Current screen treatment

### Cross-application consistency refinement — 2026-10-24

The current interface uses Geist for account/authentication, administrative and builder workspace headings, dialog titles, tables, controls and chat result headings. Georgia remains the editorial face for public discovery titles and the wordmark. `ui-consistency.css` centralizes these functional typography rules, loading/empty/error surfaces, destructive actions, responsive table labels and touch targets. The current catalog uses a compact top search/filter/sort toolbar and three listing cards per desktop row; the historical filter-rail description below is superseded. Shared listing cards and the detail gallery have dedicated stylesheets. See `UI_UX_CONSISTENCY_AUDIT_2026-10-24.md` for coverage and remaining verification gaps.

| Area | Visual treatment |
|---|---|
| Home | Full-bleed illustrative residence image with live accessible headline and search; clearly labeled as illustrative. Featured cards continue to use actual inventory media and facts. |
| Catalog | Light editorial heading, precise filter rail, comparable border-light property cards and persistent loading/error/empty states. The underlying maximum-budget contract remains INR until a separate product change. |
| Property detail | Actual listing gallery and facts lead. The primary viewing action stays distinct from Share, Print and WhatsApp. No illustrative home art appears as property media. |
| Agencies, account, auth, chat, admin | Shared light surfaces, ink type, bronze actions, serif page headings, clear form/table/status hierarchy. Functional and authorization states remain as previously specified. |
| Mobile | Readable hero copy and stacked search on the approved artwork; decorative floating advisor launcher is hidden on the narrow home page because it obscured search at 320px. Advisor remains available from mobile navigation and its route. |

## Image and 3D boundary

`apps/web/public/luxora-editorial-hero.webp` is an AI-generated, user-approved illustrative architectural scene derived from the approved concept. It is **not** an available property, a commissioned photograph, or a 3D model. The home labels it accordingly. It must never populate property inventory or be described as verified architecture. The previous procedural R3F pavilion remains in source as an unused Step 18 study, but is no longer rendered on the home page. A realistic interactive 3D implementation would need an approved model, posters, provenance, and performance and accessibility verification; no such asset was supplied in this redesign.

## Verification and release checks

Chunk 1 now uses shadcn/ui Sheet, Button, Input, Label, Native Select, Skeleton and Alert, with shadcn color tokens matched to this editorial palette. The shadcn migration is limited to the home, public navigation and newsletter/footer controls. Later chunks retain their current components until separately reviewed (D56). The mobile Sheet leaves a visible backdrop tap target and restores focus to its trigger when dismissed. See `CHUNK_1_VERIFICATION.md`.

`DESIGN_REFRESH_VERIFICATION.md` records the local build and screenshots. Browser review covered the home at 1440, 390 and 320 pixels, and the catalog, auth and chat surfaces at desktop size. The API was not running for these screenshots, so inventory and provider flows were not visually verified here. Human review of real listing photography, native keyboard/screen-reader behavior, 200% zoom, representative-device performance, and final 3D art direction remains a release check. No deployment or numbered-step completion is implied.
