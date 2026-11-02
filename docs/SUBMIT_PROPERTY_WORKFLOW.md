# Submit a property — rebuilt workflow

Status: user-directed replacement, 2026-11-02. This replaces the previous `/sell` form workflow and its 2026-11-02 presentation-only redesign. The legacy audit remains evidence for required business behavior; the new interaction below is the current requirement for authoring. It also applies to `/edit-property/[id]`, which sends a proposal rather than changing a live listing immediately.

## User journey

1. A signed-in builder opens Submit a property. The server reports the builder's current listing allowance. A new listing cannot submit with no remaining slot.
2. **Property:** enter title, property type, bedroom/bathroom counts, accurate description, and optional line-separated features.
3. **Location:** enter street address, select a canonical city from the directory, confirm its country, enter a postal code when applicable, and choose exact or approximate public address display. Changing the city or country invalidates the previous city selection. No coordinate lookup or map step is required. A new listing stores no fabricated coordinates.
4. **Price:** choose fixed, starting, range or contact price; choose INR, USD, EUR, GBP or AED. INR can be entered in full amount, lakhs or crores. Validation uses the shared price contract before upload.
5. **Gallery:** add one or more photographs and optionally video, up to 15 files total. Accepted types and 30 MiB limit follow the owned-media service. Arrange display order, add descriptions/captions/categories, and confirm publishing rights for new files.
6. **Review:** show a readable summary of the property, location, price and gallery, with direct edit actions and a full preview. Explain that approval is required before publication. Recheck allowance, all authored fields, media count and presence of an image.
7. Upload pending files with progress and cancellation, save their metadata, then submit the parsed listing to the NestJS endpoint. A successful create is pending and returns the builder to the profile. An edit submits a proposed revision for review. A failed operation leaves entered values and successfully uploaded media available for retry.

## UI and accessibility

Use the warm architectural editorial palette from `EDITORIAL_DESIGN.md`: limestone background, off-white form surface, ink copy, restrained bronze progress accent, fine dividers and editorial headings. The five stages have native buttons with current-step semantics. Desktop shows the active stage and a compact submission summary; narrow screens use one column and horizontally scrollable stage navigation. Every field keeps a visible label. Errors persist in an alert and receive focus. Loading and progress have live status text. Buttons remain keyboard operable, and the stage flow must reflow at 320px and 200% zoom.

## Removed from this flow

Draft controls remain available. Builders can save, resume, and delete their own drafts; files must be selected again after resuming. Organization and inventory selectors were removed from this form at the user's request; existing links on listings and drafts are retained. The expanded structural-specification editor remains absent from the submit screen. No admin direct-edit UI is added.

## Acceptance and release checks

- Builder-only route and API; no public or individual-account authoring.
- Create and edit request ownership, quota, moderation state, media attachability and transaction tests continue to pass.
- A listing without coordinates passes schema and persistence checks; a half-coordinate pair is rejected.
- Price and postal-code errors occur before file uploads; API errors keep user input.
- Authenticated desktop/mobile, keyboard, reduced-motion, upload retry and actual provider transport are visually and end-to-end verified before release.

No production deployment or data mutation is authorized by this document.
