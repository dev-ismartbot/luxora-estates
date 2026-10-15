# Step 5 — backend foundation

Date: 2026-10-15. Scope: reusable infrastructure only; authentication endpoints and domain workflows remain in their existing later steps.

## Implemented behavior

- `ApiConfigModule` parses the shared Zod environment schema once into immutable server configuration. Local API connections are restricted to loopback and `luxora_estates_local`; no environment values are printed on validation errors.
- `DatabaseModule` owns a lazy PostgreSQL pool and schema-aware Drizzle client, a transaction helper and shutdown cleanup. No startup migration, automatic transaction retry or provider call is added. Feature services must perform ownership/state rechecks and locks inside their mutation transactions; an earlier guard lookup is not a substitute.
- `GET /api/v1/health` preserves `{data:{status:"ok"}}` without database access. Technical addition `GET /api/v1/health/ready` returns `{data:{status:"ready"}}` after `SELECT 1`, otherwise a generic 503. This confirms database connectivity only, not schema version, providers or feature readiness.
- `ZodValidationPipe` supports strict request schemas and returns safe field errors without submitted values or validator-generated text. Domain mutations must use strict shared schemas; the health-only app adds no speculative domain DTOs.
- `@Serialize(dataSchema)` validates and allowlists response data, then wraps it in `{data}`. A missing/invalid schema produces a safe 500; 204 stays empty. Use explicit object fields (including nested fields), not passthrough schemas. `@ManualResponse()` is reserved for future redirects/streams whose handlers own serialization and lifecycle.
- Global errors use `{error:{code,message,fields?},requestId}` with stable nonsecret messages, including parser 400/413/415 and safe 404/500 responses. Raw exception messages, SQL errors and stacks never enter HTTP responses or request logs.
- Every request receives a server-generated UUID and `X-Request-Id`; caller IDs are ignored. Request logs contain only event, ID, method, status and elapsed milliseconds. URLs, bodies, headers, cookies, tokens and exception objects are excluded. Responses disable caching and MIME sniffing; Express branding is disabled.
- Exact configured frontend origin is required when `Origin` is present. Credentialed CORS exposes request ID/retry headers and permits the documented request headers. Originless clients remain supported. Cookie/CSRF handling and hosted cookie tests remain Step 6/release work.
- Routes require verified identity by default; only explicit public/optional-auth annotations permit visitors. Supplied bearer identities are validated against the internal principal schema. Roles and owner checks cannot be bypassed with a public marker; foreign/missing owner resources return the same 404, with no implicit admin bypass.
- Default token and ownership adapters deny access. Feature modules supply trusted Nest providers through `HttpFoundationModule.register()`; test adapters exist only in test composition. No token decoder, registration/login endpoint or header-derived user identity is shipped as authentication.
- JSON parsing has a configurable byte limit and rejects compressed bodies. Node request-receive/header limits bound incoming requests; these are not handler or chat-stream deadlines. The bounded process-local IP limiter returns 429/Retry-After, preserves active counters at capacity, and returns 503 when it cannot track another key. GET/HEAD liveness and OPTIONS are excluded.

## Technical defaults

These are reversible operational defaults, not recovered legacy validation or rate constants. Invalid/out-of-range values fail configuration validation. Actual ignored environment files were preserved.

| Setting | Default | Meaning |
|---|---|---|
| `REQUEST_BODY_LIMIT_BYTES` | 1048576 | JSON body limit; multipart limits belong to Step 8 |
| `HTTP_REQUEST_TIMEOUT_MS` | 30000 | Maximum time to receive a request; headers use at most 10000 ms |
| `RATE_LIMIT_WINDOW_MS` | 60000 | Process-local fixed window |
| `RATE_LIMIT_MAX_REQUESTS` | 120 | Requests per socket IP/window, excluding liveness and OPTIONS |
| `RATE_LIMIT_MAX_KEYS` | 10000 | Maximum active tracked socket IPs |
| `DB_POOL_MAX` | 10 | Maximum connections per API process |
| `DB_CONNECT_TIMEOUT_MS` | 2000 | Pool acquisition/connection timeout |
| `DB_STATEMENT_TIMEOUT_MS` | 10000 | PostgreSQL statement timeout |

Forwarded headers are deliberately untrusted. A hosted reverse proxy can therefore place clients in one socket-IP bucket. Before hosted rollout, verify the real proxy topology and select trusted proxy handling within the existing release gate. Do not trust arbitrary `X-Forwarded-For`. The limiter resets on restart and is not shared across replicas; these checks do not prove distributed rate limiting or host transport behavior.

## Verification

The HTTP suite uses real local Nest listeners and test-only identity/ownership adapters; it does not prove OAuth/JWT/session integration. The explicit database suite refuses nonlocal targets and uses only a connection-local temporary table, leaving application records and applied migrations unchanged.

| Check | Result |
|---|---|
| `pnpm check` | Passed: lint, workspace/tools typechecks, formatting, eight backend tests and four original foundation tests |
| `pnpm test:db` | Passed: two tests on local PostgreSQL, including commit, explicit rollback, unique-constraint rollback (`23505`), statement timeout (`57014`), usable connection after failure and real HTTP readiness |
| `pnpm verify:runtime` | Passed: contracts/API/web production builds and local dev/prod startup, shared health, frontend HTML/CSS, CORS and 404 checks |
| `git diff --check` | Passed |

The first HTTP test run caught a malformed-JSON error-code mismatch; it was corrected and the suite rerun. Commands ran outside the filesystem sandbox because pnpm cannot resolve this OneDrive workspace inside it. No browser-rendered UI QA was needed or performed for this backend-only step.

## Remaining boundaries

Step 6 owns actual identity verification, revocation, rotation, CSRF and OAuth. Domain response/request schemas, transaction invariants and visibility tests belong to their feature steps. No hosted services, provider dashboards or production data were contacted. No migrations, deployment, commit or push were performed. Earlier uncommitted documentation corrections were preserved.
