import { config } from 'dotenv';
import { createHash } from 'node:crypto';
import pg from 'pg';

config({ path: ['.env.local', '.env'], quiet: true });
const target = new URL(process.env.DATABASE_URL ?? '');
if (
  process.env.APP_ENV !== 'local' ||
  process.env.NODE_ENV !== 'development' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
)
  throw new Error('Local development database required');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
try {
  await client.query('begin');
  const owner = await client.query(
    "select distinct u.id from users u join properties p on p.owner_id=u.id where u.role='builder' and u.deleted_at is null and p.title like '[DEMO]%' order by u.id limit 1",
  );
  if (!owner.rows[0]) throw new Error('Existing local demo builder required');
  const cases = [
    ...Array.from({ length: 12 }, (_, i) => ({
      key: `hyderabad-${i + 1}`,
      city: 'Hyderabad',
      country: 'India',
      type: 'Villa',
      currency: 'INR',
      price: 12000000 + i * 1000000,
      area: 1050 + i * 70,
      features:
        i % 3 === 0
          ? ['Pool', 'Gym', 'Garden']
          : i % 3 === 1
            ? ['Pool', 'Parking']
            : ['Gym', 'Balcony'],
    })),
    ...[1500000, 1950000, 2200000].map((price, i) => ({
      key: `dubai-${i + 1}`,
      city: 'Dubai',
      country: 'United Arab Emirates',
      type: 'Apartment',
      currency: 'AED',
      price,
      area: 1200 + i * 200,
      features: ['Pool', 'Gym', 'Parking'],
    })),
    ...[650000, 950000, 1200000].map((price, i) => ({
      key: `london-${i + 1}`,
      city: 'London',
      country: 'United Kingdom',
      type: 'House',
      currency: 'GBP',
      price,
      area: 1100 + i * 200,
      features: ['Garden', 'Parking'],
    })),
  ];
  let inserted = 0;
  for (const item of cases) {
    const hex = createHash('sha256').update(`luxora-chat-demo-v1:${item.key}`).digest('hex');
    const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
    const result = await client.query(
      `insert into properties(id,owner_id,title,description,property_type,listing_type,status,street,city,country,zip,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,specifications)
      values($1,$2,$3,$4,$5,'sale','available',$6,$7,$8,'DEMO',3,3,$9,'fixed',$10,$11,$12) on conflict(id) do nothing`,
      [
        id,
        owner.rows[0].id,
        `[DEMO CHAT] ${item.city} ${item.type} ${item.key}`,
        'Fictional local chatbot test fixture. Not a real property or seller offer. No verified media supplied.',
        item.type,
        `Demo address ${item.key}`,
        item.city,
        item.country,
        JSON.stringify(item.features),
        item.currency,
        String(item.price),
        JSON.stringify({
          areas: [{ amount: String(item.area), unit: 'sqft', basis: 'carpet' }],
          addressVisibility: 'approximate',
          verificationStatus: 'unverified',
        }),
      ],
    );
    inserted += result.rowCount;
  }
  await client.query('commit');
  console.log(
    JSON.stringify({
      localOnly: true,
      fixtureCount: cases.length,
      inserted,
      existing: cases.length - inserted,
      media: 'No fabricated photos or videos',
    }),
  );
} catch (error) {
  await client.query('rollback');
  console.error(
    'Local chatbot demo seeding failed; transaction rolled back.',
    error instanceof Error && 'code' in error ? error.code : '',
  );
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
