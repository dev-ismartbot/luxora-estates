import { config } from 'dotenv';
import { Client } from 'pg';
import fs from 'node:fs/promises';

config({ path: ['.env.local', '.env'], quiet: true });
let client;
try {
  const target = new URL(process.env.DATABASE_URL);
  if (
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
    target.pathname !== '/luxora_estates_local' ||
    target.search ||
    target.hash
  ) {
    throw new Error('LOCAL_TARGET_REQUIRED');
  }
  const sql = await fs.readFile(
    new URL('../../../data/demo/full-300-properties-19-tables.sql', import.meta.url),
    'utf8',
  );
  const tables = [...new Set([...sql.matchAll(/insert into ([a-z_]+)/gi)].map((m) => m[1]))];
  if (tables.length !== 19) throw new Error('EXPECTED_19_TABLES');
  client = new Client({ connectionString: target.toString() });
  await client.connect();
  await client.query(sql);
  const counts = {};
  for (const table of tables) {
    // Names originate only from the fixed fixture file, and are restricted SQL identifiers.
    if (!/^[a-z_]+$/.test(table)) throw new Error('INVALID_FIXTURE_TABLE');
    const result = await client.query(`SELECT count(*)::int AS count FROM ${table}`);
    counts[table] = result.rows[0].count;
  }
  const properties = await client.query(
    "SELECT count(*)::int AS total, count(*) FILTER (WHERE country='India')::int AS india, count(*) FILTER (WHERE country<>'India')::int AS international FROM properties WHERE id::text LIKE 'd1000000-0000-4000-8000-%'",
  );
  console.log(
    JSON.stringify({ localOnly: true, demoProperties: properties.rows[0], tableRowCounts: counts }),
  );
} catch (error) {
  console.error('Local fixture load failed; code:', error?.code ?? 'LOCAL_SETUP_ERROR');
  process.exitCode = 1;
} finally {
  await client?.end();
}
