# Luxora Estates — new UI/UX baseline

**Current visual baseline (D55, 2026-10-20):** `EDITORIAL_DESIGN.md` supersedes the graphite/amber colors, typography, home pavilion composition, and decorative motion instructions below. The sections below remain historical Step 7/18 implementation evidence and functional/state requirements where they do not conflict with D55. The user rejected the procedural pavilion's appearance and approved a warm architectural editorial concept. Existing product behavior and the numbered implementation plan are unchanged.

Source: the user's explicit new visual direction and subsequent concept design. Entirely new branding/presentation; functionality follows PRODUCT_SPECIFICATION.md plus accepted corrections. No pixel-matching to old screens. This file governs domain-neutral visual treatment; API_CONTRACTS.md and DECISIONS.md govern behavior.

## Design language
Architectural studio / dark luxury tech: realistic charcoal ceramic, brushed metal, smoked/frosted glass and satin. Graphite base, neutral off-white text, one warm amber accent occupying under 5% of interface area. Genuine lighting/material detail and generous whitespace. Flat readable forms/tables/prices/chat sit above decorative depth.

No neon/rainbow gradients, plastic blobs, clay icons, cartoon figures, Memphis/isometric clip-art, bouncing, spinning logos, 3D on every section or unnecessary product controls. Semantic statuses use text/icon as well as any treatment. Existing recognizable third-party marks do not justify a second brand accent.

## Tokens
| Token | Value |
|---|---|
| background / secondary / panel / raised | #0A0B0D / #101216 / #14161A / #1C1F25 |
| primary / secondary text | #F3F1EC / #ADB0B7 |
| accent / on-accent | #C9A66B / #0A0B0D |
| decorative divider / essential control outline | #2B3038 / #656B75 |
| display / interface | Space Grotesk 500–600 / Geist 400–600 |
| spacing | 8,16,24,32,48,64,96,128px; 4px optical exception |
| controls / cards / dialogs radius | 8 / 12 / 16px |
| panel shadow | 0 16px 48px rgb(0 0 0 / 24%) |
| dialog shadow | 0 32px 96px rgb(0 0 0 / 48%) |
| focus | 2px #C9A66B ring, 3px offset |
| easing | cubic-bezier(0.22,1,0.36,1) |
| hover / panel / hero | 400 / 500 / 800ms; immediate focus and action feedback |

Desktop/mobile type sizes: hero 72–88/40–48px; page 40–48/30–36; section 28–32/24–28; body 16–18/16; labels 14/14. Headline line-height about 1.05, body 1.5–1.65, restrained negative heading tracking, tabular price numerals.

Calculated flat-color contrast on #14161A: primary 16.05:1, secondary 8.34:1, amber 7.89:1; dark on amber 8.58:1; control outline 3.38:1. These are token calculations, not a certification of rendered screens. Test overlays/image states independently.

## Layout and screens
Desktop reference 1440px with max 1280 content and 80px sides; 12-column grid. Do not force fixed width on smaller viewports.

