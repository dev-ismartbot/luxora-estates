import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { HealthResponseSchema } from '@luxora/contracts';

const root = new URL('../', import.meta.url);
const apiDirectory = fileURLToPath(new URL('apps/api/', root));
const webDirectory = fileURLToPath(new URL('apps/web/', root));
const next = createRequire(new URL('apps/web/package.json', root)).resolve('next/dist/bin/next');
const { values } = parseArgs({
  options: {
    'api-port': { type: 'string', default: '4000' },
    'web-port': { type: 'string', default: '3000' },
  },
});
const apiPort = Number(values['api-port']);
const webPort = Number(values['web-port']);
if (
  ![apiPort, webPort].every((port) => Number.isInteger(port) && port >= 1024 && port <= 65535) ||
  apiPort === webPort
)
  throw new Error('Use two distinct valid local ports');
const apiUrl = `http://127.0.0.1:${apiPort}/api/v1`;
const webUrl = `http://localhost:${webPort}`;

async function waitFor(url, child, logs, timeout = 25000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (child.exitCode !== null) throw new Error(`Server exited: ${logs.join('')}`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (response.ok) return { text: await response.text() };
    } catch {
      /* wait for startup */
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Startup timed out: ${logs.join('')}`);
}

async function verify(mode) {
  const logs = [];
  const environment = {
    ...process.env,
    APP_ENV: 'local',
    NODE_ENV: mode === 'dev' ? 'development' : 'production',
    PORT: String(apiPort),
    AUTH_ENABLED: 'false',
    LUXORA_AUTH_PREVIEW: mode === 'dev' ? 'true' : 'false',
    FRONTEND_URL: webUrl,
    NEXT_PUBLIC_API_URL: `${apiUrl}`,
  };
  const children = [
    spawn(
      process.execPath,
      mode === 'dev' ? ['--import', 'tsx', '--watch', 'src/main.ts'] : ['dist/main.js'],
      { cwd: apiDirectory, env: environment, stdio: ['ignore', 'pipe', 'pipe'] },
    ),
    spawn(
      process.execPath,
      [
        next,
        mode === 'dev' ? 'dev' : 'start',
        '--hostname',
        '127.0.0.1',
        '--port',
        String(webPort),
      ],
      { cwd: webDirectory, env: environment, stdio: ['ignore', 'pipe', 'pipe'] },
    ),
  ];
  for (const child of children) {
    child.on('error', (error) => logs.push(error.message));
    child.stdout.on('data', (data) => logs.push(data.toString()));
    child.stderr.on('data', (data) => logs.push(data.toString()));
  }
  try {
    const [health, page] = await Promise.all([
      waitFor(`${apiUrl}/health`, children[0], logs),
      waitFor(webUrl, children[1], logs),
    ]);
    HealthResponseSchema.parse(JSON.parse(health.text));
    const html = page.text;
    assert.match(html, /A considered place to live/);
    assert.match(html, /<title>Luxora Estates<\/title>/);
    const css = html.match(/href="([^"]+\.css[^"]*)"/);
    assert.ok(css, 'Next must emit a CSS asset');
    const stylesheet = await fetch(new URL(css[1].replaceAll('&amp;', '&'), webUrl));
    assert.equal(stylesheet.status, 200);
    assert.match(await stylesheet.text(), /\.hero/);
    const preview = await fetch(`${webUrl}/internal/design-system`);
    assert.equal(
      preview.status,
      mode === 'dev' ? 200 : 404,
      'component preview is development-only',
    );
    const cors = await fetch(`${apiUrl}/health`, { headers: { Origin: webUrl } });
    assert.equal(cors.headers.get('access-control-allow-origin'), webUrl);
    const unknown = await fetch(`${apiUrl}/missing`);
    assert.equal(unknown.status, 404);
    console.log(
      `PASS (${mode}): app startup, shared health contract, frontend HTML, Tailwind asset, CORS and 404`,
    );
  } finally {
    await Promise.all(
      children.map(
        (child) =>
          new Promise((resolve) => {
            if (child.exitCode !== null) return resolve();
            child.once('exit', resolve);
            child.kill('SIGTERM');
            const timer = setTimeout(() => child.kill('SIGKILL'), 3000);
            timer.unref();
          }),
      ),
    );
  }
}

await verify('prod');
await verify('dev');
