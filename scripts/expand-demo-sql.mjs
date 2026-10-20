import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const base = await fs.readFile('data/demo/all-19-tables-demo.sql', 'utf8');
const q = (value) => "'" + String(value).replace(/'/g, "''") + "'";
const cities = [
  'Bengaluru',
  'Mumbai',
  'Delhi',
  'Hyderabad',
  'Chennai',
  'Pune',
  'Kochi',
  'Kolkata',
  'Jaipur',
  'Goa',
];
const international = [
  ['United States', ['New York', 'Miami', 'Los Angeles', 'Austin', 'Seattle'], 'USD'],
  ['United Kingdom', ['London', 'Manchester', 'Birmingham', 'Bristol', 'Edinburgh'], 'GBP'],
  ['Spain', ['Madrid', 'Barcelona', 'Marbella', 'Valencia', 'Malaga'], 'EUR'],
  ['United Arab Emirates', ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah'], 'AED'],
];
const variations = ['Apartment', 'Villa', 'Penthouse', 'Townhouse', 'Studio'];
const rows = [];
for (let index = 0; index < 294; index++) {
  const india = index < 95;
  const group = Math.floor((index - 95) / 50);
  const [country, places, currency] = india ? ['India', cities, 'INR'] : international[group];
  const city = places[index % places.length];
  const type = variations[index % variations.length];
  const bedrooms = type === 'Studio' ? 0 : 1 + (index % 5);
  const bathrooms = Math.max(1, bedrooms - (index % 2));
  const amount =
    currency === 'INR'
      ? 6000000 + index * 175000
      : currency === 'AED'
        ? 900000 + index * 15000
        : 200000 + index * 7500;
  const suffix = String(index + 7).padStart(12, '0');
  const id = `d1000000-0000-4000-8000-${suffix}`;
  const owner = `d0000000-0000-4000-8000-00000000000${index % 2 ? 2 : 3}`;
  const title = `[DEMO] ${city} ${type} ${String(index + 7).padStart(3, '0')}`;
  const features = JSON.stringify(
    index % 2 ? ['Demo balcony', 'Demo gym'] : ['Demo garden', 'Demo pool'],
  );
  rows.push({ id, country, title });
  rows[rows.length - 1].sql =
    `INSERT INTO properties (id,owner_id,title,description,property_type,listing_type,status,street,city,country,zip,latitude,longitude,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,created_at,updated_at,deleted_at) VALUES (${q(id)},${q(owner)},${q(title)},${q('FICTIONAL DEMO ONLY. This property, address, specifications and price are invented for application testing. It is not an available home or researched development.')},${q(type)},'sale','available',${q(`${index + 1} Fictional Demo Lane`)},${q(city)},${q(country)},'DEMO',NULL,NULL,${bedrooms},${bathrooms},${q(features)}::jsonb,'fixed',${q(currency)},${amount},now(),now(),NULL) ON CONFLICT (id) DO NOTHING;`;
}
assert.equal(rows.filter((r) => r.country === 'India').length + 5, 100);
assert.equal(rows.filter((r) => r.country !== 'India').length + 1, 200);
const rename = `UPDATE properties SET title = '[DEMO] ' || title WHERE id IN (${Array.from({ length: 6 }, (_, i) => q(`d1000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`)).join(',')}) AND title NOT LIKE '[DEMO]%';
UPDATE users SET name = '[DEMO] ' || name WHERE id IN ('d0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000003') AND name NOT LIKE '[DEMO]%';`;
const output = base.replace(
  /COMMIT;\s*$/,
  rows.map((r) => r.sql).join('\n\n') + '\n\n' + rename + '\n\nCOMMIT;\n',
);
assert.equal((output.match(/insert into properties/gi) ?? []).length, 300);
assert.equal(new Set([...output.matchAll(/insert into ([a-z_]+)/gi)].map((m) => m[1])).size, 19);
await fs.writeFile('data/demo/full-300-properties-19-tables.sql', output);
console.log(
  'PASS: 300 fictional properties (100 India / 200 international), all 19 tables; no database contacted.',
);
