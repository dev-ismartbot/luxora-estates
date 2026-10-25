import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { config } from 'dotenv';
import { Client } from 'pg';
import { format } from 'prettier';

if (process.argv[2] !== 'export-builders') config({ path: ['.env.local', '.env'], quiet: true });

const apiRoot = process.cwd();
const projectRoot = resolve(apiRoot, '../..');
const assetRoot = resolve(apiRoot, process.env.MEDIA_LOCAL_DIRECTORY ?? '.local-media');
const coverPath = resolve(projectRoot, 'data/demo/client-demo/pexels-covers.json');
const researchRoot = resolve(projectRoot, '.artifacts/research-2026-10-25/illustrations');
const outputPath = resolve(projectRoot, 'data/demo/client-demo/listings.json');
const buildersOutputPath = resolve(projectRoot, 'data/demo/client-demo/builders.json');
const reportPath = resolve(projectRoot, 'data/demo/client-demo/media-manifest.json');
const databaseUrl = process.env.DATABASE_URL;

function requireLocalTarget() {
  if (!databaseUrl) throw new Error('DATABASE_URL_REQUIRED');
  const url = new URL(databaseUrl);
  if (
    process.env.APP_ENV !== 'local' ||
    process.env.NODE_ENV !== 'development' ||
    (process.env.MEDIA_STORAGE_DRIVER && process.env.MEDIA_STORAGE_DRIVER !== 'local') ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/luxora_estates_local' ||
    url.search ||
    url.hash
  )
    throw new Error('LOCAL_DEVELOPMENT_DATABASE_AND_MEDIA_REQUIRED');
}

