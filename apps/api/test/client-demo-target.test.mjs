import test from 'node:test';
import assert from 'node:assert/strict';
import { clientDemoArguments, clientDemoTarget } from '../scripts/client-demo-target.mjs';

const ref = 'abcdefghijklmnopqrst';
const another = 'zyxwvutsrqponmlkjihg';
const hosted = {
  APP_ENV: 'prod',
  NODE_ENV: 'production',
  MEDIA_STORAGE_DRIVER: 'supabase',
  RELEASE_SUPABASE_PROJECT_REF: ref,
  DATABASE_URL: `postgresql://postgres.${ref}:fixture-only@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`,
  SUPABASE_URL: `https://${ref}.supabase.co`,
  SUPABASE_SERVICE_ROLE_KEY: 'fixture-only',
  SUPABASE_MEDIA_BUCKET: 'fixture-media',
  CLIENT_DEMO_ISOLATED: 'true',
  CLIENT_DEMO_TARGET_PROJECT_REF: ref,
  CLIENT_DEMO_PRODUCTION_PROJECT_REF: another,
};
const current = {
  ...hosted,
  APP_ENV: 'local',
  NODE_ENV: 'development',
  CLIENT_DEMO_CURRENT_PROJECT_REF: ref,
};

test('every hosted demo mutation requires both a matching backup and exact operation confirmation', () => {
  for (const [env, mode, currentEnv, operation] of [
    [hosted, 'import', false, 'client-demo'],
    [current, 'import', true, 'client-demo-current'],
    [current, 'prepare-locations', true, 'client-demo-locations'],
  ]) {
    const confirmed = {
      ...env,
      RELEASE_BACKUP_CONFIRMED: ref,
      RELEASE_CONFIRM: `${operation}:${ref}`,
    };
    assert.equal(clientDemoTarget(confirmed, mode, currentEnv).ref, ref);
    for (const patch of [
      { RELEASE_BACKUP_CONFIRMED: undefined },
      { RELEASE_BACKUP_CONFIRMED: another },
      { RELEASE_CONFIRM: undefined },
      { RELEASE_CONFIRM: `${operation}:${another}` },
      { RELEASE_CONFIRM: `migrate:${ref}` },
    ])
      assert.throws(() => clientDemoTarget({ ...confirmed, ...patch }, mode, currentEnv));
  }
});

test('read-only preflight permits no confirmation while mismatched projects and local databases remain forbidden', () => {
  assert.equal(clientDemoTarget(hosted, 'preflight').ref, ref);
  assert.equal(clientDemoTarget(current, 'preflight', true).ref, ref);
  for (const patch of [
    { CLIENT_DEMO_CURRENT_PROJECT_REF: another },
    { DATABASE_URL: current.DATABASE_URL.replace(ref, another) },
    { DATABASE_URL: 'postgresql://postgres:fixture-only@localhost:5432/luxora_estates_local' },
    { SUPABASE_URL: `${current.SUPABASE_URL}/wrong` },
    { SUPABASE_SERVICE_ROLE_KEY: undefined },
  ])
    assert.throws(() => clientDemoTarget({ ...current, ...patch }, 'preflight', true));
  assert.throws(() =>
    clientDemoTarget({ ...hosted, CLIENT_DEMO_PRODUCTION_PROJECT_REF: ref }, 'preflight'),
  );
  assert.throws(() => clientDemoTarget(hosted, 'prepare-locations'));
  assert.throws(() => clientDemoTarget(current, 'unexpected', true));
});

test('private settings selection is explicit and cannot silently replace the local runtime environment', () => {
  assert.deepEqual(clientDemoArguments([]), {
    mode: 'preflight',
    currentEnv: false,
    settingsFile: '.env.demo.local',
  });
  assert.equal(
    clientDemoArguments(['preflight', '--current-env', '--settings-file=.env.supabase.local'])
      .settingsFile,
    '.env.supabase.local',
  );
  for (const args of [
    ['--settings-file=.env.supabase.local'],
    ['preflight', '--current-env', '--settings-file=../.env.local'],
    ['import', 'preflight'],
    ['--unknown'],
    ['--current-env', '--current-env'],
    ['--current-env', '--settings-file=.env.a', '--settings-file=.env.b'],
  ])
    assert.throws(() => clientDemoArguments(args));
});
