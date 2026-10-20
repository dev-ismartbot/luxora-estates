import 'reflect-metadata';
import { URLSearchParams } from 'node:url';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config } from 'dotenv';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Global, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ApiConfigModule, parseApiEnvironment } from '../dist/config/config.module.js';
import { DatabaseService } from '../dist/db/database.service.js';
import * as schema from '../dist/db/schema.js';
import { AuthService } from '../dist/auth/auth.service.js';
import { AuthController } from '../dist/auth/auth.controller.js';
import { AuthCookies } from '../dist/auth/cookies.js';
import { AuthRateGuard } from '../dist/auth/auth-rate.guard.js';
import { OAuthService } from '../dist/auth/oauth.service.js';
import { OAuthClient } from '../dist/auth/oauth-client.js';
import { AccessTokenVerifier } from '../dist/security/authorization.js';
import { HttpFoundationModule } from '../dist/http/http.module.js';
import { configureApplication } from '../dist/application.js';
import { UsersModule } from '../dist/users/users.module.js';
import { MediaModule } from '../dist/media/media.module.js';
import { PropertiesModule } from '../dist/properties/properties.module.js';
import { FavoritesModule } from '../dist/favorites/favorites.module.js';
import { SubscriptionModule } from '../dist/subscription/subscription.module.js';
import { PublicFormsModule } from '../dist/public-forms/public-forms.module.js';
import { ChatModule } from '../dist/chat/chat.module.js';

