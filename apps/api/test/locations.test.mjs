import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { ChatFiltersSchema, ChatPlanSchema } from '@luxora/contracts';
import { startAuthFixture } from './auth-fixture.mjs';
import { LocationsService } from '../dist/locations/locations.service.js';
import { ChatInventory } from '../dist/chat/chat.inventory.js';
import { localPlan, mergeFilters } from '../dist/chat/chat.interpretation.js';
import { users, properties } from '../dist/db/schema.js';

test('canonical location selection, aliases, disambiguation and cross-builder search', async (t) => {
  const f = await startAuthFixture();
  t.after(f.close);
  const locations = f.app.get(LocationsService);
  const bengaluruId = '10000000-0000-4000-8000-000000000001';

  await t.test('autocomplete resolves an alias and preserves country separation', async () => {
    const response = await fetch(`${f.base}/locations/cities?q=BANGALORE&country=IN`);
    assert.equal(response.status, 200);
    const { data } = await response.json();
    assert.equal(data.length, 1);
    assert.equal(data[0].id, bengaluruId);
    assert.equal(data[0].name, 'Bengaluru');
    assert.equal(data[0].region, 'Karnataka');
    const paris = await fetch(`${f.base}/locations/cities?q=Paris&country=FR`).then((r) =>
      r.json(),
    );
    assert.deepEqual(
      paris.data.map((v) => v.countryCode),
      ['FR'],
    );
    const india = await fetch(`${f.base}/locations/countries?q=india`).then((r) => r.json());
    assert.deepEqual(india.data, [{ name: 'India', countryCode: 'IN' }]);
    const countryShort = await fetch(`${f.base}/locations/countries?q=x`);
    assert.equal(countryShort.status, 400);
    assert.equal((await fetch(`${f.base}/locations/cities?q=x`)).status, 400);
  });

  await t.test(
    'server derives canonical labels and rejects ambiguous or contradictory input',
    async () => {
      for (const name of ['Bangalore', 'Bengaluru', 'Bengalūru']) {
        const canonical = await f.db.transaction((tx) =>
          locations.canonicalInput({ city: name, country: 'IN' }, tx),
        );
        assert.equal(canonical.cityId, bengaluruId);
        assert.equal(canonical.city, 'Bengaluru');
        assert.equal(canonical.country, 'India');
      }
      await assert.rejects(
        f.db.transaction((tx) => locations.canonicalInput({ city: 'Portland', country: 'US' }, tx)),
        { code: 'VALIDATION_FAILED' },
      );
      await assert.rejects(
        f.db.transaction((tx) =>
          locations.canonicalInput({ city: 'Paris', country: 'France', cityId: bengaluruId }, tx),
        ),
        { code: 'VALIDATION_FAILED' },
      );
      await assert.rejects(
        f.db.transaction((tx) =>
          locations.canonicalInput({ city: 'Atlantis', country: 'India' }, tx),
        ),
        { code: 'VALIDATION_FAILED' },
      );
      const selected = await f.db.transaction((tx) =>
        locations.canonicalInput(
          { city: 'Portland', country: 'US', cityId: '10000000-0000-4000-8000-000000000006' },
          tx,
        ),
      );
      assert.equal(selected.cityId, '10000000-0000-4000-8000-000000000006');
    },
  );

  const ids = [];
  for (const [index, name] of ['Bangalore', 'Bengaluru'].entries()) {
    const ownerId = randomUUID();
    await f.db.insert(users).values({
      id: ownerId,
      name: `Location builder ${index}`,
      email: `${ownerId}@example.com`,
      role: 'builder',
    });
    const city = await f.db.transaction((tx) =>
      locations.canonicalInput({ city: name, country: 'India' }, tx),
    );
    const id = randomUUID();
    ids.push(id);
    await f.db.insert(properties).values({
      id,
      ownerId,
      title: `Location fixture ${index}`,
      description: 'Test fixture',
      propertyType: 'Apartment',
      listingType: 'sale',
      status: 'available',
      street: 'Fixture address',
      zip: '560001',
      ...city,
      latitude: '12.97194',
      longitude: '77.59369',
      bedrooms: 2,
      bathrooms: 2,
      priceMode: 'fixed',
      priceCurrency: 'INR',
      priceAmount: '10000000',
      features: [],
    });
  }
  await t.test('both spellings return both builders and city identity persists', async () => {
    for (const city of ['Bangalore', 'Bengaluru']) {
      const response = await fetch(`${f.base}/properties/search?city=${city}&country=India`);
      assert.equal(response.status, 200);
      const { data } = await response.json();
      assert.deepEqual(data.map((item) => item.id).sort(), [...ids].sort());
      assert.ok(data.every((item) => item.city === 'Bengaluru'));
    }
    const response = await fetch(`${f.base}/properties/search?cityId=${bengaluruId}`);
    assert.equal((await response.json()).data.length, 2);
    const saved = await f.pool.query('select distinct city_id,city from properties');
    assert.deepEqual(saved.rows, [{ city_id: bengaluruId, city: 'Bengaluru' }]);
  });
  await t.test('public catalog search matches property titles and locations', async () => {
    const byTitle = await fetch(`${f.base}/properties/search?q=Location%20fixture`).then((r) =>
      r.json(),
    );
    assert.deepEqual(byTitle.data.map((item) => item.id).sort(), [...ids].sort());
    const byPlace = await fetch(`${f.base}/properties/search?q=Bengaluru`).then((r) => r.json());
    assert.equal(byPlace.data.length, 2);
  });
  await t.test(
    'legacy aliases remain discoverable without changing uncertain coordinates',
    async () => {
      const [original] = await f.db.select().from(properties).limit(1);
      const legacyId = randomUUID();
      ids.push(legacyId);
      await f.db.insert(properties).values({
        ...original,
        id: legacyId,
        cityId: null,
        city: 'Bangalore',
        latitude: '0',
        longitude: '0',
      });
      const response = await fetch(`${f.base}/properties/search?cityId=${bengaluruId}`);
      assert.deepEqual((await response.json()).data.map((item) => item.id).sort(), [...ids].sort());
      const unchanged = await f.pool.query(
        'select city_id,latitude,longitude from properties where id=$1',
        [legacyId],
      );
      assert.equal(unchanged.rows[0].city_id, null);
      assert.equal(Number(unchanged.rows[0].latitude), 0);
      const ambiguousId = randomUUID();
      await f.db.insert(properties).values({
        ...original,
        id: ambiguousId,
        cityId: null,
        city: 'Portland',
        country: 'United States',
        latitude: '0',
        longitude: '0',
      });
      const portland = await fetch(
        `${f.base}/properties/search?cityId=10000000-0000-4000-8000-000000000005`,
      );
      assert.equal((await portland.json()).data.length, 0);
    },
  );
  await t.test('chat uses the same aliases and city identity', async () => {
    const inventory = f.app.get(ChatInventory);
    const available = await inventory.locations();
    const plan = localPlan('Find apartments in Bangalore', available, ChatFiltersSchema.parse({}));
    assert.equal(plan.filters.city, 'Bengaluru');
    const filters = ChatFiltersSchema.parse({ city: 'Bangalore', country: 'India' });
    assert.equal(await inventory.validateLocation(filters, available), undefined);
    assert.equal(filters.cityId, bengaluruId);
    const results = await inventory.search(filters);
    assert.deepEqual(results.map((item) => item.id).sort(), [...ids].sort());
    const regionPlan = localPlan(
      'Find apartments in Bangalore Karnataka',
      available,
      ChatFiltersSchema.parse({}),
    );
    const regional = ChatFiltersSchema.parse(regionPlan.filters);
    assert.equal(regional.region, 'Karnataka');
    assert.equal(await inventory.validateLocation(regional, available), undefined);
    assert.equal((await inventory.search(regional)).length, 3);
    const moved = mergeFilters(
      regional,
      ChatPlanSchema.parse({ intent: 'refine', filters: { city: 'Kochi' } }),
    );
    assert.equal(moved.cityId, undefined);
    assert.equal(moved.region, undefined);
    const cleared = mergeFilters(
      regional,
      ChatPlanSchema.parse({ intent: 'refine', filters: {}, clear: ['city'] }),
    );
    assert.equal(cleared.cityId, undefined);
    assert.equal(cleared.region, undefined);
  });
});
