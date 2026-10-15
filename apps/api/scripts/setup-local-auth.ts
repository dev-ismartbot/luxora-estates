import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { loadEnvironment } from '../src/config/environment.js';

const env = loadEnvironment();
if (env.APP_ENV !== 'local' || env.NODE_ENV !== 'development' || !env.DATABASE_URL)
  throw new Error('Local auth setup requires an existing local/development database configuration');
const path = new URL('../.env.local', import.meta.url);
let existing = '';
try {
  existing = await readFile(path, 'utf8');
} catch (error) {
  if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'))
    throw error;
}
function set(name: string, value: string) {
  const line = new RegExp(`^${name}=.*$`, 'm');
  existing = line.test(existing)
    ? existing.replace(line, `${name}=${value}`)
    : `${existing.trimEnd()}\n${name}=${value}\n`;
}
set('AUTH_ENABLED', 'true');
if (!env.JWT_SECRET) set('JWT_SECRET', randomBytes(48).toString('base64url'));
await writeFile(path, existing);
console.log(
  'Local auth enabled in ignored API configuration; signing key preserved or securely generated. Restart the local API to load it.',
);
