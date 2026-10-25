// Imports the fictional client-demo package into an explicitly selected Supabase project.
// The default target is .env.demo.local. --current-env explicitly opts into apps/api/.env.local.
import { createHash, randomUUID } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { config } from 'dotenv';
import { Client } from 'pg';
import { normalizeLocationName } from '@luxora/contracts';
import { clientDemoArguments, clientDemoTarget } from './client-demo-target.mjs';

const apiRoot = process.cwd();
const projectRoot = resolve(apiRoot, '../..');
const cli = clientDemoArguments(process.argv.slice(2));
const useCurrentEnv = cli.currentEnv;
if (cli.mode !== 'validate-package')
  config({ path: resolve(apiRoot, cli.settingsFile), quiet: true });

const listingPath = resolve(projectRoot, 'data/demo/client-demo/listings.json');
const builderPath = resolve(projectRoot, 'data/demo/client-demo/builders.json');
const mediaPath = resolve(projectRoot, 'data/demo/client-demo/media-manifest.json');
const mediaRoot = resolve(apiRoot, process.env.MEDIA_LOCAL_DIRECTORY ?? '.local-media');

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function safeMediaFile(storageKey) {
  if (!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(?:jpg|png|webp|mp4)$/.test(storageKey))
    throw new Error('Invalid media storage key in the prepared manifest.');
  const path = resolve(mediaRoot, ...storageKey.split('/'));
  if (!path.startsWith(`${mediaRoot}${sep}`))
    throw new Error('Media path escaped the local asset folder.');
  return path;
}

function validMedia(bytes, contentType) {
  if (contentType === 'image/jpeg')
    return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === 'image/png')
    return (
      bytes.length >= 8 &&
      bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    );
  if (contentType === 'image/webp')
    return (
      bytes.length >= 12 &&
      bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP'
    );
  if (contentType === 'video/mp4')
    return bytes.length > 12 && bytes.toString('ascii', 4, 8) === 'ftyp';
  return false;
}

