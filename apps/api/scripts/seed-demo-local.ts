import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { isAbsolute, resolve, sep } from 'node:path';
import { config } from 'dotenv';
import { Client } from 'pg';

config({ path: ['.env.local', '.env'], quiet: true });

const exportOnly = process.argv.includes('--export-sql');
const exportedStatements: string[] = [];
const literal = (value: unknown): string => {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value !== 'string') throw new Error('Unsupported fixture SQL parameter');
  return "'" + value.replace(/'/g, "''") + "'";
};
const databaseUrl = exportOnly
  ? 'postgresql://localhost/luxora_estates_local'
  : process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required');
let parsed: URL;
try {
  parsed = new URL(databaseUrl);
} catch {
  throw new Error('DATABASE_URL must be a valid PostgreSQL URL');
}
if (
  !exportOnly &&
  (process.env.APP_ENV !== 'local' ||
    process.env.NODE_ENV !== 'development' ||
    process.env.MEDIA_STORAGE_DRIVER !== 'local' ||
    !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) ||
    parsed.pathname !== '/luxora_estates_local' ||
    Boolean(parsed.search || parsed.hash))
)
  throw new Error('Demo seeding is restricted to local/development localhost/luxora_estates_local');

const requiredTables = [
  'users',
  'refresh_sessions',
  'oauth_identities',
  'auth_flows',
  'properties',
  'property_media',
  'property_edit_requests',
  'property_deletion_requests',
  'subscription_plans',
  'payment_orders',
  'verified_payment_events',
  'entitlement_history',
  'system_settings',
  'favorites',
  'enquiries',
  'appointments',
  'newsletter_subscriptions',
  'public_form_idempotency',
  'chat_filter_state',
];
const ids = {
  users: {
    admin: 'd0000000-0000-4000-8000-000000000001',
    builderOne: 'd0000000-0000-4000-8000-000000000002',
    builderTwo: 'd0000000-0000-4000-8000-000000000003',
    individual: 'd0000000-0000-4000-8000-000000000004',
  },
  properties: Array.from(
    { length: 6 },
    (_, index) => `d1000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  ),
  media: Array.from(
    { length: 8 },
    (_, index) => `d2000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  ),
  plan: 'd3000000-0000-4000-8000-000000000001',
  order: 'd4000000-0000-4000-8000-000000000001',
  event: 'd5000000-0000-4000-8000-000000000001',
  conversation: 'd6000000-0000-4000-8000-000000000001',
};
const now = new Date();
const createdAt = now.toISOString();
const image = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9k=',
  'base64',
);

const ownerForProperty = [
  ids.users.builderOne,
  ids.users.builderOne,
  ids.users.builderTwo,
  ids.users.builderTwo,
  ids.users.builderOne,
  ids.users.builderTwo,
];
const propertyRows = [
  {
    title: 'The Banyan House',
    propertyType: 'Villa',
    status: 'available',
    street: '18 Riverside Walk',
    city: 'Bengaluru',
    country: 'India',
    zip: '560001',
    latitude: '12.971600',
    longitude: '77.594600',
    bedrooms: 4,
    bathrooms: 4,
    amount: '24500000.00',
    currency: 'INR',
    features: ['Garden', 'Terrace', 'Study'],
  },
  {
    title: 'The Courtyard Residence',
    propertyType: 'Apartment',
    status: 'available',
    street: '7 Marine Drive',
    city: 'Kochi',
    country: 'India',
    zip: '682011',
    latitude: '9.967000',
    longitude: '76.242000',
    bedrooms: 3,
    bathrooms: 3,
    amount: '350000.00',
    currency: 'USD',
    features: ['Waterfront', 'Balcony', 'Concierge'],
  },
  {
    title: 'Palm House Penthouse',
    propertyType: 'Penthouse',
    status: 'available',
    street: 'Palm Jumeirah Crescent',
    city: 'Dubai',
    country: 'United Arab Emirates',
    zip: '00000',
    latitude: '25.112400',
    longitude: '55.139000',
    bedrooms: 4,
    bathrooms: 5,
    amount: '2750000.00',
    currency: 'AED',
    features: ['Sea view', 'Private lift', 'Pool'],
  },
  {
    title: 'Garden House',
    propertyType: 'Villa',
    status: 'pending',
    street: '4 Hill View Road',
    city: 'Hyderabad',
    country: 'India',
    zip: '500001',
    latitude: '17.385000',
    longitude: '78.486700',
    bedrooms: 4,
    bathrooms: 3,
    amount: '18000000.00',
    currency: 'INR',
    features: ['Garden', 'Courtyard'],
  },
  {
    title: 'The Meridian Apartment',
    propertyType: 'Apartment',
    status: 'deletion_pending',
    street: '42 Queens Road',
    city: 'Mumbai',
    country: 'India',
    zip: '400001',
    latitude: '18.938800',
    longitude: '72.835400',
    bedrooms: 3,
    bathrooms: 2,
    amount: '32000000.00',
    currency: 'INR',
    features: ['Balcony', 'Gym'],
  },
  {
    title: 'Courtyard Townhome',
    propertyType: 'Townhouse',
    status: 'available',
    street: '6 Park Street',
    city: 'Pune',
    country: 'India',
    zip: '411001',
    latitude: '18.520400',
    longitude: '73.856700',
    bedrooms: 3,
    bathrooms: 3,
    amount: '16500000.00',
    currency: 'INR',
    features: ['Courtyard', 'Solar'],
    deleted: true,
  },
];

