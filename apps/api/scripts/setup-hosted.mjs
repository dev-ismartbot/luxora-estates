// Deliberately does not load local .env files or run during application startup.
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import { hostedTarget } from './hosted-target.mjs';

let pool;
try {
  const mode = process.argv[2];
  if (!['verify', 'migrate', 'first-admin'].includes(mode))
    throw new Error('Choose verify, migrate or first-admin.');
  const target = hostedTarget(process.env);
  if (mode !== 'verify' && process.env.RELEASE_CONFIRM !== `${mode}:${target.ref}`) {
    throw new Error(
      'Set RELEASE_CONFIRM to the operation followed by a colon and the intended project reference.',
    );
  }
  if (mode === 'migrate' && process.env.RELEASE_BACKUP_CONFIRMED !== target.ref) {
    throw new Error(
      'Verify backup/recovery readiness, then set RELEASE_BACKUP_CONFIRMED to the project reference.',
    );
  }
  const ssl = {
    rejectUnauthorized: true,
    ...(process.env.DB_TLS_CA_FILE ? { ca: readFileSync(process.env.DB_TLS_CA_FILE, 'utf8') } : {}),
  };
  pool = new Pool({
    connectionString: target.connectionString,
    ssl,
    max: 1,
    connectionTimeoutMillis: 15000,
    statement_timeout: 120000,
  });
  const client = await pool.connect();
  try {
    const identity = await client.query('select current_database() as name');
    if (identity.rows[0]?.name !== 'postgres') throw new Error('Unexpected connected database.');
    await client.query('select pg_advisory_lock(20842020)');
    try {
      if (mode === 'migrate') {
        await migrate(drizzle(client), {
          migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)),
        });
        console.log('Hosted migrations applied; existing migration history retained.');
      } else if (mode === 'first-admin') {
        const email = process.env.RELEASE_ADMIN_EMAIL?.trim().toLowerCase();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          throw new Error('Set RELEASE_ADMIN_EMAIL to the registered individual account email.');
        await client.query('BEGIN');
        try {
          const admins = await client.query(
            "select id from users where role = 'admin' and deleted_at is null",
          );
          if (admins.rowCount)
            throw new Error('An active admin already exists; first-admin setup refused.');
          const result = await client.query(
            "update users set role = 'admin' where lower(email) = $1 and role = 'individual' and deleted_at is null returning id",
            [email],
          );
          if (result.rowCount !== 1)
            throw new Error('Expected exactly one active registered individual account.');
          await client.query(
            'update refresh_sessions set revoked_at = now() where user_id = $1 and revoked_at is null',
            [result.rows[0].id],
          );
          await client.query('COMMIT');
          console.log('First administrator configured. Sign out and sign in again.');
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        }
      }
      const tables = await client.query(
        "select count(*)::int as count from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'",
      );
      const journal = await client.query(
        "select to_regclass('drizzle.__drizzle_migrations') is not null as present",
      );
      console.log(
        JSON.stringify({
          projectRef: target.ref,
          databaseConnected: true,
          publicTableCount: tables.rows[0].count,
          migrationHistoryPresent: journal.rows[0].present,
        }),
      );
    } finally {
      await client.query('select pg_advisory_unlock(20842020)');
    }
  } finally {
    client.release();
  }
} catch (error) {
  // Never print driver messages, connection strings, emails or credentials.
  if (error?.code) {
    const safeCode =
      typeof error.code === 'string' && /^[A-Z0-9_]{2,64}$/.test(error.code)
        ? error.code
        : 'UNKNOWN';
    console.error(`Hosted setup failed. Database error code: ${safeCode}.`);
  } else console.error(error instanceof Error ? error.message : 'Hosted setup failed.');
  process.exitCode = 1;
} finally {
  await pool?.end();
}