| Route | Layout / critical states |
|---|---|
| / | five-column editorial copy and seven-column pavilion; dark near-opaque search panel; featured cards, stats, agencies, existing testimonials, newsletter and CTAs; sections load/fail independently |
| /just-for-you | 256px filter rail on desktop, clear country/city/type/maximum/bedrooms, sort/currency; regular comparable result grid; skeleton/error/no-match; restore URL filters |
| /property/[id] | gallery about two-thirds plus price/actions; thumbnails, description/facts/amenities/builder/similar; loading/unavailable; viewing modal, Share/Print/WhatsApp/favorite |
| /agencies | newest-first agency cards and local name search; loading/fetch failure/none/no matches |
| /agencies/[id] | public profile/contact + approved listings; missing builder/empty listings |
| /signup | two individual/builder role choices |
| /signup/[role] | focused registration/Google, persistent labels, validation/loading/dismissible error |
| /login | email/password/Google, one primary action, loading/error |
| /auth/callback | authenticating spinner and controlled redirect/error |
| /profile | One cohesive responsive page without account-workspace sidebar; read-only identity overview by default with explicit edit mode, identity/allowance summary, saved listings and builder-owned listing activity; role-appropriate sections and independent errors; unavailable favorites removable |
| /sell | details/price/location/media section anchors, long form, progress, submission error; no persisted draft feature implied |
| /edit-property/[id] | same form; propose changes for review, request conflicts, existing media, owner loading/404 |
| /subscription | actual configured plan terms, disabled FREE/current, clear checkout terms, pending/failure/recovery; informational fallback cards cannot purchase |
| /chat | centered conversation, bounded message width, property cards then grounded text, prompts, fixed safe-area-aware composer; no floating duplicate |
| /admin | existing counts, fixed-price value, six recent registrations; no invented charts |
| /admin/properties | active/pending/requests, table and selected preview, approve/reject, stale-action conflict refresh |
| /admin/users | name/email search, active/deleted table states, confirmed account deletion, payment/retention explanation, loading/empty/error |
| /admin/settings | FREE limit, plan create/edit/activate/deactivate/delete, confirmations/toasts |
| /terms and /privacy | shared terms/privacy sections in a comfortable reading column; draft notice until Q13 copy is approved |
| /notfound | standalone return-home route and root framework not-found page |

No /favourites page, public role editor, notifications, chat file attachments, real 360-tour product, inbox or new analytics. Browser zoom enabled. Floating chat outside /chat must not obscure content or focus.

## Component state contract
Every applicable component needs default/focus/hover/disabled/loading/empty/error/success. Include ownership/permission/unavailable/conflict states where meaningful. Forms retain values after failure. Toasts supplement persistent field/page errors; destructive confirmations name the target. Favorites optimistic with rollback; plan/payment errors never silently invite another charge. Profile save updates local cache after success.

Viewing and chat appointment receipts say **Request received** and **A request is not a confirmed appointment**. Newsletter never claims an email was sent. Price labels preserve fixed/starting/range/contact and currency conventions; never truncate important numeric values. Render listings as actual inventory, not generated concept examples.

Public viewing and newsletter forms keep entered values after a failed request and show persistent inline errors. Newsletter success confirms only that a normalized subscription record exists; it does not say an email was sent. The appointment form keeps DATE and optional TIME as literal preferences and is integrated into chat in Step 16.

## Chat implementation evidence

Step 16 implementation reference: `STEP_16_VERIFICATION.md` records full-page/floating chat, current card actions, owner-scoped visible history, safe partial streaming/error recovery, keyboard/focus and responsive checks. `docs/verification/step-16-mobile.jpg` shows the local mobile welcome screen. This is local UI evidence, not real-provider quality or complete assistive-technology certification.

## 3D asset specification

One live brand scene on home; other pages use real listing media and flat data surfaces. Pavilion is illustrative architecture, not an available property or promised virtual-tour feature.

| Component | Specification |
|---|---|
| Geometry | low horizontal pavilion, cantilever roof, louvers, glazed facade, dark plinth; beveled edges and credible thickness; simplified interior |
| Ceramic | charcoal, metalness 0, roughness 0.65–0.8 |
| Metal | brushed aluminum, metalness about 1, roughness 0.3–0.45, subtle directional normal/roughness |
| Glass | smoked transmission, IOR about 1.45, modeled thickness; browser approximation, not claimed ray-traced accuracy |
| Satin | neutral restrained interior surfaces |
| Lighting | large studio soft key, weaker fill, thin rim, small warm interior source, baked contact shadow |
| Atmosphere | minimal static grain/background haze; never apply blur/grain to text |
| Camera | perspective about 35-degree FOV, shallow three-quarter view, short 8–12-degree scroll arc and modest dolly |
| Pointer | <=2-degree bounded tilt, damped return, no perpetual loop |
| Deliverables | source model, compressed GLB, textures, desktop/mobile matching poster, provenance/licenses |

Use Blender or equivalent authorized modeling workflow; a generated PNG is not a GLB. If asset tooling is unavailable, document external asset handoff while building renderer/poster boundary. Never claim a finished 3D model from a concept board alone. Step 18 implements the client renderer and fallback plus a self-authored procedural study. It does not stand in for the final approved source model/GLB, which remains Q13.