function stableId(prefix, index) {
  return `${prefix}-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

const originalBuilders = [
  {
    id: 'd0000000-0000-4000-8000-000000000002',
    name: 'Aarav Menon',
    company: 'Banyan House Studio',
    country: 'India',
    code: 'IN',
    specializations: ['Residential design', 'Villas'],
  },
  {
    id: 'd0000000-0000-4000-8000-000000000003',
    name: 'Mira Nair',
    company: 'Courtyard & Co.',
    country: 'India',
    code: 'IN',
    specializations: ['Urban homes', 'Apartments'],
  },
];

const builders = [
  ...originalBuilders,
  {
    name: 'Kavya Rao',
    company: 'Cedarfield Estates',
    country: 'India',
    code: 'IN',
    specializations: ['City residences'],
  },
  {
    name: 'Rohan Iyer',
    company: 'Fernbank Homes',
    country: 'India',
    code: 'IN',
    specializations: ['Family homes'],
  },
  {
    name: 'Ananya Shah',
    company: 'Juniper Lane Living',
    country: 'India',
    code: 'IN',
    specializations: ['Apartments', 'Penthouses'],
  },
  {
    name: 'Dev Malhotra',
    company: 'Morrow Residential',
    country: 'India',
    code: 'IN',
    specializations: ['Villas', 'Townhouses'],
  },
  {
    name: 'Ishita Bose',
    company: 'Riverstone Habitat',
    country: 'India',
    code: 'IN',
    specializations: ['Residential design'],
  },
  {
    name: 'Morgan Ellis',
    company: 'Alder & Row',
    country: 'United States',
    code: 'US',
    specializations: ['Urban residences', 'Townhomes'],
  },
  {
    name: 'Jordan Reyes',
    company: 'Northline Property Co.',
    country: 'United States',
    code: 'US',
    specializations: ['City apartments'],
  },
  {
    name: 'Taylor Bennett',
    company: 'Stillwater Residential',
    country: 'United States',
    code: 'US',
    specializations: ['Homes', 'Land'],
  },
  {
    name: 'Casey Morgan',
    company: 'Oakwell Estates',
    country: 'United States',
    code: 'US',
    specializations: ['Penthouses', 'Villas'],
  },
  {
    name: 'Oliver Hayes',
    company: 'Wrenfield Living',
    country: 'United Kingdom',
    code: 'GB',
    specializations: ['Townhouses', 'Period homes'],
  },
  {
    name: 'Amelia Clarke',
    company: 'Marlowe House',
    country: 'United Kingdom',
    code: 'GB',
    specializations: ['City residences'],
  },
  {
    name: 'Rory Campbell',
    company: 'Westmere Property',
    country: 'United Kingdom',
    code: 'GB',
    specializations: ['Homes', 'Apartments'],
  },
  {
    name: 'Amal Rahman',
    company: 'Dune & Grove',
    country: 'United Arab Emirates',
    code: 'AE',
    specializations: ['Penthouses', 'Apartments'],
  },
  {
    name: 'Layla Haddad',
    company: 'Solstice Residences',
    country: 'United Arab Emirates',
    code: 'AE',
    specializations: ['Waterfront homes'],
  },
  {
    name: 'Omar Faris',
    company: 'Palmline Living',
    country: 'United Arab Emirates',
    code: 'AE',
    specializations: ['Villas', 'Penthouses'],
  },
  {
    name: 'Chloe Martin',
    company: 'Coastline Atelier',
    country: 'Australia',
    code: 'AU',
    specializations: ['Coastal homes'],
  },
  {
    name: 'Lachlan Brooks',
    company: 'Gumtree Residential',
    country: 'Australia',
    code: 'AU',
    specializations: ['Homes', 'Townhouses'],
  },
  {
    name: 'Alexandre Moreau',
    company: 'Maple & Main',
    country: 'Canada',
    code: 'CA',
    specializations: ['Urban homes'],
  },
  {
    name: 'Sofia Laurent',
    company: 'Harbourline Estates',
    country: 'Canada',
    code: 'CA',
    specializations: ['Apartments', 'Townhouses'],
  },
  {
    name: 'Lucía Navarro',
    company: 'Casa Verde Studio',
    country: 'Spain',
    code: 'ES',
    specializations: ['Mediterranean homes'],
  },
  {
    name: 'Inês Carvalho',
    company: 'Vale House Collective',
    country: 'Portugal',
    code: 'PT',
    specializations: ['Coastal homes', 'Apartments'],
  },
].map((builder, i) => ({
  ...builder,
  id: builder.id ?? stableId('d0200000', i + 1),
  orgId: stableId('d3100000', i + 1),
  membershipId: stableId('d3200000', i + 1),
  email: `demo-builder-${String(i + 1).padStart(2, '0')}@example.test`,
}));

const markets = [
  {
    country: 'India',
    code: 'IN',
    count: 95,
    cities: [
      'Bengaluru',
      'Chennai',
      'Delhi',
      'Goa',
      'Hyderabad',
      'Jaipur',
      'Kochi',
      'Kolkata',
      'Mumbai',
      'Pune',
    ],
  },
  {
    country: 'United States',
    code: 'US',
    count: 40,
    cities: ['Austin', 'Los Angeles', 'Miami', 'New York', 'Seattle'],
  },
  {
    country: 'United Kingdom',
    code: 'GB',
    count: 35,
    cities: ['Birmingham', 'Bristol', 'Edinburgh', 'London', 'Manchester'],
  },
  {
    country: 'United Arab Emirates',
    code: 'AE',
    count: 34,
    cities: ['Abu Dhabi', 'Ajman', 'Dubai', 'Ras Al Khaimah', 'Sharjah'],
  },
  {
    country: 'Australia',
    code: 'AU',
    count: 25,
    cities: ['Adelaide', 'Brisbane', 'Melbourne', 'Perth', 'Sydney'],
  },
  {
    country: 'Canada',
    code: 'CA',
    count: 25,
    cities: ['Calgary', 'Montreal', 'Ottawa', 'Toronto', 'Vancouver'],
  },
  {
    country: 'Spain',
    code: 'ES',
    count: 20,
    cities: ['Barcelona', 'Madrid', 'Malaga', 'Marbella', 'Valencia'],
  },
  {
    country: 'Portugal',
    code: 'PT',
    count: 20,
    cities: ['Braga', 'Cascais', 'Faro', 'Lisbon', 'Porto'],
  },
];

const propertyTypes = [
  'Apartment',
  'Apartment',
  'Apartment',
  'House',
  'Penthouse',
  'Studio',
  'Townhouse',
  'Villa',
  'Villa',
  'Land',
];
const names = [
  'Alder',
  'Aster',
  'Banyan',
  'Cedar',
  'Crescent',
  'Dune',
  'Elm',
  'Fern',
  'Grove',
  'Harbour',
  'Haven',
  'Juniper',
  'Kestrel',
  'Linden',
  'Marlowe',
  'Meadow',
  'Meridian',
  'Northline',
  'Olive',
  'Orchard',
  'Parkwell',
  'Riverstone',
  'Sage',
  'Solstice',
  'Stillwater',
  'Terra',
  'Vale',
  'Westmere',
  'Willow',
  'Wren',
];
const features = [
  ['Balcony', 'Built-in storage', 'Secure entry'],
  ['Garden', 'Outdoor dining', 'Private parking'],
  ['Pool', 'Fitness room', 'Concierge'],
  ['Terrace', 'Open-plan kitchen', 'Natural light'],
  ['Courtyard', 'Guest suite', 'Landscaped grounds'],
  ['Study', 'Smart-home controls', 'Covered parking'],
  ['City views', 'Residents’ lounge', 'Lift access'],
  ['Waterfront outlook', 'Private terrace', 'Secure parking'],
  ['Solar-ready', 'Garden', 'Flexible living space'],
  ['Development potential', 'Road access', 'Open land'],
];

function marketForListing(number) {
  if (number <= 6) {
    const country = number === 3 ? 'United Arab Emirates' : 'India';
    return { country, code: country === 'India' ? 'IN' : 'AE', preserve: true };
  }
  let first = 7;
  for (const market of markets) {
    if (number < first + market.count) return { ...market, localIndex: number - first };
    first += market.count;
  }
  throw new Error('LISTING_MARKET_PLAN_MISMATCH');
}

function builderIndicesFor(market) {
  const end = { IN: 7, US: 11, GB: 14, AE: 17, AU: 19, CA: 21, ES: 22, PT: 23 }[market.code];
  const start = { IN: 0, US: 7, GB: 11, AE: 14, AU: 17, CA: 19, ES: 21, PT: 22 }[market.code];
  return Array.from({ length: end - start }, (_, i) => start + i);
}

function ownerForListing(number) {
  if (number === 3) return builders[1];
  if (number <= 6) return builders[0];
  const market = marketForListing(number);
  const indices = builderIndicesFor(market);
  return builders[indices[market.localIndex % indices.length]];
}

function normalized(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function storagePath(key) {
  if (!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(?:jpg|png|webp|mp4)$/.test(key))
    throw new Error('INVALID_LOCAL_MEDIA_KEY');
  const path = resolve(assetRoot, ...key.split('/'));
  if (!path.startsWith(`${assetRoot}${sep}`)) throw new Error('MEDIA_PATH_OUTSIDE_LOCAL_ROOT');
  return path;
}

async function storeBytes(key, bytes, signature) {
  if (!bytes.length || bytes.length > 30 * 1024 * 1024) throw new Error('MEDIA_SIZE_INVALID');
  if (!signature(bytes)) throw new Error('MEDIA_SIGNATURE_INVALID');
  const path = storagePath(key);
  await mkdir(dirname(path), { recursive: true });
  try {
    const existing = await readFile(path);
    if (sha256(existing) !== sha256(bytes)) throw new Error('EXISTING_MEDIA_FILE_MISMATCH');
    return;
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const temporary = `${path}.partial-${process.pid}`;
  await writeFile(temporary, bytes, { flag: 'wx' });
  await rename(temporary, path);
}

function validJpeg(bytes) {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function validPng(bytes) {
  return (
    bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  );
}

function validWebp(bytes) {
  return (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  );
}

function validMp4(bytes) {
  return bytes.length > 12 && bytes.toString('ascii', 4, 8) === 'ftyp';
}

function pexelsUrl(asset) {
  const url = new URL(asset.directUrl);
  if (url.hostname !== 'images.pexels.com' || !url.pathname.startsWith(`/photos/${asset.id}/`))
    throw new Error('UNEXPECTED_PEXELS_IMAGE_URL');
  url.searchParams.set('w', '1200');
  url.searchParams.set('dpr', '1');
  url.searchParams.set('auto', 'compress');
  return url;
}

async function fetchCover(asset) {
  const idNumber = Number(asset.id);
  if (!Number.isSafeInteger(idNumber) || idNumber <= 0) throw new Error('INVALID_PEXELS_ID');
  const response = await fetch(pexelsUrl(asset), { signal: AbortSignal.timeout(60_000) });
  const mimeType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (!response.ok || !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType))
    throw new Error(`PEXELS_IMAGE_UNAVAILABLE_${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const formats = [
    { mimeType: 'image/jpeg', extension: 'jpg', valid: validJpeg },
    { mimeType: 'image/png', extension: 'png', valid: validPng },
    { mimeType: 'image/webp', extension: 'webp', valid: validWebp },
  ];
  const detected = formats.find((format) => format.valid(bytes));
  if (bytes.length > 8 * 1024 * 1024 || !detected || detected.mimeType !== mimeType)
    throw new Error('PEXELS_IMAGE_INVALID');
  return { bytes, ...detected };
}

async function concurrency(items, limit, worker) {
  let next = 0;
  let completed = 0;
  const errors = [];
  const runners = Array.from({ length: limit }, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      try {
        await worker(items[index], index);
      } catch (error) {
        errors.push({ index, code: error?.message ?? 'DOWNLOAD_FAILED' });
      }
      completed++;
      if (completed % 25 === 0 || completed === items.length)
        console.log(`Prepared ${completed}/${items.length} distinct demo covers.`);
    }
  });
  await Promise.all(runners);
  if (errors.length)
    throw new Error(
      `COVER_DOWNLOADS_FAILED_${errors.length}_FIRST_${errors[0].index + 1}_${errors[0].code}`,
    );
}

