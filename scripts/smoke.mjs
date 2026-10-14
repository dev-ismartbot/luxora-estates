import assert from 'node:assert/strict';
import { HealthResponseSchema } from '@luxora/contracts';

const api = process.env.SMOKE_API_URL ?? 'http://localhost:4000/api/v1';
const web = process.env.SMOKE_WEB_URL ?? 'http://localhost:3000';
const health = await fetch(`${api.replace(/\/$/, '')}/health`, {
  signal: AbortSignal.timeout(5000),
});
assert.equal(health.status, 200);
HealthResponseSchema.parse(await health.json());
const cors = await fetch(`${api}/health`, { headers: { Origin: new URL(web).origin } });
assert.equal(cors.headers.get('access-control-allow-origin'), new URL(web).origin);
const page = await fetch(web, { signal: AbortSignal.timeout(10000) });
assert.equal(page.status, 200);
assert.match(await page.text(), /A considered place to live/);
console.log('PASS: API shared contract, configured CORS origin and frontend page');