const mediaDirectory = process.env.MEDIA_LOCAL_DIRECTORY ?? '.local-media';
if (isAbsolute(mediaDirectory)) throw new Error('Local demo media directory must stay in apps/api');
const resolvedMediaRoot = resolve(process.cwd(), mediaDirectory);
if (!resolvedMediaRoot.startsWith(`${process.cwd()}${sep}`))
  throw new Error('Local demo media directory must stay in apps/api');

const client = new Client({
  connectionString: databaseUrl,
  application_name: 'luxora-local-demo-seed',
});
const fileEntries = [
  ...ids.media
    .slice(0, 6)
    .map((mediaId, index) => ({ ownerId: ownerForProperty[index]!, mediaId })),
  { ownerId: ids.users.builderOne, mediaId: ids.media[6]! },
  { ownerId: ids.users.builderTwo, mediaId: ids.media[7]! },
];
try {
  if (!exportOnly) {
    await client.connect();
    const database = await client.query<{ name: string }>('select current_database() as name');
    if (database.rows[0]?.name !== 'luxora_estates_local')
      throw new Error('Unexpected local database');
    const tableRows = await client.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name",
    );
    const existingTables = tableRows.rows.map((row) => row.table_name);
    if (requiredTables.some((table) => !existingTables.includes(table)))
      throw new Error(
        'The local schema is incomplete; demo seeding stopped without database writes',
      );

    for (const file of fileEntries) {
      const directory = resolve(resolvedMediaRoot, file.ownerId);
      if (!directory.startsWith(`${resolvedMediaRoot}${sep}`))
        throw new Error('Unsafe local media path');
      await mkdir(directory, { recursive: true });
      const path = resolve(directory, `${file.mediaId}.jpg`);
      if (!path.startsWith(`${resolvedMediaRoot}${sep}`))
        throw new Error('Unsafe local media path');
      try {
        await writeFile(path, image, { flag: 'wx' });
      } catch (error) {
        if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'EEXIST')
          throw error;
      }
    }

    await client.query('begin');
  }
  const inserted: string[] = [];
  const exec = async (table: string, statement: string, values: unknown[]) => {
    if (exportOnly) {
      exportedStatements.push(
        statement.replace(/\$(\d+)/g, (_, index: string) => literal(values[Number(index) - 1])) +
          ';',
      );
      return;
    }
    const result = await client.query(statement, values);
    if ((result.rowCount ?? 0) > 0) inserted.push(table);
  };

  await exec(
    'users',
    `insert into users (id,name,email,password_hash,role,phone,bio,company,specializations,created_at)
     values ($1,'Demo Administrator','demo-admin@example.test',null,'admin',null,'Local fixture account.',null,'[]'::jsonb,$2),
            ($3,'Aarav Menon','demo-builder-one@example.test',null,'builder','+919800000001','A local sample builder profile.','Banyan House Studio','["Residential design"]'::jsonb,$2),
            ($4,'Mira Nair','demo-builder-two@example.test',null,'builder','+919800000002','A local sample builder profile.','Courtyard & Co.','["Urban homes"]'::jsonb,$2),
            ($5,'Demo Home Seeker','demo-individual@example.test',null,'individual',null,'Local fixture account.',null,'[]'::jsonb,$2)
     on conflict (id) do nothing`,
    [ids.users.admin, createdAt, ids.users.builderOne, ids.users.builderTwo, ids.users.individual],
  );

  for (let index = 0; index < propertyRows.length; index++) {
    const item = propertyRows[index]!;
    const id = ids.properties[index]!;
    const timestamp = new Date(now.getTime() - index * 86_400_000).toISOString();
    await exec(
      'properties',
      `insert into properties (id,owner_id,title,description,property_type,listing_type,status,street,city,country,zip,latitude,longitude,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,created_at,updated_at,deleted_at)
       values ($1,$2,$3,$4,$5,'sale',$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,'fixed',$16,$17,$18,$18,$19)
       on conflict (id) do nothing`,
      [
        id,
        ownerForProperty[index],
        item.title,
        'A carefully designed local demo property for marketplace previews.',
        item.propertyType,
        item.status,
        item.street,
        item.city,
        item.country,
        item.zip,
        item.latitude,
        item.longitude,
        item.bedrooms,
        item.bathrooms,
        JSON.stringify(item.features),
        item.currency,
        item.amount,
        timestamp,
        item.deleted ? createdAt : null,
      ],
    );
  }

  for (let index = 0; index < fileEntries.length; index++) {
    const file = fileEntries[index]!;
    const propertyIndex = index < 6 ? index : null;
    const mediaId = file.mediaId;
    await exec(
      'property_media',
      `insert into property_media (id,property_id,owner_id,url,kind,upload_status,room_type,display_order,created_at)
       values ($1,$2,$3,$4,'image','uploaded',$5,$6,$7) on conflict (id) do nothing`,
      [
        mediaId,
        propertyIndex === null ? null : ids.properties[propertyIndex],
        file.ownerId,
        `${file.ownerId}/${mediaId}.jpg`,
        propertyIndex === null ? 'Profile' : 'Exterior',
        propertyIndex === null ? null : 0,
        createdAt,
      ],
    );
  }
  await exec('users', 'update users set photo_media_id=$1 where id=$2 and photo_media_id is null', [
    ids.media[6],
    ids.users.builderOne,
  ]);
  await exec('users', 'update users set photo_media_id=$1 where id=$2 and photo_media_id is null', [
    ids.media[7],
    ids.users.builderTwo,
  ]);

  const priorDeletion = {
    id: ids.properties[4],
    ownerId: ownerForProperty[4],
    title: propertyRows[4]!.title,
    description: 'A carefully designed local demo property for marketplace previews.',
    propertyType: propertyRows[4]!.propertyType,
    listingType: 'sale',
    status: 'available',
    street: propertyRows[4]!.street,
    city: propertyRows[4]!.city,
    country: propertyRows[4]!.country,
    zip: propertyRows[4]!.zip,
    latitude: propertyRows[4]!.latitude,
    longitude: propertyRows[4]!.longitude,
    bedrooms: propertyRows[4]!.bedrooms,
    bathrooms: propertyRows[4]!.bathrooms,
    features: propertyRows[4]!.features,
    priceMode: 'fixed',
    priceCurrency: propertyRows[4]!.currency,
    priceAmount: propertyRows[4]!.amount,
    priceMinimum: null,
    priceMaximum: null,
    legacyPriceText: null,
    createdAt: new Date(now.getTime() - 4 * 86_400_000).toISOString(),
    updatedAt: new Date(now.getTime() - 4 * 86_400_000).toISOString(),
    deletedAt: null,
  };
  const priorEdit = {
    ...priorDeletion,
    id: ids.properties[0],
    ownerId: ownerForProperty[0],
    title: propertyRows[0]!.title,
    status: 'available',
    street: propertyRows[0]!.street,
    city: propertyRows[0]!.city,
    country: propertyRows[0]!.country,
    zip: propertyRows[0]!.zip,
    latitude: propertyRows[0]!.latitude,
    longitude: propertyRows[0]!.longitude,
    bedrooms: propertyRows[0]!.bedrooms,
    bathrooms: propertyRows[0]!.bathrooms,
    features: propertyRows[0]!.features,
    priceCurrency: propertyRows[0]!.currency,
    priceAmount: propertyRows[0]!.amount,
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
  };
  const proposal = {
    title: `${propertyRows[0]!.title} — updated details`,
    description: 'Updated local demonstration listing proposal.',
    propertyType: propertyRows[0]!.propertyType,
    listingType: 'sale',
    status: 'available',
    street: propertyRows[0]!.street,
    city: propertyRows[0]!.city,
    country: propertyRows[0]!.country,
    zip: propertyRows[0]!.zip,
    latitude: propertyRows[0]!.latitude,
    longitude: propertyRows[0]!.longitude,
    bedrooms: propertyRows[0]!.bedrooms,
    bathrooms: propertyRows[0]!.bathrooms,
    features: propertyRows[0]!.features,
    priceMode: 'fixed',
    priceCurrency: propertyRows[0]!.currency,
    priceAmount: propertyRows[0]!.amount,
    priceMinimum: null,
    priceMaximum: null,
    legacyPriceText: null,
    mediaIds: [ids.media[0]],
  };
  await exec(
    'property_edit_requests',
    `insert into property_edit_requests (id,requester_id,property_id,prior_state,proposed_state,status,created_at)
     values ('d7000000-0000-4000-8000-000000000001',$1,$2,$3::jsonb,$4::jsonb,'pending',$5) on conflict (id) do nothing`,
    [
      ids.users.builderOne,
      ids.properties[0],
      JSON.stringify(priorEdit),
      JSON.stringify(proposal),
      createdAt,
    ],
  );
  await exec(
    'property_deletion_requests',
    `insert into property_deletion_requests (id,requester_id,property_id,prior_state,reason,status,created_at)
     values ('d8000000-0000-4000-8000-000000000001',$1,$2,$3::jsonb,'Local demo deletion request','pending',$4) on conflict (id) do nothing`,
    [ids.users.builderOne, ids.properties[4], JSON.stringify(priorDeletion), createdAt],
  );

  await exec(
    'refresh_sessions',
    `insert into refresh_sessions (token_hash,session_id,user_id,created_at,expires_at,revoked_at)
     values ($1,'d9000000-0000-4000-8000-000000000001',$2,$3,$4,$3) on conflict (token_hash) do nothing`,
    [
      createHash('sha256').update('luxora-local-demo-refresh').digest('hex'),
      ids.users.individual,
      createdAt,
      new Date(now.getTime() - 1000).toISOString(),
    ],
  );
  await exec(
    'oauth_identities',
    `insert into oauth_identities (provider,subject,user_id,created_at) values ('google','local-demo-subject',$1,$2) on conflict (provider,subject) do nothing`,
    [ids.users.individual, createdAt],
  );
  await exec(
    'auth_flows',
    `insert into auth_flows (token_hash,kind,browser_hash,payload,expires_at,consumed_at,created_at)
     values ($1,'oauth','local-demo-browser','{"fixture":true}'::jsonb,$2,$3,$3) on conflict (token_hash) do nothing`,
    [
      createHash('sha256').update('luxora-local-demo-flow').digest('hex'),
      new Date(now.getTime() - 1000).toISOString(),
      createdAt,
    ],
  );
  await exec(
    'subscription_plans',
    `insert into subscription_plans (id,name,price,currency,property_limit,duration,active,created_at)
     values ($1,'LOCAL DEMO ONLY — inactive',1.00,'INR',0,'30 days'::interval,false,$2) on conflict (id) do nothing`,
    [ids.plan, createdAt],
  );
  await exec(
    'payment_orders',
    `insert into payment_orders (id,user_id,plan_id,plan_snapshot,charged_amount,charged_currency,status,created_at)
     values ($1,$2,$3,'{"fixture":"local-only","notARealPlan":true}'::jsonb,1.00,'INR','demo_fixture',$4) on conflict (id) do nothing`,
    [ids.order, ids.users.builderTwo, ids.plan, createdAt],
  );
  await exec(
    'verified_payment_events',
    `insert into verified_payment_events (id,order_id,provider,provider_event_id,provider_payment_id,event_type,successful,received_at,verified_at)
     values ($1,$2,'local-demo','fixture-event-001','fixture-payment-001','demo_fixture',true,$3,$3) on conflict (id) do nothing`,
    [ids.event, ids.order, createdAt],
  );
  await exec(
    'entitlement_history',
    `insert into entitlement_history (id,user_id,plan_id,source_order_id,source_event_id,source_event_successful,started_at,ended_at,status)
     values ('da000000-0000-4000-8000-000000000001',$1,$2,$3,$4,true,$5,$6,'ended') on conflict (id) do nothing`,
    [
      ids.users.builderTwo,
      ids.plan,
      ids.order,
      ids.event,
      new Date(now.getTime() - 60_000).toISOString(),
      new Date(now.getTime() - 30_000).toISOString(),
    ],
  );
  await exec(
    'system_settings',
    `insert into system_settings (key,value,created_at) values ('DEMO_FIXTURE_VERSION','"2026-10-16-step10"'::jsonb,$1) on conflict (key) do nothing`,
    [createdAt],
  );
  await exec(
    'favorites',
    `insert into favorites (id,user_id,property_id,created_at) values ('db000000-0000-4000-8000-000000000001',$1,$2,$3) on conflict (id) do nothing`,
    [ids.users.individual, ids.properties[0], createdAt],
  );
  await exec(
    'enquiries',
    `insert into enquiries (id,property_id,name,phone,email,preferred_date,message,idempotency_key,created_at)
     values ('dc000000-0000-4000-8000-000000000001',$1,'Demo Visitor','+919800000099','demo-visitor@example.test','2027-01-21','Local sample enquiry.','local-demo-enquiry-001',$2) on conflict (id) do nothing`,
    [ids.properties[0], createdAt],
  );
  await exec(
    'appointments',
    `insert into appointments (id,property_id,visit_type,date,time,name,phone,email,notes,idempotency_key,created_at)
     values ('dd000000-0000-4000-8000-000000000001',$1,'in_person','2027-01-22','16:00:00','Demo Visitor','+919800000099','demo-visitor@example.test','Local sample visit preference.','local-demo-appointment-001',$2) on conflict (id) do nothing`,
    [ids.properties[0], createdAt],
  );
  await exec(
    'newsletter_subscriptions',
    `insert into newsletter_subscriptions (id,email,idempotency_key,created_at)
     values ('de000000-0000-4000-8000-000000000001','demo-newsletter@example.test','local-demo-newsletter-001',$1) on conflict (id) do nothing`,
    [createdAt],
  );
  await exec(
    'public_form_idempotency',
    `insert into public_form_idempotency (id,form_type,idempotency_key,payload_hash,response_id,response_status,created_at)
     values ('df000000-0000-4000-8000-000000000001','enquiry','local-demo-enquiry-001',$1,'dc000000-0000-4000-8000-000000000001',201,$2) on conflict (id) do nothing`,
    [createHash('sha256').update('local-demo-enquiry-payload').digest('hex'), createdAt],
  );
  await exec(
    'chat_filter_state',
    `insert into chat_filter_state (conversation_id,user_id,visitor_session_hash,filters,messages,result_history,focus_ids,locality,context_expires_at,created_at)
     values ($1,$2,null,'{"city":"Bengaluru","propertyType":"Villa"}'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'{"city":"Bengaluru","country":"India"}'::jsonb,$3,$4) on conflict (conversation_id) do nothing`,
    [
      ids.conversation,
      ids.users.individual,
      new Date(now.getTime() + 30 * 60_000).toISOString(),
      createdAt,
    ],
  );

  if (exportOnly) {
    const output = resolve(process.cwd(), '../../data/demo/all-19-tables-demo.sql');
    await mkdir(resolve(process.cwd(), '../../data/demo'), { recursive: true });
    const guard =
      "DO $$ BEGIN IF current_database() <> 'luxora_estates_local' THEN RAISE EXCEPTION 'Demo data is restricted to database luxora_estates_local'; END IF; END $$;";
    await writeFile(
      output,
      [
        '-- FICTIONAL DEMO DATA ONLY. Not real inventory, users, payments or activity.',
        '-- Requires the existing application migrations. Local media files are not embedded.',
        'BEGIN;',
        guard,
        ...exportedStatements,
        'COMMIT;',
      ].join('\n\n') + '\n',
    );
    process.stdout.write(
      'Exported fictional demo INSERT statements for all 19 tables. No database contacted.\n',
    );
  } else {
    await client.query('commit');
    const fixtures = [
      [
        'users',
        'select exists(select 1 from users where id=any($1::uuid[])) as present',
        [[ids.users.admin, ids.users.builderOne, ids.users.builderTwo, ids.users.individual]],
      ],
      [
        'refresh_sessions',
        "select exists(select 1 from refresh_sessions where session_id='d9000000-0000-4000-8000-000000000001') as present",
        [],
      ],
      [
        'oauth_identities',
        "select exists(select 1 from oauth_identities where provider='google' and subject='local-demo-subject') as present",
        [],
      ],
      [
        'auth_flows',
        'select exists(select 1 from auth_flows where token_hash=$1) as present',
        [createHash('sha256').update('luxora-local-demo-flow').digest('hex')],
      ],
      [
        'properties',
        'select exists(select 1 from properties where id=any($1::uuid[])) as present',
        [ids.properties],
      ],
      [
        'property_media',
        'select exists(select 1 from property_media where id=any($1::uuid[])) as present',
        [ids.media],
      ],
      [
        'property_edit_requests',
        "select exists(select 1 from property_edit_requests where id='d7000000-0000-4000-8000-000000000001') as present",
        [],
      ],
      [
        'property_deletion_requests',
        "select exists(select 1 from property_deletion_requests where id='d8000000-0000-4000-8000-000000000001') as present",
        [],
      ],
      [
        'subscription_plans',
        'select exists(select 1 from subscription_plans where id=$1) as present',
        [ids.plan],
      ],
      [
        'payment_orders',
        'select exists(select 1 from payment_orders where id=$1) as present',
        [ids.order],
      ],
      [
        'verified_payment_events',
        'select exists(select 1 from verified_payment_events where id=$1) as present',
        [ids.event],
      ],
      [
        'entitlement_history',
        "select exists(select 1 from entitlement_history where id='da000000-0000-4000-8000-000000000001') as present",
        [],
      ],
      [
        'system_settings',
        "select exists(select 1 from system_settings where key='DEMO_FIXTURE_VERSION') as present",
        [],
      ],
      [
        'favorites',
        "select exists(select 1 from favorites where id='db000000-0000-4000-8000-000000000001') as present",
        [],
      ],
      [
        'enquiries',
        "select exists(select 1 from enquiries where id='dc000000-0000-4000-8000-000000000001') as present",
        [],
      ],
      [
        'appointments',
        "select exists(select 1 from appointments where id='dd000000-0000-4000-8000-000000000001') as present",
        [],
      ],
      [
        'newsletter_subscriptions',
        "select exists(select 1 from newsletter_subscriptions where id='de000000-0000-4000-8000-000000000001') as present",
        [],
      ],
      [
        'public_form_idempotency',
        "select exists(select 1 from public_form_idempotency where id='df000000-0000-4000-8000-000000000001') as present",
        [],
      ],
      [
        'chat_filter_state',
        'select exists(select 1 from chat_filter_state where conversation_id=$1) as present',
        [ids.conversation],
      ],
    ] as const;
    for (const [table, statement, values] of fixtures) {
      const probe = await client.query<{ present: boolean }>(statement, [...values]);
      if (!probe.rows[0]?.present)
        throw new Error(`Local demo fixture verification failed for ${table}`);
    }
    process.stdout.write(
      `Local demo fixture seeded idempotently. Inserted rows this run: ${inserted.length ? inserted.join(', ') : 'none (already present)'}\n`,
    );
    process.stdout.write(
      `Verified demo fixtures in all ${requiredTables.length} application tables.\n`,
    );
  }
} catch (error) {
  try {
    if (!exportOnly) await client.query('rollback');
  } catch {
    /* Preserve the original failure. */
  }
  throw error;
} finally {
  if (!exportOnly) await client.end();
}