async function writeMediaFiles(coverManifest, videoManifest) {
  const hashes = new Set();
  const media = [];
  let previousManifest = [];
  try {
    previousManifest = JSON.parse(await readFile(reportPath, 'utf8')).assets ?? [];
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const previousByPexelsId = new Map(
    previousManifest
      .filter((item) => /^\d+$/.test(item.source?.id ?? ''))
      .map((item) => [item.source.id, item]),
  );
  await concurrency(coverManifest.assets, 8, async (asset, index) => {
    const propertyNumber = index + 1;
    const id = stableId('d2100000', propertyNumber);
    const owner = ownerForListing(propertyNumber);
    const url = pexelsUrl(asset);
    const previous = previousByPexelsId.get(asset.id);
    let extension = previous?.storageKey?.split('.').at(-1) ?? 'jpg';
    let contentType = previous?.contentType ?? 'image/jpeg';
    let bytes;
    try {
      bytes = await readFile(storagePath(`${owner.id}/${id}.${extension}`));
      const valid =
        extension === 'jpg'
          ? validJpeg(bytes)
          : extension === 'png'
            ? validPng(bytes)
            : extension === 'webp'
              ? validWebp(bytes)
              : false;
      if (!valid) throw new Error('EXISTING_COVER_INVALID');
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
      const downloaded = await fetchCover(asset);
      bytes = downloaded.bytes;
      extension = downloaded.extension;
      contentType = downloaded.mimeType;
      await storeBytes(`${owner.id}/${id}.${extension}`, bytes, downloaded.valid);
    }
    const checksum = sha256(bytes);
    if (hashes.has(checksum)) throw new Error('DUPLICATE_PHOTO_CONTENT');
    hashes.add(checksum);
    media[index] = {
      id,
      propertyId: stableId('d1000000', propertyNumber),
      ownerId: owner.id,
      storageKey: `${owner.id}/${id}.${extension}`,
      contentType,
      sizeBytes: bytes.length,
      checksum,
      altText: String(asset.alt ?? 'Illustrative residential architecture').slice(0, 500),
      caption: 'Illustrative stock photo — not this property. Source: Pexels.',
      category: /garden|exterior|house|building|home|landscape|villa/i.test(asset.alt ?? '')
        ? 'Exterior'
        : 'Interior',
      source: {
        id: asset.id,
        pageUrl: asset.pageUrl,
        photographer: asset.photographer ?? null,
        licenseUrl: asset.licenseUrl,
      },
      sourceUrl: url.toString(),
    };
  });

  for (let i = 0; i < videoManifest.assets.length; i++) {
    const source = videoManifest.assets[i];
    const propertyNumber = i + 1;
    const id = stableId('d2200000', i + 1);
    const owner = ownerForListing(propertyNumber);
    const sourcePath = resolve(researchRoot, source.filename);
    const bytes = await readFile(sourcePath);
    if (!validMp4(bytes) || bytes.length > 30 * 1024 * 1024)
      throw new Error(`DEMO_VIDEO_INVALID_${source.filename}`);
    await storeBytes(`${owner.id}/${id}.mp4`, bytes, validMp4);
    media.push({
      id,
      propertyId: stableId('d1000000', propertyNumber),
      ownerId: owner.id,
      storageKey: `${owner.id}/${id}.mp4`,
      contentType: 'video/mp4',
      sizeBytes: bytes.length,
      checksum: sha256(bytes),
      kind: 'video',
      caption: 'Illustrative stock video — not this property. Source: Pexels.',
      source: {
        id: source.asset_id,
        pageUrl: source.source_page_url,
        photographer: source.credit,
        licenseUrl: source.license_url,
      },
    });
  }

  const photoHashes = media
    .filter((item) => item.contentType.startsWith('image/'))
    .map((item) => item.checksum);
  if (photoHashes.length !== 300 || new Set(photoHashes).size !== 300)
    throw new Error('DEMO_PHOTO_DISTINCTNESS_CHECK_FAILED');
  await writeFile(
    reportPath,
    `${JSON.stringify({ generatedAt: new Date().toISOString(), fictionalDemoOnly: true, imageCount: 300, videoCount: 3, assets: media }, null, 2)}\n`,
  );
  return media;
}

function marketForTargetNumber(number) {
  if (number <= 6) return number === 3 ? markets[3] : markets[0];
  let start = 7;
  for (const market of markets) {
    if (number < start + market.count) return { ...market, localIndex: number - start };
    start += market.count;
  }
  throw new Error('MARKET_ASSIGNMENT_OUT_OF_RANGE');
}

function regionForListing(number, market) {
  if (number <= 6) return 0;
  let start = 7;
  for (const candidate of markets) {
    if (candidate.code === market.code) return number - start;
    start += candidate.count;
  }
  return 0;
}

function currencyFor(code) {
  return { IN: 'INR', US: 'USD', GB: 'GBP', AE: 'AED', AU: 'USD', CA: 'USD', ES: 'EUR', PT: 'EUR' }[
    code
  ];
}

function currencyBounds(code, type) {
  const typeFactor = {
    Apartment: 1,
    House: 1.3,
    Land: 0.6,
    Penthouse: 1.9,
    Studio: 0.7,
    Townhouse: 1.15,
    Villa: 1.8,
  }[type];
  const base =
    {
      IN: 10_000_000,
      US: 550_000,
      GB: 375_000,
      AE: 1_100_000,
      AU: 480_000,
      CA: 400_000,
      ES: 280_000,
      PT: 220_000,
    }[code] * typeFactor;
  return Math.round((base * (0.85 + (numberHash(code, type) % 31) / 100)) / 1000) * 1000;
}

function numberHash(a, b) {
  let value = 0;
  for (const character of `${a}:${b}`) value = (value * 31 + character.charCodeAt(0)) >>> 0;
  return value;
}

function titleFor(number, city, type) {
  return `${names[(number - 1) % names.length]} ${type === 'Land' ? 'Land Parcel' : type === 'Studio' ? 'Studio' : type === 'Penthouse' ? 'Penthouse' : 'Residence'} · ${city}`;
}

function listingFields(number, market, city, type) {
  const seed = createHash('sha256').update(`luxora-client-demo-v1:${number}`).digest();
  const beds =
    type === 'Land'
      ? 0
      : type === 'Studio'
        ? 1
        : 2 + (seed[0] % (type === 'Villa' || type === 'Penthouse' ? 4 : 3));
  const baths = type === 'Land' ? 0 : Math.max(1, Math.min(5, beds + (seed[1] % 2)));
  const ftBased = ['IN', 'US', 'GB', 'AE', 'CA'].includes(market.code);
  const unit = ftBased ? 'sqft' : 'sqm';
  const amount =
    type === 'Land'
      ? String(1_000 + (seed.readUInt16BE(2) % 30_000))
      : String((ftBased ? 650 : 60) + (seed.readUInt16BE(2) % (ftBased ? 4_500 : 450)));
  const basis = type === 'Land' ? 'plot' : seed[3] % 2 ? 'built_up' : 'carpet';
  const featureSet = features[seed[4] % features.length];
  const description = `Fictional client-presentation listing for an imagined ${type.toLowerCase()} in ${city}, with ${featureSet.slice(0, 2).join(' and ').toLowerCase()} and approximately ${amount} ${unit} of ${basis === 'plot' ? 'plot area' : 'internal area'}. This is illustrative demo content only; the home, address, features and asking price are invented, unverified and not offered for sale.`;
  const statusFeatures = type === 'Land' ? features[9] : featureSet;
  const areaSpecs = [{ amount, unit, basis }];
  if (type === 'Land')
    areaSpecs.push({ amount: String(1 + (seed[5] % 8)), unit: 'acre', basis: 'plot' });
  if (number <= 6) throw new Error('EXISTING_WORKFLOW_FIXTURE_SHOULD_STAY_UNCHANGED');
  const price =
    currencyBounds(market.code, type) +
    (seed.readUInt16BE(4) % 80) * (market.code === 'IN' ? 100_000 : 5_000);
  return {
    title: titleFor(number, city, type),
    description,
    propertyType: type,
    bedrooms: beds,
    bathrooms: baths,
    features: statusFeatures,
    priceCurrency: currencyFor(market.code),
    priceAmount: (Math.round(price * 100) / 100).toFixed(2),
    street: 'Illustrative demo address',
    zip: 'DEMO',
    specifications: {
      areas: areaSpecs,
      addressVisibility: 'approximate',
      verificationStatus: 'unverified',
      ...(type === 'Land'
        ? {}
        : {
            constructionStatus: 'ready',
            furnishing: seed[6] % 2 ? 'unfurnished' : 'part_furnished',
          }),
    },
  };
}

async function seedDatabase(media) {
  const client = new Client({
    connectionString: databaseUrl,
    application_name: 'luxora-client-demo-local-seed',
  });
  await client.connect();
  try {
    await client.query('begin');
    const database = await client.query('select current_database() as name');
    if (database.rows[0]?.name !== 'luxora_estates_local')
      throw new Error('LOCAL_DATABASE_NAME_MISMATCH');
    const propertyRows = await client.query(
      "select id,title,owner_id,status from properties where id::text like 'd1000000-0000-4000-8000-%' order by right(id::text,12)::int",
    );
    if (propertyRows.rowCount !== 300) throw new Error('EXPECTED_300_EXISTING_DEMO_PROPERTY_IDS');
    for (let i = 0; i < 300; i++) {
      const row = propertyRows.rows[i];
      if (row.id !== stableId('d1000000', i + 1))
        throw new Error('UNEXPECTED_OR_NON_DEMO_PROPERTY_IN_TARGET_SET');
    }

    const ids = [
      ...builders.map((b) => b.id),
      ...builders.map((b) => b.orgId),
      ...builders.map((b) => b.membershipId),
      ...media.map((item) => item.id),
    ];
    const collisions = await client.query(
      "select 'users' as table_name,id::text as id from users where id=any($1::uuid[]) union all select 'organizations',id::text from organizations where id=any($1::uuid[]) union all select 'organization_memberships',id::text from organization_memberships where id=any($1::uuid[]) union all select 'media_assets',id::text from media_assets where id=any($1::uuid[]) union all select 'property_media',id::text from property_media where id=any($1::uuid[])",
      [ids],
    );
    const existingAllowed = new Map();
    for (const builder of builders) {
      existingAllowed.set(builder.id, 'users');
      existingAllowed.set(builder.orgId, 'organizations');
      existingAllowed.set(builder.membershipId, 'organization_memberships');
    }
    for (const item of media) {
      existingAllowed.set(item.id, 'media_assets');
      // The same asset id is intentionally shared by its owner-bound property_media row.
      existingAllowed.set(`${item.id}:property_media`, 'property_media');
    }
    const unexpected = collisions.rows.filter((row) => {
      const expected =
        row.table_name === 'property_media'
          ? existingAllowed.get(`${row.id}:property_media`)
          : existingAllowed.get(row.id);
      return expected !== row.table_name;
    });
    if (unexpected.length) throw new Error('DEMO_SEED_ID_COLLISION');

    const canonical = new Map();
    for (const market of markets) {
      for (const cityName of market.cities) {
        const alias = normalized(cityName);
        const result = await client.query(
          'select c.id::text as id,c.name,c.country,c.country_code from location_cities c join location_aliases a on a.city_id=c.id where a.normalized_name=$1 and c.country_code=$2 order by c.population desc,c.name,c.region_code,c.geonames_id limit 1',
          [alias, market.code],
        );
        if (result.rowCount !== 1)
          throw new Error(`CANONICAL_CITY_NOT_FOUND_${market.code}_${alias}`);
        canonical.set(`${market.code}:${alias}`, result.rows[0]);
      }
    }

    for (const builder of builders) {
      const profile = originalBuilders.some((old) => old.id === builder.id)
        ? await client.query(
            "select id from users where id=$1 and role='builder' and email like '%@example.test' and deleted_at is null",
            [builder.id],
          )
        : { rowCount: 0 };
      if (originalBuilders.some((old) => old.id === builder.id) && profile.rowCount !== 1)
        throw new Error('EXPECTED_EXISTING_LOCAL_DEMO_BUILDER');
      await client.query(
        `insert into users(id,name,email,password_hash,role,phone,bio,company,specializations,email_verified_at)
         values($1,$2,$3,null,'builder',null,$4,$5,$6::jsonb,null)
         on conflict(id) do update set bio=excluded.bio,company=excluded.company,specializations=excluded.specializations,phone=null
         where users.role='builder' and users.deleted_at is null`,
        [
          builder.id,
          builder.name,
          builder.email,
          'Fictional demo builder profile. This is not a real estate agency or a verified seller.',
          builder.company,
          JSON.stringify(builder.specializations),
        ],
      );
      await client.query(
        `insert into organizations(id,owner_id,name,legal_name,country_code,website,registration_reference,verified_at)
         values($1,$2,$3,$4,$5,null,null,null)
         on conflict(id) do update set name=excluded.name,legal_name=excluded.legal_name,country_code=excluded.country_code,verified_at=null,deleted_at=null
         where organizations.owner_id=excluded.owner_id`,
        [
          builder.orgId,
          builder.id,
          builder.company,
          `${builder.company} — fictional demo profile`,
          builder.code,
        ],
      );
      await client.query(
        `insert into organization_memberships(id,organization_id,user_id,role)
         values($1,$2,$3,'owner') on conflict(id) do update set organization_id=excluded.organization_id,user_id=excluded.user_id,role='owner',revoked_at=null`,
        [builder.membershipId, builder.orgId, builder.id],
      );
    }

    let propertyNumber = 1;
    for (const original of propertyRows.rows) {
      const builder = ownerForListing(propertyNumber);
      const market = marketForTargetNumber(propertyNumber);
      let city;
      if (propertyNumber <= 6) {
        const existingCity = await client.query(
          'select id::text as id,name,country,country_code from location_cities where lower(name)=lower((select city from properties where id=$1)) and country_code=$2 limit 1',
          [original.id, market.code],
        );
        if (existingCity.rowCount !== 1) throw new Error('EXISTING_FIXTURE_CITY_NOT_CANONICAL');
        city = existingCity.rows[0];
      } else {
        const localIndex = regionForListing(propertyNumber, market);
        const cityName = market.cities[localIndex % market.cities.length];
        city = canonical.get(`${market.code}:${normalized(cityName)}`);
      }
      if (propertyNumber <= 6) {
        await client.query(
          `update properties set title=regexp_replace(title,'^\\[DEMO\\]\\s*',''),organization_id=$2,city_id=$3,street='Illustrative demo address',zip='DEMO',latitude=null,longitude=null,specifications=jsonb_set(specifications,'{addressVisibility}','"approximate"'::jsonb,true),updated_at=now() where id=$1`,
          [original.id, builder.orgId, city.id],
        );
      } else {
        const type = propertyTypes[(propertyNumber - 1) % propertyTypes.length];
        const fields = listingFields(propertyNumber, market, city.name, type);
        const builderIndices = builderIndicesFor(market);
        const assignedBuilder = builders[builderIndices[market.localIndex % builderIndices.length]];
        await client.query(
          `update properties set owner_id=$2,organization_id=$3,title=$4,description=$5,property_type=$6,street=$7,city=$8,country=$9,zip=$10,latitude=null,longitude=null,city_id=$11,bedrooms=$12,bathrooms=$13,features=$14::jsonb,price_mode='fixed',price_currency=$15,price_amount=$16,price_minimum=null,price_maximum=null,legacy_price_text=null,specifications=$17::jsonb,updated_at=now()
           where id=$1`,
          [
            original.id,
            assignedBuilder.id,
            assignedBuilder.orgId,
            fields.title,
            fields.description,
            fields.propertyType,
            fields.street,
            city.name,
            city.country,
            fields.zip,
            city.id,
            fields.bedrooms,
            fields.bathrooms,
            JSON.stringify(fields.features),
            fields.priceCurrency,
            fields.priceAmount,
            JSON.stringify(fields.specifications),
          ],
        );
        if (assignedBuilder.id !== builder.id) throw new Error('MEDIA_OWNER_ASSIGNMENT_MISMATCH');
      }
      propertyNumber++;
    }

    const workflowDemoIds = propertyRows.rows.slice(0, 6).map((row) => row.id);
    const demoAddress = JSON.stringify({
      street: 'Illustrative demo address',
      zip: 'DEMO',
      latitude: null,
      longitude: null,
    });
    await client.query(
      "update property_edit_requests set prior_state=coalesce(prior_state,'{}'::jsonb)||$2::jsonb,proposed_state=coalesce(proposed_state,'{}'::jsonb)||$2::jsonb where property_id=any($1::uuid[])",
      [workflowDemoIds, demoAddress],
    );
    await client.query(
      "update property_deletion_requests set prior_state=coalesce(prior_state,'{}'::jsonb)||$2::jsonb where property_id=any($1::uuid[])",
      [workflowDemoIds, demoAddress],
    );
    await client.query(
      "update listing_revisions set snapshot=coalesce(snapshot,'{}'::jsonb)||$2::jsonb where property_id=any($1::uuid[])",
      [workflowDemoIds, demoAddress],
    );

    for (const item of media) {
      await client.query(
        `insert into media_assets(id,owner_id,storage_key,mime_type,size_bytes,checksum,rights_confirmed)
         values($1,$2,$3,$4,$5,$6,true)
         on conflict(id) do update set owner_id=excluded.owner_id,storage_key=excluded.storage_key,mime_type=excluded.mime_type,size_bytes=excluded.size_bytes,checksum=excluded.checksum,rights_confirmed=true`,
        [item.id, item.ownerId, item.storageKey, item.contentType, item.sizeBytes, item.checksum],
      );
      await client.query(
        `insert into property_media(id,asset_id,property_id,owner_id,url,kind,upload_status,room_type,display_order,alt_text,caption,category)
         values($1,$1,$2,$3,$4,$5,'uploaded',$6,$7,$8,$9,$10)
         on conflict(id) do update set asset_id=excluded.asset_id,property_id=excluded.property_id,owner_id=excluded.owner_id,url=excluded.url,kind=excluded.kind,upload_status='uploaded',room_type=excluded.room_type,display_order=excluded.display_order,alt_text=excluded.alt_text,caption=excluded.caption,category=excluded.category`,
        [
          item.id,
          item.propertyId,
          item.ownerId,
          item.storageKey,
          item.contentType.startsWith('image/') ? 'image' : 'video',
          item.contentType.startsWith('image/') ? item.category : 'Video tour',
          item.contentType.startsWith('image/') ? 0 : 2,
          item.altText ?? null,
          item.caption,
          item.category ?? 'Video',
        ],
      );
    }

    await client.query(
      "update property_media old set property_id=null,display_order=null,category='Reserved workflow fixture attachment' from properties p where old.property_id=p.id and p.id::text like 'd1000000-0000-4000-8000-%' and old.id::text like 'd2000000-0000-4000-8000-%' and old.kind='image'",
    );
    const result = await client.query(`
      select count(*)::int as total,
        count(*) filter(where p.country='India')::int as india,
        count(*) filter(where p.country<>'India')::int as international,
        count(distinct p.city_id)::int as canonical_cities,
        count(distinct p.owner_id)::int as distinct_builders,
        count(*) filter(where left(p.title,7)='[DEMO] ')::int as visible_demo_prefixes,
        count(*) filter(where lower(p.description) like '%demo%' or lower(p.description) like '%fictional%')::int as disclosed_demo_listings
      from properties p where p.id::text like 'd1000000-0000-4000-8000-%'
    `);
    const byCountry = await client.query(
      "select country,count(*)::int as count from properties where id::text like 'd1000000-0000-4000-8000-%' group by country order by country",
    );
    const mediaCheck = await client.query(
      "select count(distinct pm.property_id)::int as covered,count(*) filter(where pm.kind='image')::int as images,count(*) filter(where pm.kind='video')::int as videos,count(distinct ma.checksum) filter(where pm.kind='image')::int as distinct_image_content,count(*) filter(where ma.rights_confirmed)::int as rights_confirmed from property_media pm join media_assets ma on ma.id=pm.asset_id where pm.id::text like 'd21%0000-0000-4000-8000-%' or pm.id::text like 'd22%0000-0000-4000-8000-%'",
    );
    const builderCount = await client.query(
      "select count(*)::int as total from users where id=any($1::uuid[]) and role='builder' and email like '%@example.test' and deleted_at is null",
      [builders.map((builder) => builder.id)],
    );
    if (
      result.rows[0].total !== 300 ||
      result.rows[0].india !== 100 ||
      result.rows[0].international !== 200 ||
      result.rows[0].canonical_cities < 40 ||
      result.rows[0].distinct_builders !== 23 ||
      result.rows[0].visible_demo_prefixes !== 0 ||
      result.rows[0].disclosed_demo_listings !== 300 ||
      mediaCheck.rows[0].covered !== 300 ||
      mediaCheck.rows[0].images !== 300 ||
      mediaCheck.rows[0].videos !== 3 ||
      mediaCheck.rows[0].distinct_image_content !== 300 ||
      mediaCheck.rows[0].rights_confirmed !== 303 ||
      builderCount.rows[0].total !== 23
    )
      throw new Error('LOCAL_DEMO_POST_SEED_VERIFICATION_FAILED');

    await client.query('commit');
    const listings = await client.query(`
      select p.id,p.title,p.description,p.property_type as "propertyType",p.listing_type as "listingType",p.status,p.city,p.country,p.city_id as "cityId",p.price_currency as "priceCurrency",p.price_amount as "priceAmount",p.bedrooms,p.bathrooms,p.features,p.specifications,u.company as "builder",p.organization_id as "organizationId",
       (select json_agg(json_build_object('id',pm.id,'kind',pm.kind,'altText',pm.alt_text,'caption',pm.caption,'category',pm.category,'displayOrder',pm.display_order,'url','/api/v1/media/'||pm.id||'/content.'||split_part(pm.url,'.',array_length(string_to_array(pm.url,'.'),1))) order by pm.display_order,pm.created_at) from property_media pm join media_assets ma on ma.id=pm.asset_id where pm.property_id=p.id and ma.rights_confirmed=true and pm.id::text like 'd2%0000-0000-4000-8000-%') as "demoMedia"
      from properties p join users u on u.id=p.owner_id where p.id::text like 'd1000000-0000-4000-8000-%' order by p.id
    `);
    const sourceById = new Map(media.map((item) => [item.id, item.source]));
    const output = listings.rows.map((listing) => ({
      ...listing,
      fictionalDemoOnly: true,
      listingNote: 'Illustrative client demo only. Not a real property or offer.',
      mediaSources: (listing.demoMedia ?? []).map((entry) => ({
        ...entry,
        source: sourceById.get(entry.id) ?? null,
      })),
    }));
    const dataset = {
      generatedAt: new Date().toISOString(),
      fictionalDemoOnly: true,
      counts: result.rows[0],
      byCountry: byCountry.rows,
      listings: output,
    };
    await writeFile(
      outputPath,
      await format(`${JSON.stringify(dataset)}\n`, { filepath: outputPath }),
    );
    return {
      counts: result.rows[0],
      byCountry: byCountry.rows,
      media: mediaCheck.rows[0],
      builderProfiles: builderCount.rows[0].total,
      datasetManifest: outputPath,
    };
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

async function exportBuilders() {
  const dataset = {
    generatedAt: new Date().toISOString(),
    fictionalDemoOnly: true,
    builders: builders.map((builder) => ({
      id: builder.id,
      name: builder.name,
      email: builder.email,
      company: builder.company,
      country: builder.country,
      countryCode: builder.code,
      specializations: builder.specializations,
      organizationId: builder.orgId,
      membershipId: builder.membershipId,
      bio: 'Fictional client-presentation profile. Not a real estate agency or verified seller.',
      legalName: `${builder.company} — fictional demo profile`,
    })),
  };
  await writeFile(
    buildersOutputPath,
    await format(`${JSON.stringify(dataset)}\n`, { filepath: buildersOutputPath }),
  );
  console.log(JSON.stringify({ localOnly: true, databaseAccessed: false, builderProfiles: 23 }));
}

async function main() {
  if (process.argv[2] === 'export-builders') return exportBuilders();
  requireLocalTarget();
  const coverManifest = JSON.parse(await readFile(coverPath, 'utf8'));
  const research = JSON.parse(
    await readFile(
      resolve(projectRoot, 'data/research/2026-10-25/illustrative-media.json'),
      'utf8',
    ),
  );
  const videos = research.assets.filter((asset) => asset.kind === 'video');
  if (
    coverManifest.assets?.length !== 300 ||
    new Set(coverManifest.assets.map((asset) => asset.id)).size !== 300 ||
    videos.length !== 3
  )
    throw new Error('EXPECTED_300_UNIQUE_PHOTOS_AND_3_RESEARCHED_VIDEOS');
  const media = await writeMediaFiles(coverManifest, { assets: videos });
  const result = await seedDatabase(media);
  console.log(JSON.stringify({ localOnly: true, fictionalDemoOnly: true, ...result }, null, 2));
}

try {
  await main();
} catch (error) {
  console.error(
    'Client demo preparation failed; no remote database is permitted. Error code:',
    error?.message ?? 'LOCAL_DEMO_SETUP_ERROR',
  );
  process.exitCode = 1;
}
