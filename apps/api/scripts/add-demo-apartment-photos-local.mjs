import { config } from 'dotenv';
import pg from 'pg';

config({ path: ['.env.local', '.env'], quiet: true });
const target = new URL(process.env.DATABASE_URL ?? '');
if (
  process.env.APP_ENV !== 'local' ||
  process.env.NODE_ENV !== 'development' ||
  !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
)
  throw new Error('Explicit loopback local/development database required');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
const propertyId = 'd1000000-0000-4000-8000-000000000067';
const photoIds = ['6980724', '6980717'];
const disclosure =
  'Illustrative stock photographs by Max Vakhtbovych / Pexels; these do not depict this fictional property or verify its location, layout or amenities.';
try {
  await client.query('begin');
  const {
    rows: [property],
  } = await client.query(
    'select owner_id,title,description from properties where id=$1 and deleted_at is null for update',
    [propertyId],
  );
  if (property?.title !== '[DEMO] Bengaluru Apartment 067')
    throw new Error('Expected fictional demo property required');
  for (const [index, photoId] of photoIds.entries()) {
    const url = `https://images.pexels.com/photos/${photoId}/pexels-photo-${photoId}.jpeg?auto=compress&cs=tinysrgb&w=1600`;
    await client.query(
      `insert into property_media(id,property_id,owner_id,url,kind,upload_status,display_order,alt_text,caption,category,room_type)
      values($1,$2,$3,$4,'image','uploaded',$5,$6,$7,'interior','living_room')
      on conflict(id) do update set url=excluded.url,alt_text=excluded.alt_text,caption=excluded.caption,display_order=excluded.display_order
      where property_media.property_id=excluded.property_id`,
      [
        `d1670000-0000-4000-8000-00000000000${index + 1}`,
        propertyId,
        property.owner_id,
        url,
        index,
        'Illustrative stock living-room photograph; not the fictional Bengaluru apartment.',
        'Illustrative stock photo — not this property. Max Vakhtbovych / Pexels.',
      ],
    );
  }
  if (!property.description.includes(disclosure))
    await client.query('update properties set description=$2 where id=$1', [
      propertyId,
      `${property.description}\n\n${disclosure}`,
    ]);
  await client.query('commit');
  console.log(JSON.stringify({ localOnly: true, propertyId, illustrativePhotos: photoIds.length }));
} catch (e) {
  await client.query('rollback');
  throw e;
} finally {
  client.release();
  await pool.end();
}
