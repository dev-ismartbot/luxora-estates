import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';
import * as schema from './schema.js';

export type Database = NodePgDatabase<typeof schema>;
export type DatabaseTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool?: Pool;
  private readonly database?: Database;

  constructor(@Inject(ApiConfig) config: ApiConfig) {
    const env = config.values;
    if (!env.DATABASE_URL) return;
    // Pool connections are lazy: startup/liveness never contacts a database or applies migrations.
    this.pool = new Pool({
      connectionString: env.DATABASE_URL,
      max: env.DB_POOL_MAX,
      connectionTimeoutMillis: env.DB_CONNECT_TIMEOUT_MS,
      idleTimeoutMillis: 30_000,
      statement_timeout: env.DB_STATEMENT_TIMEOUT_MS,
      application_name: 'luxora-api',
    });
    // Handle idle connection failures without printing the error or connection string.
    this.pool.on('error', () => process.stderr.write('{"event":"database_error"}\n'));
    this.database = drizzle(this.pool, { schema });
  }

  get db(): Database {
    if (!this.database) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return this.database;
  }

  transaction<T>(work: (transaction: DatabaseTransaction) => Promise<T>): Promise<T> {
    // Do not retry callbacks automatically: external side effects may not be replay-safe.
    return this.db.transaction(work);
  }

  async isReady(): Promise<boolean> {
    if (!this.pool) return false;
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool?.end();
  }
}
