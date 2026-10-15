import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startAuthFixture } from '../apps/api/test/auth-fixture.mjs';

const root = new URL('../', import.meta.url);
process.chdir(fileURLToPath(new URL('apps/api/', root)));
const fixture = await startAuthFixture(14000, 'http://localhost:13000');
const next = createRequire(new URL('apps/web/package.json', root)).resolve('next/dist/bin/next');
const child = spawn(process.execPath, [next, 'dev', '--hostname', '127.0.0.1', '--port', '13000'], {
  cwd: fileURLToPath(new URL('apps/web/', root)),
  env: {
    ...process.env,
    APP_ENV: 'local',
    NODE_ENV: 'development',
    LUXORA_AUTH_PREVIEW: 'true',
    NEXT_PUBLIC_API_URL: 'http://localhost:14000/api/v1',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
child.stdout.on('data', (data) => process.stdout.write(data));
child.stderr.on('data', (data) => process.stderr.write(data));
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  child.kill('SIGTERM');
  await fixture.close();
  process.stdin.pause();
  console.log('Temporary auth preview schema removed.');
}
process.stdin.setEncoding('utf8');
process.stdin.on('data', (input) => {
  if (String(input).trim() === 'stop') void close();
});
process.stdin.resume();
process.on('SIGINT', () => {
  void close();
});
process.on('SIGTERM', () => {
  void close();
});
child.on('exit', (code) => {
  if (!closing && code) process.exitCode = code;
  void close();
});
console.log(
  'Local auth preview: http://localhost:13000; temporary test accounts only. Type stop and press Enter for verified cleanup.',
);
