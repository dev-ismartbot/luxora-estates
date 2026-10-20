# Step 18 — 3D and visual finish

Completed locally on 2026-10-20. The client-only home renderer, progressive fallback, responsive eligibility and motion behavior are implemented. The repository does not contain an approved production pavilion asset; the exact artist and device-measurement handoff is recorded below rather than treating a concept image or code study as the final model.

## Changes

- Added exact pinned `three`, `@react-three/fiber`, `gsap`, and `@types/three` dependencies. Next.js transpiles Three.js for its WebGL add-ons.
- Replaced the home-only `StaticHero` usage with `PavilionHero`. The labeled inline 720×550 SVG remains server-rendered and visible before any WebGL setup. The existing page geometry reserves the poster/label space.
- Added a dynamically imported, client-only R3F/Three architectural study with a cantilever roof, beveled dark plinth, glazing, facade bars, louvers, studio lighting and warm interior detail. Repeated bars use instancing. The canvas is decorative and hidden from assistive technology; the poster supplies the accessible description.
- The scene only loads at viewport widths of at least 1200px, with reduced motion off, when within 120px of the home hero. The renderer uses DPR capped at 1.5 and demand frames, stops while offscreen or the tab is hidden, and invalidates on scroll/pointer interaction. Scroll yaw is 0–about 10.3 degrees; pointer tilt is bounded to ±2 degrees. The poster crossfades with the UI easing after a frame renders.
- Mobile/tablet, reduced-motion, failed/unsupported WebGL, major performance caveat and context loss retain the static poster. A scene error boundary and WebGL context-loss handler prevent a blank hero.
- Mobile hero order now follows the UI spec: text/search before the poster. No listing, 360-degree viewer or external asset was added.

## Asset boundary and handoff

The live geometry is authored in TypeScript, and the poster is an original inline SVG. Neither is an approved final architectural model. Blender was not available in the environment and there was no authorized model or provenance record in the repository. No third-party or generated visual asset was used, downloaded or represented as a GLB.

For final visual approval, provide or commission the source `.blend`, a matching compressed `.glb`, desktop/mobile poster exports, and written source/license provenance. Keep the GLB plus textures at or below the UI spec's 2 MB target, stay below 60k triangles and 40 draw calls, use Draco/KTX2 only where the asset format warrants them, and retain a static path if the exported asset fails to load. The TypeScript study is the renderer integration reference while that handoff is pending.

## Checks and evidence

- `pnpm lint` — passed across contracts, API, web and tooling.
- `pnpm typecheck` — passed across contracts, API, web and tooling after the optimized build's fresh TypeScript pass caught and fixed a missing import.
- `pnpm format:check` — passed.
- `pnpm test` — passed all 42 workspace/API tests. The first sandboxed run could not open its own 127.0.0.1 test listeners; the approved outside-sandbox rerun passed (18 API tests and 24 workspace/client tests).
- `pnpm --filter @luxora/web exec next build --webpack` — passed after an approved retry outside the sandbox; all 20 routes prerendered or built. The home route entry chunk is 17.2 KB uncompressed; the scene dependencies are code-split from that entry.
- In-app browser accessibility state confirmed the local home hero exposes the pavilion poster description and keeps the heading/search UI present. A desktop browser screenshot confirmed the existing site shell reflows to its full navigation at 1536px. The browser automation safety guard stopped a later home-route navigation attempt, so no claim is made that a live WebGL frame or screenshot was manually reviewed.
- `git diff --check` is run after this report. No migration, database seed, provider call, deployment, commit or push occurred.

## Measurements and remaining release gates

The 17.2 KB figure is only the home route entry bundle, not total page transfer. Code splitting and build success do not establish first-load LCP, INP, CLS, FPS, GPU memory, the total deferred Three.js chunk cost, or model triangle/draw-call budgets. No representative-device Web Vitals/GPU benchmark or human screen-reader review ran in this environment. Those are explicit final visual/asset acceptance checks, not measured passes.

Manual work: none now, per the request to defer manual tasks until project end. At the final manual pass, source/approve the model and provenance package, measure LCP ≤2.5s, INP ≤200ms and CLS ≤0.1 on representative devices, verify triangle/draw-call/transfer limits, and review desktop/mobile/reduced-motion/failure and screen-reader behavior. These do not block Step 19 local work; approved final visual assets and sign-off remain release gates.
