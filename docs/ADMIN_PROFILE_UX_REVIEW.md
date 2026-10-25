# Admin profile and dashboard UI review

23 October 2026. Read-only inspection of the user's existing signed-in Brave window using Windows Computer Use. Observed local `/admin/settings`, loaded `/admin`, `/profile`, and the profile edit state. Opened editing without changing fields, then cancelled; no settings, account data or business values were saved. Desktop viewport inspection only; mobile and keyboard audit were not performed in this review.

## Confirmed issues

1. **Admin identity and content:** profile labels the administrator “Private account” and shows “Curated for you / Find somewhere extraordinary” buyer suggestions. Administrator-specific context and links are missing.
2. **Navigation continuity:** dashboard has an administration sidebar; profile switches to a separate page layout with different content width and no direct administration navigation. Security precedes Overview, and the selected item relies on a subtle text-color difference.
3. **Typography hierarchy:** large editorial page titles contrast with very small profile labels, details and actions. Dashboard metrics use another numeric font. The result feels like multiple visual systems.
4. **Space and information density:** dashboard title/intro consume substantial vertical space. Large two-column metric cards push recent registrations below the initial viewport.
5. **Portfolio readability:** the full INR total dominates its metric card; its decimal formatting and long grouping make scanning difficult. Preserve the exact amount while providing a compact overview and accessible full value if redesigned. Do not imply this is realized revenue.
6. **Profile editing layout:** edit fields expand the identity panel vertically while the adjoining buyer suggestion panel stretches to the same height, producing an almost empty tall column. Save/Cancel require considerable scrolling.
7. **Action interference:** the fixed advisor launcher overlaps the lower-right dashboard content near the recent-registration header/action area.
8. **Workspace distractions:** the consumer newsletter/footer appears on administration screens and adds unnecessary page length.
9. **Settings presentation:** headings, forms, plan rows and runtime diagnostic labels are weakly separated. A demo plan's name says “inactive” while its current status is Active: the name and actual state disagree; do not infer which business state should change.

## Recommended correction

Use a shared administration shell for overview, account profile and management screens: predictable sidebar order and clear selected state, compact consistent page headings, readable 14–16px interface text, uniform card edges/spacing, aligned forms and actions, and role-correct copy. Keep the luxury editorial styling for public discovery. Give profile viewing/editing a deliberate layout rather than stretching unrelated cards. Preserve authorization, existing records, plans and pricing semantics. Remove consumer newsletter/chat distractions from administration surfaces or place assistance where it cannot cover controls.

Review complete. This document is a recommendation, not a claim that the redesign has been implemented or approved as a separate product expansion. Manual work: none.
# Implementation follow-up — 2026-10-24

Requested redesign implemented locally: shared administration shell, compact dashboard metrics and portfolio summary, consistent sans-serif type and spacing, Administrator identity and management shortcuts, non-stretching edit-side card, and omission of consumer footer/advisor on admin surfaces. Typecheck and targeted lint passed. Actual signed-in Brave dashboard, profile, edit and cancel were verified without saving account changes; narrow settings layout inspected. Full phone/keyboard/assistive-technology checks and hosted deployment remain unperformed. Manual work: none for local review.

