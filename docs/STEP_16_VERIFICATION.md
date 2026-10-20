# Step 16 — Chat UI verification

Date: 2026-10-20. Status: complete locally. Steps 17–20 remain pending. Step 15's existing uncommitted backend changes were preserved; no commit/push was requested or performed for this step. HEAD remains `0694028` on `codex/steps-5-8-auth-profile-media`.

## Behavior and files

- `apps/web/src/app/chat/page.tsx`, `components/chat-advisor.tsx`, `components/chat-provider.tsx` and `app/chat.css`: full-page advisor plus a floating native-dialog advisor on other routes. One shared conversation store follows navigation; `/chat` has no duplicate launcher. Welcome/quick prompts, status, partial text/cards, suggestions, new conversation, Stop and explicit resend are implemented.
- `lib/chat-stream.ts`: credentialed POST SSE with optional in-memory bearer auth, shared event validation, fragmented UTF-8/CRLF/CR handling, heartbeat comments, completion checks, resource bounds and cancellation. A context-token 401 is separate from the general account redirect/logout path. Same-owner bearer refresh is attempted at most once.
- `lib/chat-store.ts`: validated, versioned owner-scoped sessionStorage; up to twenty visible turns, signed context token/expiry, interrupted-turn recovery and earlier-result labels. Access/refresh credentials are never cached there. Auth restoration precedes loading; owner changes cancel work, clear the previous cache and reject late results. Expired context is explicitly explained. A failed turn preserves entered text and can be resent without duplicating its visible bubble. Resend may repeat a server turn after an uncertain network outcome; no exactly-once claim.
- Card actions use existing favorite/detail behavior, fresh public-detail checks for visits/WhatsApp, unavailable markers and canonical links. The appointment component saves real site/video requests through the existing API. Receipts do not confirm an appointment. WhatsApp requires a separate explicit link click after phone validation; no external message was sent during QA.
- `auth-provider.tsx` delegates chat cleanup to the resolved-owner store, preserving same-account reload history. `favorites.tsx` uses reactive `usePathname` for visitor return links. Shared `Dialog` gained optional styling/initial-focus support; existing behavior remains the default.
- React text rendering handles all model/user text; no raw HTML/Markdown injection. The text-only composer enforces 500 characters, supports Enter/Shift+Enter and IME composition, and aborts at 100 seconds. Announcements use a separate polite region for status/completion rather than announcing each text chunk. Native dialogs contain focus and return it; asynchronous card checks preserve the triggering button's focus.
- No runtime dependency, business schema, migration, provider setting, deployment or production data changed. Explicit `.ts` module imports in the browser transport are enabled for the existing no-emit web/tool TypeScript configurations so both Next webpack and NodeNext test checking resolve the same source.

## Automated checks

| Check | Actual result |
|---|---|
| `pnpm check` | Passed lint, all typechecks, formatting, 18 API tests and 24 workspace tests (42 total). |
| New `tests/chat-client.test.ts` coverage | Ten tests passed: public-detail 404 versus retryable service failure, same-owner auth refresh, visitor/context 401 handling, owner-change rejection, fragmented/invalid SSE, storage/expiry, partial failure/resend, late responses, stop/timeout, limits and canonical WhatsApp links. |
| `LUXORA_AUTH_PREVIEW=true pnpm --filter @luxora/web exec next build --webpack` | Passed compilation, TypeScript, page generation and tracing, including `/chat`, in the ignored isolated output directory. The existing development server was not stopped. |
| `git diff --check` | Passed after final source/documentation changes. |

The backend database regression suite was not repeated for this frontend-only step. Actual browser requests below exercised the real local Nest/PostgreSQL implementation; Step 15's separate database suite remains documented in `STEP_15_VERIFICATION.md`. Provider tests in the workspace gate use mocks/local HTTP fixtures, not real inference.

Initial checks caught and corrected a webpack `.js`→TypeScript module-resolution mismatch, strict test-index typing and formatting issues. Browser QA corrected welcome/reset scrolling, opening a cached floating view at its latest response, mobile dialog width and focus return after asynchronous listing checks. A transient Windows exit of the isolated test API produced the expected input-preserving connection error; the API was restarted and the successful flows below were then verified. No transient failure is reported as a passing check.

## Browser checks against the real local backend

The isolated preview used `startAuthFixture`: actual Nest routes and a generated temporary PostgreSQL schema, with clearly marked synthetic QA inventory and real inference disabled. Ports were 13001 (web) and 14001 (API); the user's existing port-3000 server remained untouched. No public application rows or commercial plan values were seeded by this step.

Verified through the rendered UI:

1. Full-page keyboard submission of “Villas in Hyderabad under 3 crore” returned two current QA cards, grounded prices/text and suggestions.
2. The comparison suggestion preserved the conversation and returned recorded pool/gym/garden facts for the two numbered results.
3. Navigation to Home and opening the floating advisor retained the same conversation. Expanding back to `/chat` retained it and removed the floating launcher. Reload restored history with earlier-result labels.
4. Chat-card video-tour submission saved a disposable request and displayed “Request received” and the no-confirmed-appointment qualification. Native date-segment keyboard input was used to commit the test date. Keyboard containment and Escape/trigger-focus return were checked.
5. WhatsApp checking generated the canonical listing link for the current synthetic phone; the external destination was not opened. Visitor favorite controls pointed to the existing sign-in flow with the current route. Logged-in favorite mutation is covered by the existing favorite implementation/tests; a new authenticated browser favorite scenario was not run in this step.
6. A general question with inference intentionally disabled showed a safe unavailable error, a resend button and preserved composer input. The unexpected test-API outage also showed the connection-interrupted path without losing the question.
7. Full/floating reflow was checked at 375px, narrow full-page geometry at 320px, and desktop geometry at 1280px. No horizontal document overflow or duplicate full-page launcher was observed. Composer/card controls remained within the mobile viewport. Escape, modal focus containment, composer focus after the comparison suggestion and reactive visitor save links were checked.

The isolated previews were stopped. Two leftover disposable QA schemas were removed using the helper's localhost guard, generated-name pattern and exact synthetic user/property signature. The helper is test-only and is not an application-record retention job. Generated `next-env.d.ts` output was restored to its original imports after the isolated build; ignored build artifacts are not part of the change.

![Mobile advisor welcome screen](verification/step-16-mobile.jpg)

## Boundaries and manual work

Manual work: none now. Per the user's request, real Groq/Ollama conversation quality, representative client scenarios, account-specific model availability/latency, native mobile software keyboards, human screen-reader/zoom/reduced-motion review and hosted cookie/buffering/deadline behavior remain in the final manual/release pass. This step verifies local UI/backend behavior, not client acceptance or real-provider quality. Reduced-motion behavior was inspected in CSS; an actual native assistive-technology/device pass was not run. These deferred checks do not block Step 17 implementation and remain necessary before release/client-readiness claims.

Stop at the Step 16 review/commit checkpoint. No hosted dashboard, inference request, migration, deployment, commit or push was performed.