## Rendering / motion implementation
Client-only Next scene island, R3F/Three + selective Drei helpers; GSAP/ScrollTrigger and exact custom easing. HTML headline/search server-rendered and usable before assets. Lazy-load JS/model; reserve layout; poster first, crossfade after first valid frame; WebGL error boundary/context-loss fallback. Render on demand and invalidate during interaction; stop when offscreen/tab hidden. Native scroll, no scroll-jacking, long forced pins or camera spin.

Magnetic button visual interior <=3px only for fine pointer; hit area stable. Card hover border/shadow only; price and text stay flat. Transition about 400ms may accompany navigation but cannot delay focus/navigation. GSAP contexts revert on unmount/media changes. Reduced motion yields static poster and immediate states.

Budgets (targets, NOT measured): compressed model/textures/environment <=2 MB; poster 150–250KB desktop / 80–150KB mobile; one canvas; <=60k triangles; <=40 draw calls; DPR about <=1.5. Track deferred JS/decoder size separately. Baseline has no costly runtime DOF/volumetrics; use baked appearance. Adaptive degradation may drop effects/resolution then retain poster. Target LCP <=2.5s, INP <=200ms, CLS <=0.1; verify representative devices.

## Responsive / accessibility
| Area | Desktop >=1200 | Tablet 768–1199 | Mobile <768 |
|---|---|---|---|
| grid / gutters | 12 / 48–80px | 8 / 32px | 4 / 16px |
| hero | text beside live scene | smaller scene or poster | text then poster |
| search | horizontal | two columns | stacked |
| filters/results | rail + grid | drawer + two columns | drawer + one column |
| detail | gallery/action split | compact split | gallery then facts/actions |
| forms | sensible two columns | adaptive | one column |
| admin | sidebar/table/preview | collapsible sidebar | labeled rows/cards, full-screen preview |
| chat | readable max width | full available | keyboard/safe-area-aware composer |

WCAG AA target: 4.5 normal text, 3 large text, 3 essential nontext contrast; 44px preferred touch targets; keyboard semantic controls, skip link, visible focus, no traps; dialogs trap/return focus and Escape. Associate errors to fields. Announce sensible chat chunks, not every token. Decorative canvas aria-hidden. Browser zoom and 200%/narrow reflow checked. Fixed layers must not obscure focused controls. Screen-reader check and human visual review still needed.

## Concept board references
Revised boards are available in the conversation/Library as “Luxora property UI with pavilion.png” and “Luxora property platform UI concept board.png”. They show key viewports, not full production page/state coverage. Generated captions occasionally contradict domain rules; this document/API spec wins. No image files are reconstructed or recopied just to save/display them in this package.

## Research references (design/implementation, not runtime benchmarks)

Step 7 implementation reference: `STEP_7_VERIFICATION.md` maps tokens/fonts, reusable primitives, responsive shells, static artwork and price formatting to source files and actual QA. Step 18 renderer, fallback, viewport and test evidence is in `STEP_18_VERIFICATION.md`. The internal component route is available only in development. A final approved pavilion model and representative-device performance, visual and screen-reader review remain handoff/release checks; token contrast alone is not full accessibility certification.
- https://www.porsche.com/international/mission-x/ — material/silhouette-focused presentation.
- https://lusion.co/ and project pages /projects/of_the_oak/ and /projects/porsche_dream_machine/ — cinematic 3D art direction.
- https://r3f.docs.pmnd.rs/advanced/scaling-performance — on-demand/adaptive rendering.
- https://threejs.org/docs/pages/GLTFLoader.html — model/Draco/KTX2 integration.
- https://gsap.com/docs/v3/Plugins/ScrollTrigger/ and https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/ — motion/media cleanup.
- https://www.blender.org/features/rendering/ — static rendering workflow.
- https://docs.spline.design/exporting-your-scene/how-to-optimize-your-scene — optional alternative, not required stack.
- https://www.w3.org/WAI/WCAG22/quickref/ — accessibility acceptance reference.
