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
      'organizations',
      'organization_memberships',
      'organization_offices',
      'developments',
      'buildings',
      'unit_types',
      'real_assets',
      'listing_drafts',
      'listing_revisions',
      'listing_status_events',
      'media_assets',
      'audit_events',
      'rate_limit_buckets',
      'location_cities',
      'location_aliases',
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
    const newTables = [
      'organizations',
      'organization_memberships',
      'organization_offices',
      'developments',
      'buildings',
      'unit_types',
      'real_assets',
      'listing_drafts',
      'listing_revisions',
      'listing_status_events',
      'media_assets',
      'audit_events',
    ];
    const foreignKeys = await admin.query(
      `SELECT c.conrelid::regclass::text AS source,pg_get_constraintdef(c.oid) AS definition FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE c.contype='f' AND n.nspname='public' AND t.relname=ANY($1::text[])`,
      [newTables],
    );
    for (const row of foreignKeys.rows) {
      const source = row.source.replace(/^public\./, '').replaceAll('"', '');
      if (!newTables.includes(source)) throw new Error('Unexpected fixture table');
      const definition = row.definition.replace(
        /REFERENCES (?:public\.)?([a-z_]+)\(/g,
        `REFERENCES "${namespace}".$1(`,
      );
      await admin.query(`ALTER TABLE "${namespace}"."${source}" ADD ${definition}`);
    }
    for (const table of ['listing_revisions', 'listing_status_events', 'audit_events'])
      await admin.query(
        `CREATE TRIGGER fixture_immutable BEFORE UPDATE OR DELETE ON "${namespace}"."${table}" FOR EACH ROW EXECUTE FUNCTION public.luxora_immutable_event()`,
      );
    for (const table of ['real_assets', 'properties'])
      await admin.query(
        `CREATE TRIGGER fixture_scope BEFORE INSERT OR UPDATE ON "${namespace}"."${table}" FOR EACH ROW EXECUTE FUNCTION public.luxora_inventory_scope_guard()`,
      );
    pool = new Pool({
      connectionString: settings.DATABASE_URL,
      options: `-c search_path=${namespace}`,
      max: 8,
    });
    const db = drizzle(pool, { schema });
    await pool.query(
      'ALTER TABLE properties ADD FOREIGN KEY (city_id) REFERENCES location_cities(id)',
    );
    await pool.query(
      'ALTER TABLE location_aliases ADD FOREIGN KEY (city_id) REFERENCES location_cities(id)',
    );
    // Small, real reference-place fixture; never copies or mutates application inventory.
    await pool.query(`INSERT INTO location_cities(id,geonames_id,name,region,region_code,country,country_code,latitude,longitude,population) VALUES
      ('10000000-0000-4000-8000-000000000001',1277333,'Bengaluru','Karnataka','19','India','IN',12.97194,77.59369,8495492),
      ('10000000-0000-4000-8000-000000000002',1273874,'Kochi','Kerala','13','India','IN',9.93123,76.26730,604696),
      ('10000000-0000-4000-8000-000000000003',2988507,'Paris','Ile-de-France','11','France','FR',48.85341,2.34880,2138551),
      ('10000000-0000-4000-8000-000000000004',4717560,'Paris','Texas','TX','United States','US',33.66094,-95.55551,24782),
      ('10000000-0000-4000-8000-000000000005',5746545,'Portland','Oregon','OR','United States','US',45.52345,-122.67621,652503),
      ('10000000-0000-4000-8000-000000000006',4975802,'Portland','Maine','ME','United States','US',43.66147,-70.25533,68408)`);
    await pool.query(`INSERT INTO location_aliases(city_id,normalized_name)
      SELECT id,lower(name) FROM location_cities;
      INSERT INTO location_aliases(city_id,normalized_name) VALUES ('10000000-0000-4000-8000-000000000001','bangalore')`);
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
