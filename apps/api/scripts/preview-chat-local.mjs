// Local QA only. All records live in the disposable schema owned by startAuthFixture.
import { randomUUID } from 'node:crypto';
import { startAuthFixture } from '../test/auth-fixture.mjs';
import { users, properties } from '../dist/db/schema.js';
import { ChatProvider } from '../dist/chat/chat.provider.js';
import { config } from 'dotenv';
import { Pool } from 'pg';
import { ApiEnvironmentSchema } from '@luxora/contracts';
const port = Number(process.env.CHAT_PREVIEW_PORT ?? 14001);
const frontend = process.env.CHAT_PREVIEW_FRONTEND ?? 'http://localhost:13001';
if (!['localhost', '127.0.0.1'].includes(new URL(frontend).hostname))
  throw new Error('Local preview origin required');
let fixture;
async function cleanupOrphans() {
  config({ path: ['.env.local', '.env'], quiet: true });
  const settings = ApiEnvironmentSchema.safeParse(process.env);
  if (
    !settings.success ||
    settings.data.APP_ENV !== 'local' ||
    settings.data.NODE_ENV !== 'development' ||
    !settings.data.DATABASE_URL
  )
    throw new Error('Local database required');
  const pool = new Pool({ connectionString: settings.data.DATABASE_URL });
  let removed = 0;
  try {
    const { rows } = await pool.query(
      "select nspname from pg_namespace where nspname like 'auth_test_%'",
    );
    for (const { nspname } of rows) {
      if (!/^auth_test_[a-f0-9]{32}$/.test(nspname)) continue;
      const tables = await pool.query(
        "select count(*)::int as count from information_schema.tables where table_schema=$1 and table_name in ('users','properties')",
        [nspname],
      );
      if (tables.rows[0].count !== 2) continue;
      const signature = await pool.query(
        `select count(*)::int as total, count(*) filter (where company=$1 and email like '%@example.test')::int as matching from "${nspname}".users`,
        ['QA fixtures — synthetic inventory'],
      );
      const homes = await pool.query(
        `select count(*)::int as total,count(*) filter (where title in ('QA Courtyard Villa','QA Terrace Residence','QA City Apartment'))::int as matching from "${nspname}".properties`,
      );
      if (
        signature.rows[0].total === 1 &&
        signature.rows[0].matching === 1 &&
        homes.rows[0].total === 3 &&
        homes.rows[0].matching === 3
      ) {
        await pool.query(`DROP SCHEMA "${nspname}" CASCADE`);
        removed++;
      }
    }
    console.log(`Removed ${removed} disposable chat QA schema(s).`);
  } finally {
    await pool.end();
  }
}
async function close() {
  await fixture?.close();
  process.exit(0);
}
try {
  if (process.argv.includes('--cleanup-orphans')) {
    await cleanupOrphans();
    process.exit(0);
  }
  fixture = await startAuthFixture(port, frontend, {
    CHAT_VISITOR_RATE_LIMIT: 100,
    CHAT_IP_RATE_LIMIT: 200,
  });
  const owner = randomUUID();
  await fixture.db.insert(users).values({
    id: owner,
    name: 'Preview Builder',
    company: 'QA fixtures — synthetic inventory',
    email: `${owner}@example.test`,
    role: 'builder',
    phone: '+919876543210',
  });
  for (const [title, type, city, price, features] of [
    ['QA Courtyard Villa', 'Villa', 'Hyderabad', '24000000', ['Pool', 'Garden']],
    ['QA Terrace Residence', 'Villa', 'Hyderabad', '28000000', ['Pool', 'Gym']],
    ['QA City Apartment', 'Apartment', 'Bengaluru', '9500000', ['Gym', 'Parking']],
  ])
    await fixture.db.insert(properties).values({
      id: randomUUID(),
      ownerId: owner,
      title,
      description: 'Synthetic local QA inventory. Not a real offer.',
      propertyType: type,
      listingType: 'sale',
      status: 'available',
      street: 'QA Test Road',
      city,
      country: 'India',
      zip: '500001',
      bedrooms: 3,
      bathrooms: 3,
      priceMode: 'fixed',
      priceCurrency: 'INR',
      priceAmount: price,
      features,
    });
  const model = fixture.app.get(ChatProvider);
  model.configured = () => false; // Real inference remains explicitly deferred.
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (value) => {
    if (String(value).trim() === 'stop') void close();
  });
  process.stdin.resume();
  console.log(
    `Disposable chat QA API listening on ${port}; synthetic inventory, no inference provider.`,
  );
} catch {
  await fixture?.close();
  console.error('Local chat preview could not start. Check local database and port configuration.');
  process.exitCode = 1;
}