export async function startAuthFixture(
  port = 0,
  frontendURL = 'http://localhost:3000',
  overrides = {},
) {
  config({ path: ['.env.local', '.env'], quiet: true });
  if (
    process.env.APP_ENV !== 'local' ||
    process.env.NODE_ENV !== 'development' ||
    !process.env.DATABASE_URL
  )
    throw new Error('Explicit local/development database config required');
  const mediaDirectory = await mkdtemp(join(tmpdir(), 'luxora-media-test-'));
  const settings = parseApiEnvironment({
    ...process.env,
    ...overrides,
    AUTH_ENABLED: true,
    JWT_SECRET: randomBytes(48).toString('base64url'),
    AUTH_RATE_LIMIT: 1000,
    FRONTEND_URL: frontendURL,
    RATE_LIMIT_MAX_REQUESTS: 1000,
    USD_TO_INR: '83',
    EUR_TO_INR: '90',
    GBP_TO_INR: '105',
    AED_TO_INR: '22.6',
    MEDIA_STORAGE_DRIVER: 'local',
    MEDIA_LOCAL_DIRECTORY: mediaDirectory,
  });
  const namespace = `auth_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new Pool({ connectionString: settings.DATABASE_URL });
  let pool, app;
  const logs = [];
  async function close() {
    await app?.close();
    await pool?.end();
    // Identifier is generated above, never supplied by an environment or caller.
    if (!/^auth_test_[a-f0-9]{32}$/.test(namespace)) throw new Error('Unexpected test namespace');
    await admin.query(`DROP SCHEMA IF EXISTS "${namespace}" CASCADE`);
    await admin.end();
    await rm(mediaDirectory, { recursive: true, force: true });
  }
  try {
    await admin.query(`CREATE SCHEMA "${namespace}"`);
    for (const table of [
      'users',
      'refresh_sessions',
      'auth_flows',
      'oauth_identities',
      'property_media',
      'subscription_plans',
      'payment_orders',
      'verified_payment_events',
      'properties',
      'favorites',
      'property_edit_requests',
      'property_deletion_requests',
      'system_settings',
      'entitlement_history',
      'enquiries',
      'appointments',
      'newsletter_subscriptions',
      'public_form_idempotency',
      'chat_filter_state',
    ])
      await admin.query(
        `CREATE TABLE "${namespace}"."${table}" (LIKE public."${table}" INCLUDING ALL)`,
      );
    for (const table of ['refresh_sessions', 'oauth_identities'])
      await admin.query(
        `ALTER TABLE "${namespace}"."${table}" ADD FOREIGN KEY (user_id) REFERENCES "${namespace}".users(id)`,
      );
    await admin.query(
      `ALTER TABLE "${namespace}".property_media ADD FOREIGN KEY (owner_id) REFERENCES "${namespace}".users(id)`,
    );
    await admin.query(
      `ALTER TABLE "${namespace}".properties ADD FOREIGN KEY (owner_id) REFERENCES "${namespace}".users(id)`,
    );
    await admin.query(
      `ALTER TABLE "${namespace}".favorites ADD FOREIGN KEY (user_id) REFERENCES "${namespace}".users(id), ADD FOREIGN KEY (property_id) REFERENCES "${namespace}".properties(id)`,
    );
    await admin.query(
      `ALTER TABLE "${namespace}".chat_filter_state ADD FOREIGN KEY (user_id) REFERENCES "${namespace}".users(id)`,
    );
    await admin.query(
      `ALTER TABLE "${namespace}".property_media ADD FOREIGN KEY (property_id) REFERENCES "${namespace}".properties(id)`,
    );
    await admin.query(
      `ALTER TABLE "${namespace}".property_edit_requests ADD FOREIGN KEY (requester_id) REFERENCES "${namespace}".users(id), ADD FOREIGN KEY (property_id) REFERENCES "${namespace}".properties(id)`,
    );
    await admin.query(
      `ALTER TABLE "${namespace}".property_deletion_requests ADD FOREIGN KEY (requester_id) REFERENCES "${namespace}".users(id), ADD FOREIGN KEY (property_id) REFERENCES "${namespace}".properties(id)`,
    );
    pool = new Pool({
      connectionString: settings.DATABASE_URL,
      options: `-c search_path=${namespace}`,
      max: 8,
    });
    const db = drizzle(pool, { schema });
    class TestDatabaseModule {}
    Global()(TestDatabaseModule);
    Module({
      providers: [
        {
          provide: DatabaseService,
          useValue: { db, transaction: (work) => db.transaction(work), isReady: async () => true },
        },
      ],
      exports: [DatabaseService],
    })(TestDatabaseModule);
    const identity = {
      provider: 'google',
      subject: 'test-subject',
      email: 'oauth@example.com',
      name: 'OAuth User',
    };
    class TestAuthModule {}
    Module({
      controllers: [AuthController],
      providers: [
        AuthService,
        AuthCookies,
        AuthRateGuard,
        OAuthService,
        {
          provide: OAuthClient,
          useValue: {
            settings: () => ({
              clientId: 'test-client',
              clientSecret: 'test-only',
              callback: 'http://localhost:4000/api/v1/auth/google/callback',
            }),
            authorizationUrl: (provider, state, verifier, nonce) =>
              `https://provider.invalid/authorize?${new URLSearchParams({ provider, state, code_challenge: verifier, nonce })}`,
            exchange: async (provider, code) => {
              if (code !== 'valid') throw new Error('provider failure');
              return { ...identity, provider };
            },
          },
        },
      ],
      exports: [AuthService],
    })(TestAuthModule);
    class TestApp {}
    Module({
      imports: [
        ApiConfigModule.register(settings),
        TestDatabaseModule,
        TestAuthModule,
        UsersModule,
        MediaModule,
        PropertiesModule,
        FavoritesModule,
        SubscriptionModule,
        PublicFormsModule,
        ChatModule,
        HttpFoundationModule.register({
          imports: [TestAuthModule],
          tokenVerifier: { provide: AccessTokenVerifier, useExisting: AuthService },
          logSink: (entry) => logs.push(entry),
        }),
      ],
    })(TestApp);
    app = await NestFactory.create(TestApp, { bodyParser: false, logger: false });
    configureApplication(app, { shutdownHooks: false });
    await app.listen(port, '127.0.0.1');
    return {
      base: `http://localhost:${app.getHttpServer().address().port}/api/v1`,
      close,
      db,
      pool,
      settings,
      mediaDirectory,
      identity,
      logs,
      app,
    };
  } catch (error) {
    await close();
    throw error;
  }
}