function normalized(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

async function loadPackage() {
  const [listingDoc, builderDoc, mediaDoc] = await Promise.all([
    readFile(listingPath, 'utf8').then(JSON.parse),
    readFile(builderPath, 'utf8').then(JSON.parse),
    readFile(mediaPath, 'utf8').then(JSON.parse),
  ]);
  const listings = listingDoc.listings;
  const builders = builderDoc.builders;
  const assets = mediaDoc.assets;
  if (
    listingDoc.fictionalDemoOnly !== true ||
    builderDoc.fictionalDemoOnly !== true ||
    mediaDoc.fictionalDemoOnly !== true ||
    listings?.length !== 300 ||
    builders?.length !== 23 ||
    assets?.length !== 303 ||
    listings.some(
      (item, index) => item.id !== `d1000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    ) ||
    listings.some((item) => item.title.startsWith('[DEMO]') || item.title.startsWith('[DEMO CHAT]'))
  )
    throw new Error('Prepared client-demo manifests are incomplete or have unexpected IDs/titles.');
  const builderIds = new Set(builders.map((item) => item.id));
  if (
    builderIds.size !== 23 ||
    assets.filter((item) => item.contentType.startsWith('image/')).length !== 300 ||
    assets.filter((item) => item.contentType === 'video/mp4').length !== 3
  )
    throw new Error('Expected 23 fictional builder profiles, 300 images and three videos.');
  const mediaById = new Map(assets.map((item) => [item.id, item]));
  for (const item of assets) {
    if (
      !builderIds.has(item.ownerId) ||
      !listings.some((listing) => listing.id === item.propertyId) ||
      !item.caption?.match(/illustrative stock (photo|video) — not this property/i) ||
      !/^[a-f0-9]{64}$/.test(item.checksum)
    )
      throw new Error('Media manifest is missing required demo disclosure or references.');
  }
  for (const listing of listings) {
    if (!listing.description || !/demo|fictional/i.test(listing.description))
      throw new Error('A listing is missing its fictional/demo disclosure.');
    const image = (listing.demoMedia ?? []).filter((item) => item.kind === 'image');
    if (image.length !== 1 || !mediaById.has(image[0].id))
      throw new Error('Each listing must have its unique prepared image.');
  }
  return { listings, builders, assets, mediaById };
}

async function checkStorage(target, assets) {
  const root = process.env.SUPABASE_URL.replace(/\/$/, '');
  const headers = {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
  };
  const bucketResponse = await fetch(
    `${root}/storage/v1/bucket/${encodeURIComponent(process.env.SUPABASE_MEDIA_BUCKET)}`,
    { headers, signal: AbortSignal.timeout(15000) },
  );
  if (!bucketResponse.ok)
    throw new Error('The configured Supabase media bucket was not found or is inaccessible.');
  const bucket = await bucketResponse.json();
  if (bucket.public !== false) throw new Error('The demo media bucket must be private.');
  const maxBytes = Math.max(...assets.map((item) => item.sizeBytes));
  if (bucket.file_size_limit && bucket.file_size_limit < maxBytes)
    throw new Error('The private media bucket file size limit is below a prepared asset size.');
  const allowed = bucket.allowed_mime_types;
  if (Array.isArray(allowed) && assets.some((item) => !allowed.includes(item.contentType)))
    throw new Error('The private media bucket does not allow every prepared media type.');
  return {
    root,
    headers,
    bucket: process.env.SUPABASE_MEDIA_BUCKET,
    maxBytes,
    projectRef: target.ref,
  };
}

async function loadMediaAssets(assets) {
  const result = [];
  for (const asset of assets) {
    const bytes = await readFile(safeMediaFile(asset.storageKey));
    if (
      bytes.length !== asset.sizeBytes ||
      sha256(bytes) !== asset.checksum ||
      !validMedia(bytes, asset.contentType) ||
      bytes.length > 30 * 1024 * 1024
    )
      throw new Error('A local media file failed size, checksum or file-signature validation.');
    result.push({ ...asset, bytes });
  }
  return result;
}

async function dbConnection(target) {
  const { readFileSync } = await import('node:fs');
  const ssl = {
    rejectUnauthorized: true,
    ...(process.env.DB_TLS_CA_FILE ? { ca: readFileSync(process.env.DB_TLS_CA_FILE, 'utf8') } : {}),
  };
  const client = new Client({
    connectionString: target.connectionString,
    ssl,
    application_name: useCurrentEnv
      ? 'luxora-client-demo-current-import'
      : 'luxora-client-demo-hosted-import',
    connectionTimeoutMillis: 15000,
    statement_timeout: 120000,
  });
  await client.connect();
  return client;
}

async function resolveCityIds(client, listings, builders) {
  const codes = new Map(builders.map((builder) => [builder.country, builder.countryCode]));
  const resolved = new Map();
  for (const listing of listings) {
    const code = codes.get(listing.country);
    if (!code) throw new Error('Listing country has no builder country-code mapping.');
    const key = `${code}:${normalized(listing.city)}`;
    if (resolved.has(key)) continue;
    const result = await client.query(
      `select c.id::text as id from location_aliases a join location_cities c on c.id=a.city_id
       where a.normalized_name=$1 and c.country_code=$2
       order by c.population desc,c.name,c.region_code,c.geonames_id limit 1`,
      [normalized(listing.city), code],
    );
    if (result.rowCount !== 1)
      throw new Error(
        `Canonical city not found in demo project: ${code}/${normalized(listing.city)}.`,
      );
    resolved.set(key, result.rows[0].id);
  }
  return { resolved, countryCodes: codes };
}

async function prepareDemoLocations(client, listings, builders) {
  const dataRoot = resolve(projectRoot, '.artifacts/geonames');
  const [cityText, countryText, regionText] = await Promise.all([
    readFile(resolve(dataRoot, 'cities500.txt'), 'utf8'),
    readFile(resolve(dataRoot, 'countryInfo.txt'), 'utf8'),
    readFile(resolve(dataRoot, 'admin1CodesASCII.txt'), 'utf8'),
  ]);
  const countries = new Map(
    countryText
      .split(/\r?\n/)
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => {
        const fields = line.split('\t');
        return [fields[0], fields[4]];
      }),
  );
  const regions = new Map(
    regionText
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const fields = line.split('\t');
        return [fields[0], fields[1]];
      }),
  );
  const countryCodes = new Map(builders.map((builder) => [builder.country, builder.countryCode]));
  const requested = new Map();
  for (const listing of listings) {
    const code = countryCodes.get(listing.country);
    if (!code) throw new Error('Listing country has no canonical country-code mapping.');
    requested.set(`${code}:${normalized(listing.city)}`, { code, name: listing.city });
  }
  const places = cityText
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.split('\t'))
    .filter((fields) => fields.length >= 19 && fields[6] === 'P');
  const rowsByGeonamesId = new Map();
  for (const place of requested.values()) {
    const candidates = places
      .filter(
        (fields) =>
          fields[8] === place.code &&
          [fields[1], fields[2], ...fields[3].split(',')].some(
            (name) => normalizeLocationName(name) === normalized(place.name),
          ),
      )
      .sort((left, right) => Number(right[14]) - Number(left[14]));
    if (!candidates.length)
      throw new Error(`No GeoNames city match for ${place.code}/${normalized(place.name)}.`);
    const fields = candidates[0];
    const geonamesId = Number(fields[0]);
    const displayName = geonamesId === 1277333 ? 'Bengaluru' : fields[1];
    const aliases = new Set(
      [place.name, displayName, fields[1], fields[2], ...fields[3].split(',')]
        .map(normalizeLocationName)
        .filter(Boolean),
    );
    const existing = rowsByGeonamesId.get(geonamesId);
    if (existing) {
      for (const alias of aliases) existing.aliases.add(alias);
      continue;
    }
    const country = countries.get(fields[8]);
    if (!country) throw new Error(`GeoNames country is missing for ${place.code}.`);
    rowsByGeonamesId.set(geonamesId, {
      id: randomUUID(),
      geonamesId,
      name: displayName,
      region: regions.get(`${fields[8]}.${fields[10]}`) ?? fields[10],
      regionCode: fields[10],
      country,
      countryCode: fields[8],
      latitude: Number(fields[4]),
      longitude: Number(fields[5]),
      population: Math.min(2147483647, Number(fields[14]) || 0),
      aliases,
    });
  }
  const rows = [...rowsByGeonamesId.values()];
  const schema = await client.query(`
    select to_regclass('public.location_cities') is not null as cities,
      to_regclass('public.location_aliases') is not null as aliases
  `);
  if (!schema.rows[0].cities || !schema.rows[0].aliases)
    throw new Error('The location tables are missing; apply the project migrations first.');
  await client.query('begin');
  try {
    await client.query(
      `insert into location_cities(id,geonames_id,name,region,region_code,country,country_code,latitude,longitude,population)
       select id::uuid,geonames_id,name,region,region_code,country,country_code,latitude,longitude,population
       from jsonb_to_recordset($1::jsonb) as r(id text,geonames_id int,name text,region text,region_code text,country text,country_code text,latitude numeric,longitude numeric,population int)
       on conflict(geonames_id) do nothing`,
      [
        JSON.stringify(
          rows.map((row) => ({
            id: row.id,
            geonames_id: row.geonamesId,
            name: row.name,
            region: row.region,
            region_code: row.regionCode,
            country: row.country,
            country_code: row.countryCode,
            latitude: row.latitude,
            longitude: row.longitude,
            population: row.population,
          })),
        ),
      ],
    );
    await client.query(
      `insert into location_aliases(city_id,normalized_name)
       select c.id,a.name from jsonb_to_recordset($1::jsonb) as r(geonames_id int,aliases jsonb)
       join location_cities c on c.geonames_id=r.geonames_id
       cross join lateral jsonb_array_elements_text(r.aliases) as a(name)
       on conflict(city_id,normalized_name) do nothing`,
      [
        JSON.stringify(
          rows.map((row) => ({ geonames_id: row.geonamesId, aliases: [...row.aliases] })),
        ),
      ],
    );
    const stillMissing = await resolveCityIds(client, listings, builders).catch((error) => {
      throw error;
    });
    await client.query('commit');
    return { cityRecordsPrepared: rows.length, resolvedDemoCities: stillMissing.resolved.size };
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
}

async function preflightDatabase(client, target, data) {
  const identity = await client.query('select current_database() as name');
  if (identity.rows[0]?.name !== 'postgres')
    throw new Error('Connected database is not Supabase postgres.');
  const schema = await client.query(`
    select to_regclass('public.users') is not null as users,
      to_regclass('public.organizations') is not null as organizations,
      to_regclass('public.organization_memberships') is not null as memberships,
      to_regclass('public.properties') is not null as properties,
      to_regclass('public.property_media') is not null as property_media,
      to_regclass('public.media_assets') is not null as media_assets,
      to_regclass('public.location_cities') is not null as cities,
      to_regclass('public.location_aliases') is not null as aliases,
      to_regclass('drizzle.__drizzle_migrations') is not null as migration_history
  `);
  if (Object.values(schema.rows[0]).some((value) => value !== true))
    throw new Error(
      'Demo database schema or migration history is missing; apply the project migrations first.',
    );
  const { resolved: cityIds, countryCodes } = await resolveCityIds(
    client,
    data.listings,
    data.builders,
  );
  const userIds = data.builders.map((item) => item.id);
  const organizationIds = data.builders.map((item) => item.organizationId);
  const membershipIds = data.builders.map((item) => item.membershipId);
  const propertyIds = data.listings.map((item) => item.id);
  const mediaIds = data.assets.map((item) => item.id);
  const counts = await client.query(
    `select
      (select count(*)::int from users where id=any($1::uuid[])) as users,
      (select count(*)::int from organizations where id=any($2::uuid[])) as organizations,
      (select count(*)::int from organization_memberships where id=any($3::uuid[])) as memberships,
      (select count(*)::int from properties where id=any($4::uuid[])) as properties,
      (select count(*)::int from media_assets where id=any($5::uuid[])) as media_assets,
      (select count(*)::int from property_media where id=any($5::uuid[])) as property_media`,
    [userIds, organizationIds, membershipIds, propertyIds, mediaIds],
  );
  const present = Object.values(counts.rows[0]);
  if (present.some((count) => count > 0 && count !== 23 && count !== 300 && count !== 303))
    throw new Error('Demo target contains partial reserved data; refusing an unsafe mixed import.');
  const alreadyImported = present.every(
    (count, index) => count === [23, 23, 23, 300, 303, 303][index],
  );
  if (present.some((count) => count > 0) && !alreadyImported)
    throw new Error(
      'Demo target contains some reserved IDs; resolve the partial import before retrying.',
    );
  if (alreadyImported) {
    const descriptions = data.listings.map((listing) => ({
      ...listing,
      description: /fictional|not a real property/i.test(listing.description)
        ? listing.description
        : `${listing.description} Fictional client demo only; not a real property or offer.`,
    }));
    const propertyCheck = await client.query(
      `select count(*)::int as matching from properties p join jsonb_to_recordset($1::jsonb) as src(id text,title text,description text,city text,country text)
       on p.id=src.id::uuid and p.title=src.title and p.description=src.description and p.city=src.city and p.country=src.country
       where p.id=any($2::uuid[]) and p.status='available' and p.deleted_at is null`,
      [JSON.stringify(descriptions), propertyIds],
    );
    const builderCheck = await client.query(
      `select
       (select count(*)::int from users u join jsonb_to_recordset($1::jsonb) as src(id text,name text,email text,company text,bio text)
        on u.id=src.id::uuid and u.name=src.name and u.email=src.email and u.role='builder' and u.company=src.company and u.bio=src.bio and u.password_hash is null and u.email_verified_at is null) as users,
       (select count(*)::int from organizations o join jsonb_to_recordset($2::jsonb) as src(id text,owner_id text,name text,legal_name text,country_code text)
        on o.id=src.id::uuid and o.owner_id=src.owner_id::uuid and o.name=src.name and o.legal_name=src.legal_name and o.country_code=src.country_code and o.website is null and o.registration_reference is null and o.verified_at is null) as organizations,
       (select count(*)::int from organization_memberships m join jsonb_to_recordset($3::jsonb) as src(id text,organization_id text,user_id text)
        on m.id=src.id::uuid and m.organization_id=src.organization_id::uuid and m.user_id=src.user_id::uuid and m.role='owner' and m.revoked_at is null) as memberships`,
      [
        JSON.stringify(data.builders),
        JSON.stringify(
          data.builders.map((item) => ({
            ...item,
            owner_id: item.id,
            id: item.organizationId,
            name: item.company,
            legal_name: item.legalName,
            country_code: item.countryCode,
          })),
        ),
        JSON.stringify(
          data.builders.map((item) => ({
            ...item,
            id: item.membershipId,
            organization_id: item.organizationId,
            user_id: item.id,
          })),
        ),
      ],
    );
    const mediaCheck = await client.query(
      `select
       (select count(*)::int from media_assets m join jsonb_to_recordset($1::jsonb) as src(id text,owner_id text,storage_key text,content_type text,size_bytes int,checksum text)
        on m.id=src.id::uuid and m.owner_id=src.owner_id::uuid and m.storage_key=src.storage_key and m.mime_type=src.content_type and m.size_bytes=src.size_bytes and m.checksum=src.checksum and m.rights_confirmed) as assets,
       (select count(*)::int from property_media p join jsonb_to_recordset($2::jsonb) as src(id text,property_id text,owner_id text,storage_key text,kind text,caption text)
        on p.id=src.id::uuid and p.asset_id=src.id::uuid and p.property_id=src.property_id::uuid and p.owner_id=src.owner_id::uuid and p.url=src.storage_key and p.kind=src.kind and p.upload_status='uploaded' and p.caption=src.caption) as links`,
      [
        JSON.stringify(
          data.assets.map((asset) => ({
            id: asset.id,
            owner_id: asset.ownerId,
            storage_key: asset.storageKey,
            content_type: asset.contentType,
            size_bytes: asset.sizeBytes,
            checksum: asset.checksum,
          })),
        ),
        JSON.stringify(
          data.assets.map((asset) => {
            const listing = data.listings.find((item) => item.id === asset.propertyId);
            const detail = (listing?.demoMedia ?? []).find((item) => item.id === asset.id);
            return {
              id: asset.id,
              property_id: asset.propertyId,
              owner_id: asset.ownerId,
              storage_key: asset.storageKey,
              kind: detail.kind,
              caption: detail.caption,
            };
          }),
        ),
      ],
    );
    if (
      propertyCheck.rows[0].matching !== 300 ||
      builderCheck.rows[0].users !== 23 ||
      builderCheck.rows[0].organizations !== 23 ||
      builderCheck.rows[0].memberships !== 23 ||
      mediaCheck.rows[0].assets !== 303 ||
      mediaCheck.rows[0].links !== 303
    )
      throw new Error(
        `Reserved demo records failed exact replay verification: ${JSON.stringify({
          properties: propertyCheck.rows[0].matching,
          users: builderCheck.rows[0].users,
          organizations: builderCheck.rows[0].organizations,
          memberships: builderCheck.rows[0].memberships,
          mediaAssets: mediaCheck.rows[0].assets,
          mediaLinks: mediaCheck.rows[0].links,
        })}`,
      );
  }
  const publicTables = await client.query(
    "select count(*)::int as count from information_schema.tables where table_schema='public' and table_type='BASE TABLE'",
  );
  return {
    projectRef: target.ref,
    databaseConnected: true,
    schemaReady: true,
    publicTableCount: publicTables.rows[0].count,
    canonicalCitiesResolved: cityIds.size,
    builderProfiles: 23,
    organizations: 23,
    listings: 300,
    listingsWillBeAvailable: 300,
    images: 300,
    videos: 3,
    alreadyImported,
    cityIds,
    countryCodes,
  };
}

async function storageObjectState(storage, asset) {
  const path = asset.storageKey.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(
    `${storage.root}/storage/v1/object/${encodeURIComponent(storage.bucket)}/${path}`,
    {
      headers: storage.headers,
      signal: AbortSignal.timeout(30000),
    },
  );
  if (response.status === 404) return 'missing';
  if (!response.ok) {
    let detail;
    try {
      detail = await response.json();
    } catch {
      detail = undefined;
    }
    if (response.status === 400 && detail?.statusCode === '404' && detail?.error === 'not_found')
      return 'missing';
    throw new Error('Could not safely inspect an existing demo media object.');
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sha256(bytes) !== asset.checksum)
    throw new Error('A storage path exists with different media; refusing to overwrite it.');
  return 'present';
}

async function forEachLimit(items, limit, worker) {
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const current = index++;
      if (current >= items.length) return;
      await worker(items[current]);
    }
  });
  await Promise.all(workers);
}

async function uploadMedia(storage, assets) {
  let uploaded = 0;
  let reused = 0;
  await forEachLimit(assets, 6, async (asset) => {
    const state = await storageObjectState(storage, asset);
    if (state === 'present') {
      reused++;
      return;
    }
    const path = asset.storageKey.split('/').map(encodeURIComponent).join('/');
    const response = await fetch(
      `${storage.root}/storage/v1/object/${encodeURIComponent(storage.bucket)}/${path}`,
      {
        method: 'POST',
        headers: {
          ...storage.headers,
          'Content-Type': asset.contentType,
          'x-upsert': 'false',
        },
        body: new Uint8Array(asset.bytes),
        signal: AbortSignal.timeout(60000),
      },
    );
    if (!response.ok) throw new Error('Supabase Storage rejected a demo media upload.');
    uploaded++;
  });
  return { uploaded, reused };
}

async function insertRows(client, data, resolved, countryCodes) {
  await client.query('begin');
  try {
    await client.query(
      `insert into users(id,name,email,password_hash,role,phone,bio,company,specializations,email_verified_at)
       select id::uuid,name,email,null,'builder',null,bio,company,specializations,null
       from jsonb_to_recordset($1::jsonb) as r(id text,name text,email text,bio text,company text,specializations jsonb)
       on conflict(id) do nothing`,
      [JSON.stringify(data.builders)],
    );
    await client.query(
      `insert into organizations(id,owner_id,name,legal_name,country_code,website,registration_reference,verified_at)
       select id::uuid,owner_id::uuid,name,legal_name,country_code,null,null,null
       from jsonb_to_recordset($1::jsonb) as r(id text,owner_id text,name text,legal_name text,country_code text)
       on conflict(id) do nothing`,
      [
        JSON.stringify(
          data.builders.map((item) => ({
            id: item.organizationId,
            owner_id: item.id,
            name: item.company,
            legal_name: item.legalName,
            country_code: item.countryCode,
          })),
        ),
      ],
    );
    await client.query(
      `insert into organization_memberships(id,organization_id,user_id,role)
       select id::uuid,organization_id::uuid,user_id::uuid,'owner'
       from jsonb_to_recordset($1::jsonb) as r(id text,organization_id text,user_id text)
       on conflict(id) do nothing`,
      [
        JSON.stringify(
          data.builders.map((item) => ({
            id: item.membershipId,
            organization_id: item.organizationId,
            user_id: item.id,
          })),
        ),
      ],
    );
    const builderById = new Map(data.builders.map((builder) => [builder.id, builder]));
    const propertyRows = [];
    for (const listing of data.listings) {
      const cover = (listing.demoMedia ?? []).find((item) => item.kind === 'image');
      const ownerId = data.mediaById.get(cover.id).ownerId;
      const builder = builderById.get(ownerId);
      if (!builder || builder.organizationId !== listing.organizationId)
        throw new Error('Listing ownership does not match the demo builder manifest.');
      const description = /fictional|not a real property/i.test(listing.description)
        ? listing.description
        : `${listing.description} Fictional client demo only; not a real property or offer.`;
      const cityId = resolved.get(
        `${countryCodes.get(listing.country)}:${normalized(listing.city)}`,
      );
      propertyRows.push({
        id: listing.id,
        owner_id: ownerId,
        organization_id: builder.organizationId,
        specifications: listing.specifications,
        title: listing.title,
        description,
        property_type: listing.propertyType,
        listing_type: listing.listingType,
        street: 'Illustrative demo address',
        city: listing.city,
        country: listing.country,
        zip: 'DEMO',
        city_id: cityId,
        bedrooms: listing.bedrooms,
        bathrooms: listing.bathrooms,
        features: listing.features ?? [],
        price_currency: listing.priceCurrency,
        price_amount: listing.priceAmount,
      });
    }
    await client.query(
      `insert into properties(id,owner_id,organization_id,asset_id,development_id,specifications,title,description,property_type,listing_type,status,publication_expires_at,street,city,country,zip,latitude,city_id,longitude,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,price_minimum,price_maximum,legacy_price_text)
       select id::uuid,owner_id::uuid,organization_id::uuid,null,null,specifications,title,description,property_type,listing_type,'available',null,street,city,country,zip,null,city_id::uuid,null,bedrooms,bathrooms,features,'fixed',price_currency,price_amount,null,null,null
       from jsonb_to_recordset($1::jsonb) as r(id text,owner_id text,organization_id text,specifications jsonb,title text,description text,property_type text,listing_type text,street text,city text,country text,zip text,city_id text,bedrooms int,bathrooms int,features jsonb,price_currency text,price_amount numeric)
       on conflict(id) do nothing`,
      [JSON.stringify(propertyRows)],
    );
    await client.query(
      `insert into media_assets(id,owner_id,storage_key,mime_type,size_bytes,checksum,rights_confirmed)
       select id::uuid,owner_id::uuid,storage_key,content_type,size_bytes,checksum,true
       from jsonb_to_recordset($1::jsonb) as r(id text,owner_id text,storage_key text,content_type text,size_bytes int,checksum text)
       on conflict(id) do nothing`,
      [
        JSON.stringify(
          data.assets.map((asset) => ({
            id: asset.id,
            owner_id: asset.ownerId,
            storage_key: asset.storageKey,
            content_type: asset.contentType,
            size_bytes: asset.sizeBytes,
            checksum: asset.checksum,
          })),
        ),
      ],
    );
    const mediaRows = [];
    for (const asset of data.assets) {
      const listing = data.listings.find((item) => item.id === asset.propertyId);
      const details = (listing?.demoMedia ?? []).find((item) => item.id === asset.id);
      if (!details) throw new Error('Media asset is not linked from its listing manifest.');
      mediaRows.push({
        id: asset.id,
        property_id: asset.propertyId,
        owner_id: asset.ownerId,
        url: asset.storageKey,
        kind: details.kind,
        room_type: details.kind === 'video' ? 'Video tour' : (details.category ?? 'Interior'),
        display_order: details.displayOrder ?? 0,
        alt_text: details.altText ?? null,
        caption: details.caption,
        category: details.category ?? 'Video',
      });
    }
    await client.query(
      `insert into property_media(id,asset_id,property_id,owner_id,url,kind,upload_status,room_type,display_order,alt_text,caption,category)
       select id::uuid,id::uuid,property_id::uuid,owner_id::uuid,url,kind,'uploaded',room_type,display_order,alt_text,caption,category
       from jsonb_to_recordset($1::jsonb) as r(id text,property_id text,owner_id text,url text,kind text,room_type text,display_order int,alt_text text,caption text,category text)
       on conflict(id) do nothing`,
      [JSON.stringify(mediaRows)],
    );
    const counts = await client.query(
      `select
       (select count(*)::int from properties where id::text like 'd1000000-0000-4000-8000-%' and status='available' and deleted_at is null) as listings,
       (select count(*)::int from media_assets where id::text like 'd2%0000-0000-4000-8000-%' and rights_confirmed) as assets,
       (select count(*)::int from property_media where id::text like 'd2%0000-0000-4000-8000-%' and upload_status='uploaded') as media_rows,
       (select count(distinct property_id)::int from property_media where id::text like 'd21%0000-0000-4000-8000-%' and kind='image') as covered,
       (select count(distinct checksum)::int from media_assets where id::text like 'd21%0000-0000-4000-8000-%') as unique_images`,
    );
    const result = counts.rows[0];
    if (
      result.listings < 300 ||
      result.assets < 303 ||
      result.media_rows < 303 ||
      result.covered < 300 ||
      result.unique_images < 300
    )
      throw new Error('Post-import verification counts do not match the prepared package.');
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
}

async function main() {
  const mode = cli.mode;
  if (!['validate-package', 'preflight', 'prepare-locations', 'import'].includes(mode))
    throw new Error('Choose validate-package, preflight, prepare-locations or import.');
  if (mode === 'validate-package') {
    const data = await loadPackage();
    const media = await loadMediaAssets(data.assets);
    console.log(
      JSON.stringify(
        {
          readOnly: true,
          sourceEnvironment: cli.settingsFile,
          fictionalDemoOnly: true,
          builders: data.builders.length,
          listings: data.listings.length,
          images: media.filter((item) => item.contentType.startsWith('image/')).length,
          videos: media.filter((item) => item.contentType === 'video/mp4').length,
          uniqueImageChecksums: new Set(
            media
              .filter((item) => item.contentType.startsWith('image/'))
              .map((item) => item.checksum),
          ).size,
          disclosuresPresent: true,
        },
        null,
        2,
      ),
    );
    return;
  }
  const target = clientDemoTarget(process.env, mode, useCurrentEnv);
  const data = await loadPackage();
  if (mode === 'prepare-locations') {
    if (!useCurrentEnv)
      throw new Error('prepare-locations is available only with explicit --current-env opt-in.');
    const client = await dbConnection(target);
    try {
      const result = await prepareDemoLocations(client, data.listings, data.builders);
      console.log(
        JSON.stringify(
          { sourceEnvironment: cli.settingsFile, targetProjectRef: target.ref, ...result },
          null,
          2,
        ),
      );
    } finally {
      await client.end();
    }
    return;
  }
  const media = await loadMediaAssets(data.assets);
  const storage = await checkStorage(target, data.assets);
  const client = await dbConnection(target);
  try {
    const preflight = await preflightDatabase(client, target, data);
    const { cityIds, countryCodes, ...report } = preflight;
    if (mode === 'preflight') {
      console.log(
        JSON.stringify(
          {
            readOnly: true,
            sourceEnvironment: cli.settingsFile,
            ...report,
            privateBucketValidated: true,
            localMediaValidated: media.length,
          },
          null,
          2,
        ),
      );
      return;
    }
    if (preflight.alreadyImported) {
      console.log(JSON.stringify({ imported: false, alreadyImported: true, ...report }, null, 2));
      return;
    }
    const uploaded = await uploadMedia(storage, media);
    const verifiedCounts = await insertRows(client, data, cityIds, countryCodes);
    console.log(
      JSON.stringify(
        {
          imported: true,
          sourceEnvironment: cli.settingsFile,
          ...report,
          media: uploaded,
          verifiedCounts,
        },
        null,
        2,
      ),
    );
  } finally {
    await client.end();
  }
}

try {
  await main();
} catch (error) {
  if (error?.code) {
    const safeCode =
      typeof error.code === 'string' && /^[A-Z0-9_]{2,64}$/.test(error.code)
        ? error.code
        : 'UNKNOWN';
    console.error(`Hosted demo import failed. Error code: ${safeCode}.`);
  } else console.error(error instanceof Error ? error.message : 'Hosted demo import failed.');
  process.exitCode = 1;
}
