import test from 'node:test';
import assert from 'node:assert/strict';
import { hostedTarget } from '../scripts/hosted-target.mjs';

const ref = 'abcdefghijklmnopqrst';
const env = {
  APP_ENV: 'prod',
  RELEASE_SUPABASE_PROJECT_REF: ref,
  DATABASE_URL: `postgresql://postgres.${ref}:fixture-only@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`,
};

test('hosted setup accepts only the selected Supabase project with verified TLS configuration', () => {
  assert.equal(hostedTarget(env).ref, ref);
  assert.equal(
    hostedTarget({
      ...env,
      DATABASE_URL: `postgresql://postgres:fixture-only@db.${ref}.supabase.co/postgres?sslmode=verify-full`,
    }).ref,
    ref,
  );
  for (const patch of [
    { APP_ENV: 'local' },
    { RELEASE_SUPABASE_PROJECT_REF: 'wrong' },
    { DATABASE_URL: env.DATABASE_URL.replace(ref, 'zyxwvutsrqponmlkjihg') },
    { DATABASE_URL: env.DATABASE_URL.replace(':5432', ':6543') },
    { DATABASE_URL: env.DATABASE_URL.replace('/postgres', '/other') },
    { DATABASE_URL: `${env.DATABASE_URL}?sslmode=disable` },
    { DATABASE_URL: 'postgresql://postgres:fixture-only@localhost:5432/postgres' },
  ])
    assert.throws(() => hostedTarget({ ...env, ...patch }));
});
