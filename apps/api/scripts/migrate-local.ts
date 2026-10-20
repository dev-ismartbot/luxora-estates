import { config } from 'dotenv';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { fileURLToPath } from 'node:url';

config({ path: ['.env.local', '.env'], quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required for local migration');

let parsedUrl: URL;
try {
  parsedUrl = new URL(databaseUrl);
} catch {
  throw new Error('DATABASE_URL must be a valid PostgreSQL URL');
}

if (
  process.env.APP_ENV !== 'local' ||
  process.env.NODE_ENV !== 'development' ||
  !['postgres:', 'postgresql:'].includes(parsedUrl.protocol) ||
  !['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname) ||
  parsedUrl.pathname !== '/luxora_estates_local' ||
  Boolean(parsedUrl.search || parsedUrl.hash)
) {
  throw new Error(
    'Local migration requires APP_ENV=local, NODE_ENV=development and localhost/luxora_estates_local',
  );
}

const pool = new Pool({ connectionString: databaseUrl });
try {
  const identity = await pool.query<{ name: string }>('select current_database() as name');
  if (identity.rows[0]?.name !== 'luxora_estates_local') {
    throw new Error('Connected database is not luxora_estates_local');
  }
  await migrate(drizzle(pool), {
    migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)),
  });
  process.stdout.write('Local migrations applied to luxora_estates_local.\n');
} catch (error) {
  const code =
    error instanceof Error && 'code' in error && typeof error.code === 'string'
      ? error.code
      : 'unknown';
  process.stderr.write(
    `Local migration failed (PostgreSQL code: ${code}); inspect local PostgreSQL credentials and availability.\n`,
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
