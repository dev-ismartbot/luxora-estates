import { config } from 'dotenv';
import { Client } from 'pg';

config({ path: ['.env.local', '.env'], quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required');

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
  parsedUrl.pathname !== '/luxora_estates_local'
) {
  throw new Error('Verification is restricted to localhost/luxora_estates_local');
}

const client = new Client({ connectionString: databaseUrl });
try {
  await client.connect();
  const database = await client.query<{ name: string }>('select current_database() as name');
  if (database.rows[0]?.name !== 'luxora_estates_local') throw new Error('Unexpected database');

  const tables = await client.query<{ table_name: string }>(
    "select table_name from information_schema.tables where table_schema = 'public' and table_name = any($1) order by table_name",
    [['users', 'properties', 'property_media', 'favorites', 'refresh_sessions']],
  );
  const constraints = await client.query<{ constraint_type: string; total: number }>(
    "select constraint_type, count(*)::integer as total from information_schema.table_constraints where table_schema = 'public' and table_name = any($1) group by constraint_type order by constraint_type",
    [['users', 'properties', 'property_media', 'favorites', 'refresh_sessions']],
  );
  const journal = await client.query<{ total: number }>(
    'select count(*)::integer as total from drizzle.__drizzle_migrations',
  );
  const columns = await client.query<{
    table_name: string;
    column_name: string;
    is_nullable: string;
  }>(
    "select table_name, column_name, is_nullable from information_schema.columns where table_schema = 'public' and (table_name = 'refresh_sessions' or (table_name in ('users', 'properties') and column_name = 'deleted_at'))",
  );
  const indexes = await client.query<{ indexname: string }>(
    "select indexname from pg_indexes where schemaname = 'public' and tablename = 'refresh_sessions'",
  );
  const sessionForeignKey = await client.query<{ confdeltype: string; confupdtype: string }>(
    "select confdeltype, confupdtype from pg_constraint where conname = 'refresh_sessions_user_id_users_id_fk'",
  );
  const names = tables.rows.map((row) => row.table_name);
  const sessionColumns = columns.rows.filter((row) => row.table_name === 'refresh_sessions');
  if (
    names.join(',') !== 'favorites,properties,property_media,refresh_sessions,users' ||
    journal.rows[0]?.total !== 3 ||
    columns.rows.find((row) => row.table_name === 'users' && row.column_name === 'deleted_at')
      ?.is_nullable !== 'YES' ||
    columns.rows.find((row) => row.table_name === 'properties' && row.column_name === 'deleted_at')
      ?.is_nullable !== 'YES' ||
    sessionColumns
      .map((row) => row.column_name)
      .sort()
      .join(',') !== 'created_at,expires_at,revoked_at,token_hash,user_id' ||
    sessionColumns.find((row) => row.column_name === 'revoked_at')?.is_nullable !== 'YES' ||
    sessionColumns.some((row) => row.column_name !== 'revoked_at' && row.is_nullable !== 'NO') ||
    !indexes.rows.some((row) => row.indexname === 'refresh_sessions_user_id_idx') ||
    !indexes.rows.some((row) => row.indexname === 'refresh_sessions_pkey') ||
    sessionForeignKey.rows[0]?.confdeltype !== 'a' ||
    sessionForeignKey.rows[0]?.confupdtype !== 'a'
  ) {
    throw new Error('Schema or migration journal is incomplete');
  }
  process.stdout.write(
    `Local schema verified: ${names.join(', ')}; constraints ${JSON.stringify(constraints.rows)}; migrations ${journal.rows[0].total}.\n`,
  );
} catch (error) {
  const code =
    error instanceof Error && 'code' in error && typeof error.code === 'string'
      ? error.code
      : 'unknown';
  process.stderr.write(`Local verification failed (code: ${code}).\n`);
  process.exitCode = 1;
} finally {
  await client.end();
}
