import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export const opaqueToken = () => randomBytes(32).toString('base64url');
export const tokenHash = (value: string, purpose: string) =>
  createHash('sha256').update(`${purpose}:${value}`).digest('hex');
export const safeEqual = (left: string, right: string) => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};
function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$32768$8$1$${salt.toString('base64url')}$${key.toString('base64url')}`;
}
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const parts = stored?.split('$');
  const valid =
    parts?.length === 6 &&
    parts.slice(0, 4).join('$') === 'scrypt$32768$8$1' &&
    /^[A-Za-z0-9_-]{22}$/.test(parts[4] ?? '') &&
    /^[A-Za-z0-9_-]{86}$/.test(parts[5] ?? '');
  const salt = valid ? Buffer.from(parts[4]!, 'base64url') : Buffer.alloc(16);
  const expected = valid ? Buffer.from(parts[5]!, 'base64url') : Buffer.alloc(64);
  const actual = await derive(password, salt);
  return timingSafeEqual(actual, expected) && Boolean(valid);
}
