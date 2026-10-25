import { createReadStream, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from 'dotenv';
import { Pool } from 'pg';
import { normalizeLocationName, canonicalCountry } from '@luxora/contracts';
import { hostedTarget } from './hosted-target.mjs';

const args = process.argv.slice(2);
const envFile = args.find((arg) => arg.startsWith('--env-file='))?.slice('--env-file='.length);
const referenceOnly = args.includes('--reference-only');
if (
  args.some(
    (arg) => arg.startsWith('--') && arg !== '--reference-only' && !arg.startsWith('--env-file='),
  )
)
  throw new Error('Unknown location importer option.');
const positional = args.filter((arg) => !arg.startsWith('--'));
config({ path: envFile ? resolve(envFile) : ['.env.local', '.env'], quiet: true });
const directory = resolve(positional[0] ?? '../../.artifacts/geonames');
const sourceFile = positional[1] ?? 'cities500.txt';
if (!/^[A-Za-z0-9_-]+\.txt$/.test(sourceFile))
  throw new Error('Supply an extracted GeoNames filename.');
for (const name of [sourceFile, 'countryInfo.txt', 'admin1CodesASCII.txt'])
  if (!existsSync(join(directory, name))) throw new Error(`Missing GeoNames file: ${name}`);
let connectionString = process.env.DATABASE_URL;
let ssl;
if (process.env.APP_ENV === 'local') {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('A valid DATABASE_URL is required.');
  }
  if (
    process.env.NODE_ENV !== 'development' ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/luxora_estates_local' ||
    url.search ||
    url.hash
  )
    throw new Error('Local import requires development and localhost/luxora_estates_local.');
} else {
  const target = hostedTarget(process.env);
  if (
    process.env.RELEASE_CONFIRM !== `locations:${target.ref}` ||
    process.env.RELEASE_BACKUP_CONFIRMED !== target.ref
  )
    throw new Error(
      'Hosted import requires project-specific locations confirmation and backup acknowledgement.',
    );
  connectionString = target.connectionString;
  ssl = {
    rejectUnauthorized: true,
    ...(process.env.DB_TLS_CA_FILE ? { ca: readFileSync(process.env.DB_TLS_CA_FILE, 'utf8') } : {}),
  };
}
const countryNames = new Map(
  readFileSync(join(directory, 'countryInfo.txt'), 'utf8')
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const f = line.split('\t');
      return [f[0], f[4]];
    }),
);
const regionNames = new Map(
  readFileSync(join(directory, 'admin1CodesASCII.txt'), 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const f = line.split('\t');
      return [f[0], f[1]];
    }),
);
const pool = new Pool({ connectionString, ...(ssl ? { ssl } : {}), max: 1 });
let client;
let imported = 0;
const displayOverrides = new Map([[1277333, 'Bengaluru']]);
async function batch(rows) {
  await client.query('BEGIN');
  try {
    await client.query(
      `INSERT INTO location_cities AS existing(id,geonames_id,name,region,region_code,country,country_code,latitude,longitude,population)
      SELECT id::uuid,geonames_id,name,region,region_code,country,country_code,latitude,longitude,population
      FROM jsonb_to_recordset($1::jsonb) AS r(id text,geonames_id int,name text,region text,region_code text,country text,country_code text,latitude numeric,longitude numeric,population int)
      ON CONFLICT(geonames_id) DO UPDATE SET name=excluded.name,region=excluded.region,region_code=excluded.region_code,
        country=excluded.country,country_code=excluded.country_code,latitude=excluded.latitude,longitude=excluded.longitude,population=excluded.population
      WHERE (existing.name,existing.region,existing.region_code,existing.country,existing.country_code,existing.latitude,existing.longitude,existing.population)
        IS DISTINCT FROM (excluded.name,excluded.region,excluded.region_code,excluded.country,excluded.country_code,excluded.latitude,excluded.longitude,excluded.population)`,
      [JSON.stringify(rows)],
    );
    await client.query(
      `INSERT INTO location_aliases(city_id,normalized_name)
      SELECT DISTINCT c.id,a.name FROM jsonb_to_recordset($1::jsonb) AS r(geonames_id int,aliases jsonb)
      JOIN location_cities c ON c.geonames_id=r.geonames_id
      CROSS JOIN LATERAL jsonb_array_elements_text(r.aliases) AS a(name)
      ON CONFLICT(city_id,normalized_name) DO NOTHING`,
      [JSON.stringify(rows)],
    );
    await client.query('COMMIT');
    imported += rows.length;
    if (imported % 10000 === 0) console.log(JSON.stringify({ imported, referenceOnly }));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
const distanceKm = (lat1, lon1, lat2, lon2) => {
  const rad = (n) => (n * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
};
try {
  client = await pool.connect();
  const identity = await client.query('select current_database() as name');
  if (process.env.APP_ENV === 'local' && identity.rows[0].name !== 'luxora_estates_local')
    throw new Error('Wrong local database.');
  const input = createInterface({
    input: createReadStream(join(directory, sourceFile)),
    crlfDelay: Infinity,
  });
  let rows = [];
  for await (const line of input) {
    const f = line.split('\t');
    if (f.length < 19 || f[6] !== 'P' || !countryNames.has(f[8])) continue;
    const id = Number(f[0]);
    const name = displayOverrides.get(id) ?? f[1];
    rows.push({
      id: randomUUID(),
      geonames_id: id,
      name,
      region: regionNames.get(`${f[8]}.${f[10]}`) ?? f[10],
      region_code: f[10],
      country: countryNames.get(f[8]),
      country_code: f[8],
      latitude: Number(f[4]),
      longitude: Number(f[5]),
      population: Math.min(2147483647, Number(f[14]) || 0),
      aliases: [
        ...new Set(
          [name, f[1], f[2], ...f[3].split(',')].map(normalizeLocationName).filter(Boolean),
        ),
      ],
    });
    if (rows.length >= 1000) {
      await batch(rows);
      rows = [];
    }
  }
  if (rows.length) await batch(rows);
  await client.query('ANALYZE location_cities');
  await client.query('ANALYZE location_aliases');
  const unresolved = [];
  let matched = 0;
  if (!referenceOnly) {
    // Display labels follow the referenced identity; property coordinates and city UUIDs stay intact.
    for (const table of ['properties', 'organization_offices', 'developments', 'real_assets']) {
      await client.query(`update ${table} record set city=city.name,country=city.country from location_cities city
      where record.city_id=city.id and (record.city,record.country) is distinct from (city.name,city.country)`);
    }
    const properties = await client.query(
      'select id,city,country,latitude,longitude from properties where city_id is null',
    );
    for (const property of properties.rows) {
      const country = canonicalCountry(property.country);
      const candidates = await client.query(
        `SELECT c.* FROM location_cities c JOIN location_aliases a ON a.city_id=c.id
      WHERE a.normalized_name=$1 AND (c.country_code=$2 OR lower(c.country)=lower($3))`,
        [normalizeLocationName(property.city), country.code, country.label],
      );
      // Never choose a nearest city solely by distance: an exact name/alias and country are mandatory.
      const verified = candidates.rows.filter(
        (city) =>
          property.latitude !== null &&
          property.longitude !== null &&
          distanceKm(
            Number(property.latitude),
            Number(property.longitude),
            Number(city.latitude),
            Number(city.longitude),
          ) <= 100,
      );
      if (verified.length === 1) {
        const city = verified[0];
        const updated = await client.query(
          `update properties set city_id=$1,city=$2,country=$3 where id=$4 and city_id is null
          and city=$5 and country=$6 and latitude is not distinct from $7::numeric and longitude is not distinct from $8::numeric`,
          [
            city.id,
            city.name,
            city.country,
            property.id,
            property.city,
            property.country,
            property.latitude,
            property.longitude,
          ],
        );
        if (updated.rowCount === 1) matched++;
        else
          unresolved.push({
            kind: 'property',
            id: property.id,
            city: property.city,
            country: property.country,
            reason: 'record_changed_during_import',
          });
      } else
        unresolved.push({
          kind: 'property',
          id: property.id,
          city: property.city,
          country: property.country,
          reason:
            verified.length > 1
              ? 'ambiguous'
              : !candidates.rows.length
                ? 'unknown_name'
                : property.latitude === null || property.longitude === null
                  ? 'coordinates_missing'
                  : 'coordinates_disagree',
        });
    }
    // These records have no coordinates: only an unambiguous exact alias within a country can be linked.
    for (const table of ['organization_offices', 'developments', 'real_assets']) {
      const records = await client.query(
        `select id,city,country from ${table} where city_id is null`,
      );
      for (const record of records.rows) {
        const country = canonicalCountry(record.country);
        const candidates = await client.query(
          `select c.* from location_cities c join location_aliases a on a.city_id=c.id
        where a.normalized_name=$1 and (c.country_code=$2 or lower(c.country)=lower($3))`,
          [normalizeLocationName(record.city), country.code, country.label],
        );
        if (candidates.rows.length === 1) {
          const city = candidates.rows[0];
          const updated = await client.query(
            `update ${table} set city_id=$1,city=$2,country=$3 where id=$4 and city_id is null and city=$5 and country=$6`,
            [city.id, city.name, city.country, record.id, record.city, record.country],
          );
          if (updated.rowCount === 1) matched++;
          else
            unresolved.push({
              kind: table,
              id: record.id,
              city: record.city,
              country: record.country,
              reason: 'record_changed_during_import',
            });
        } else
          unresolved.push({
            kind: table,
            id: record.id,
            city: record.city,
            country: record.country,
            reason: candidates.rows.length ? 'ambiguous' : 'unknown_name',
          });
      }
    }
  }
  const reviewFile = join(
    directory,
    referenceOnly ? 'reference-import-review.json' : 'location-review.json',
  );
  const directoryCounts = await client.query(
    'select (select count(*)::int from location_cities) as cities,(select count(*)::int from location_aliases) as aliases',
  );
  writeFileSync(
    reviewFile,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        imported,
        referenceOnly,
        matched,
        unresolved,
        ...directoryCounts.rows[0],
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      imported,
      referenceOnly,
      ...directoryCounts.rows[0],
      matched,
      unresolved: unresolved.length,
      reviewFile,
    }),
  );
} catch (error) {
  console.error(
    `Location import failed (code: ${typeof error?.code === 'string' ? error.code : 'unknown'}). Check files, migration and target configuration.`,
  );
  process.exitCode = 1;
} finally {
  client?.release();
  await pool.end();
}
