import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { config } from 'dotenv';
import { sql } from 'drizzle-orm';
import { NestFactory } from '@nestjs/core';
import { ReadinessResponseSchema } from '@luxora/contracts';
import { AppModule } from '../dist/app.module.js';
import { configureApplication } from '../dist/application.js';
import { ApiConfig, parseApiEnvironment } from '../dist/config/config.module.js';
import { DatabaseService } from '../dist/db/database.service.js';

test('real local Drizzle transactions commit, roll back atomically and enforce statement timeout', async (t) => {
  config({ path: ['.env.local', '.env'], quiet: true });
  // Require an explicitly local existing config; never replace hosted flags to make them pass.
  assert.equal(process.env.APP_ENV, 'local', 'Local APP_ENV is required');
  assert.equal(process.env.NODE_ENV, 'development', 'Development NODE_ENV is required');
  assert.ok(process.env.DATABASE_URL, 'Local DATABASE_URL is required');
  const env = parseApiEnvironment({ ...process.env, DB_POOL_MAX: 1, DB_STATEMENT_TIMEOUT_MS: 500 });
  const service = new DatabaseService(new ApiConfig(env));
  t.after(() => service.onModuleDestroy());
  assert.equal(await service.isReady(), true);
  // This table is connection-local and disappears at shutdown. No application records change.
  await service.db.execute(sql`CREATE TEMP TABLE step5_transaction_probe (value integer UNIQUE)`);
  await assert.rejects(
    service.transaction(async (tx) => {
      await tx.execute(sql`INSERT INTO step5_transaction_probe VALUES (1)`);
      throw new Error('rollback probe');
    }),
    /rollback probe/,
  );
  let result = await service.db.execute(
    sql`SELECT count(*)::integer AS total FROM step5_transaction_probe`,
  );
  assert.equal(result.rows[0].total, 0);
  await service.transaction(async (tx) => {
    await tx.execute(sql`INSERT INTO step5_transaction_probe VALUES (1)`);
  });
  await assert.rejects(
    service.transaction(async (tx) => {
      await tx.execute(sql`INSERT INTO step5_transaction_probe VALUES (2)`);
      await tx.execute(sql`INSERT INTO step5_transaction_probe VALUES (1)`);
    }),
    (error) => error.cause?.code === '23505',
  );
  result = await service.db.execute(
    sql`SELECT count(*)::integer AS total FROM step5_transaction_probe`,
  );
  assert.equal(result.rows[0].total, 1);
  await assert.rejects(
    service.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_sleep(1)`);
    }),
    (error) => error.cause?.code === '57014',
  );
  assert.equal(await service.isReady(), true, 'Failed transactions release a usable connection');
  const app = await NestFactory.create(AppModule.register(env), {
    bodyParser: false,
    logger: false,
  });
  t.after(() => app.close());
  configureApplication(app);
  await app.listen(0, '127.0.0.1');
  const response = await fetch(
    `http://127.0.0.1:${app.getHttpServer().address().port}/api/v1/health/ready`,
  );
  assert.equal(response.status, 200);
  ReadinessResponseSchema.parse(await response.json());
});

test('database absence fails closed without breaking liveness startup', async () => {
  const service = new DatabaseService(new ApiConfig(parseApiEnvironment({})));
  assert.equal(await service.isReady(), false);
  assert.throws(
    () => service.db,
    (error) => error.code === 'DEPENDENCY_UNAVAILABLE',
  );
  await service.onModuleDestroy();
});
