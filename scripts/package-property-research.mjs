import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { format, resolveConfig } from 'prettier';
const dir = 'data/property-research';
const formatting = (await resolveConfig(`${dir}/properties-300.json`)) ?? {};
const checked = JSON.parse(await fs.readFile(`${dir}/checked-pages.json`, 'utf8'));
const norm = (u) => u.replace(/\/$/, '').toLowerCase();
const seen = new Set();
const valid = checked.filter((r) => {
  if (
    r.error ||
    !r.sourcePageTitle ||
    /404|page not found|access denied|coming soon/i.test(r.sourcePageTitle)
  )
    return false;
  if (/^New Homes\b/i.test(r.sourceHeading)) return false;
  const key = norm(r.canonicalUrl ?? r.finalUrl);
  if (seen.has(key)) return false;
  // Reject redirects from a detail page to a general catalog/homepage.
  if (new URL(r.finalUrl).pathname.split('/').filter(Boolean).length < 2) return false;
  seen.add(key);
  return true;
});
const quotas = {
  'SOBHA Limited': 35,
  'Godrej Properties': 65,
  'Toll Brothers': 80,
  'Berkeley Group': 45,
  Emaar: 50,
  'Taylor Wimpey Spain': 25,
};
const selected = [];
for (const [publisher, count] of Object.entries(quotas))
  selected.push(...valid.filter((r) => r.publisher === publisher).slice(0, count));
for (const region of ['India', 'International']) {
  const goal = region === 'India' ? 100 : 200;
  const matches = (r) => (r.country === 'India') === (region === 'India');
  for (const r of valid.filter(matches))
    if (selected.filter(matches).length < goal && !selected.includes(r)) selected.push(r);
}
const records = selected.map((r, i) => {
  const all = r.jsonld.flatMap((x) => x['@graph'] ?? x);
  const entity =
    r.publisher === 'Emaar'
      ? null
      : all.find((x) =>
          [x['@type']]
            .flat()
            .some((t) => ['RealEstateListing', 'Product', 'LocalBusiness'].includes(t)),
        );
  const address = entity?.mainEntity?.address ?? entity?.address ?? {};
  const offer = Array.isArray(entity?.offers) ? entity.offers[0] : entity?.offers;
  const meta = [r.sourcePageTitle, r.metadata.description ?? ''].join(' ');
  const types = [
    ['apartment', /apartment|\bflat|\bcondo/i],
    ['villa', /\bvilla/i],
    ['townhouse', /townhouse|townhome|row house/i],
    ['plot', /\bplots?\b|plotted/i],
    ['penthouse', /penthouse/i],
    ['single-family home', /single.family|detached home/i],
  ]
    .filter(([, re]) => re.test(meta))
    .map(([name]) => name);
  const name = (
    (r.publisher === 'Emaar' ? r.sourcePageTitle.split('|')[0] : r.sourceHeading) ||
    r.sourcePageTitle.split('|')[0]
  )
    .replace(/\s*[-–]\s*Apartments and homes$/i, '')
    .trim();
  const amount = Number(offer?.lowPrice ?? offer?.price);
  const published = Number.isFinite(amount) && amount > 0 ? String(amount) : null;
  const conflicts =
    r.publisher === 'Emaar' &&
    all.some((x) => x['@type'] === 'WebPage' && x.url && norm(x.url) !== norm(r.url));
  const hints = new URL(r.url).pathname.split('/').filter(Boolean);
  const geo = entity?.geo ?? entity?.mainEntity?.geo;
  return {
    researchId: `LXR-${r.country === 'India' ? 'IN' : 'INT'}-${String(i + 1).padStart(3, '0')}`,
    region: r.country === 'India' ? 'India' : 'International',
    recordType: 'residential_development',
    name,
    publisher: r.publisher,
    country: r.country,
    propertyTypes: types,
    sourceLocationHint: hints.slice(0, 3).join(' / '),
    publishedLocality: address.addressLocality ?? null,
    publishedRegion: address.addressRegion ?? null,
    publishedStreet: address.streetAddress ?? null,
    publishedPostalCode: address.postalCode ?? null,
    addressScope:
      'Developer-published address; sales office versus property location requires manual confirmation.',
    publishedLatitude: geo?.latitude ?? null,
    publishedLongitude: geo?.longitude ?? null,
    bedroomConfiguration:
      r.sourcePageTitle.match(
        /(?:\d(?:\.\d)?\s*(?:,|&|and|to|–|-)\s*)*\d(?:\.\d)?\s*(?:BHK|bedroom|bed)/i,
      )?.[0] ?? null,
    bathrooms: null,
    area: null,
    priceCurrency:
      offer?.priceCurrency ??
      (r.publisher === 'Berkeley Group' && entity?.priceRange ? 'GBP' : null),
    publishedPriceAmount: published,
    publishedPriceKind: published
      ? offer?.lowPrice
        ? 'aggregate_minimum'
        : 'published_offer_scope_unconfirmed'
      : null,
    publishedPriceRange: entity?.priceRange ?? null,
    sourceAvailability: offer?.availability ?? null,
    availabilityVerification:
      'Not independently verified with seller; webpage presence is not unit availability.',
    sourceUrl: r.url,
    canonicalUrl: r.canonicalUrl,
    sourceCatalogUrl: r.catalogUrl,
    sourcePageTitle: r.sourcePageTitle,
    checkedAt: r.checkedAt,
    verificationMethod:
      'Official detail page retrieved successfully; metadata/structured facts extracted; no seller confirmation.',
    metadataConflict: conflicts
      ? 'Page JSON-LD references a different development; ignored.'
      : null,
    photoPermission: 'Not obtained; no images downloaded or licensed.',
    publicationPermission: 'Not obtained; research only.',
    approvedForImport: false,
    ownerId: null,
    reviewBlockers: [
      'Confirm seller authorization and listing ownership',
      'Confirm individual unit/address/specifications and availability',
      'Approve media usage and original listing copy',
      'Map to the application contract without invented mandatory fields',
    ],
  };
});
assert.equal(records.length, 300);
assert.equal(records.filter((x) => x.region === 'India').length, 100);
assert.equal(records.filter((x) => x.region === 'International').length, 200);
assert.equal(new Set(records.map((x) => norm(x.canonicalUrl ?? x.sourceUrl))).size, 300);
assert.equal(
  records.every((x) => x.approvedForImport === false && x.ownerId === null),
  true,
);
const csv = (rows) => {
  const keys = Object.keys(rows[0]);
  const cell = (x) =>
    '"' + String(x == null ? '' : Array.isArray(x) ? x.join('; ') : x).replace(/"/g, '""') + '"';
  return (
    '\ufeff' +
    [keys.map(cell).join(','), ...rows.map((r) => keys.map((k) => cell(r[k])).join(','))].join(
      '\n',
    ) +
    '\n'
  );
};
await fs.writeFile(
  `${dir}/properties-300.json`,
  await format(JSON.stringify(records), { ...formatting, parser: 'json' }),
);
await fs.writeFile(`${dir}/properties-300.csv`, csv(records));
for (const [region, file] of [
  ['India', 'india-100.csv'],
  ['International', 'international-200.csv'],
])
  await fs.writeFile(`${dir}/${file}`, csv(records.filter((r) => r.region === region)));
const tables = [
  [
    'properties',
    'Research candidate records',
    '300 candidates; no import approved',
    'Dataset supplied; missing mandatory unit-level facts and ownership require review',
  ],
  [
    'property_media',
    'Authorized property photos/videos',
    'No files copied',
    'Source permission and actual uploaded files required',
  ],
  [
    'users',
    'Actual registered accounts',
    'No accounts fabricated',
    'Real owners register; publisher names do not imply membership or affiliation',
  ],
  [
    'subscription_plans',
    'Operator business configuration',
    'No values invented',
    'Operator supplies plan prices, currencies, allowances and durations',
  ],
  [
    'system_settings',
    'Operator business configuration',
    'Not changed',
    'Admin configures FREE_PROPERTY_LIMIT using a chosen value',
  ],
  [
    'refresh_sessions',
    'Authentication activity',
    'Leave empty until generated',
    'Created by successful login and refresh',
  ],
  [
    'oauth_identities',
    'Verified provider identity',
    'Leave empty until generated',
    'Created through genuine OAuth sign-in',
  ],
  [
    'auth_flows',
    'Short-lived authentication state',
    'Leave empty until generated',
    'Created by authentication routes',
  ],
  [
    'favorites',
    'User activity',
    'Leave empty until generated',
    'Created when an actual user saves a listing',
  ],
  [
    'property_edit_requests',
    'Moderation activity',
    'Leave empty until generated',
    'Created by owner-requested listing changes',
  ],
  [
    'property_deletion_requests',
    'Moderation activity',
    'Leave empty until generated',
    'Created by owner-requested removal',
  ],
  [
    'payment_orders',
    'Payment evidence',
    'Leave empty until generated',
    'Owned provider-backed orders only; test fixtures belong in isolated test DB',
  ],
  [
    'verified_payment_events',
    'Verified financial evidence',
    'Leave empty until generated',
    'Only actual verified provider events',
  ],
  [
    'entitlement_history',
    'Account entitlement evidence',
    'Leave empty until generated',
    'Created by real application entitlement transitions',
  ],
  [
    'enquiries',
    'Customer contact activity',
    'Leave empty until generated',
    'Actual consented form submissions; no harvested contact records',
  ],
  [
    'appointments',
    'Customer visit requests',
    'Leave empty until generated',
    'Actual requested visits; do not invent scheduled activity',
  ],
  [
    'newsletter_subscriptions',
    'Consented subscriptions',
    'Leave empty until generated',
    'Actual opt-ins only',
  ],
  [
    'public_form_idempotency',
    'Request deduplication state',
    'Leave empty until generated',
    'Server creates this with genuine form submissions',
  ],
  [
    'chat_filter_state',
    'Owner-scoped conversation state',
    'Leave empty until generated',
    'Created by genuine application chats; no invented conversations',
  ],
].map(([table, dataCategory, status, nextAction]) => ({ table, dataCategory, status, nextAction }));
assert.equal(tables.length, 19);
await fs.writeFile(`${dir}/all-tables-plan.csv`, csv(tables));
await fs.writeFile(
  `${dir}/all-tables-plan.json`,
  await format(JSON.stringify(tables), { ...formatting, parser: 'json' }),
);
const summary = {
  total: records.length,
  india: 100,
  international: 200,
  countries: Object.fromEntries(
    [...new Set(records.map((r) => r.country))].map((c) => [
      c,
      records.filter((r) => r.country === c).length,
    ]),
  ),
  publishers: Object.fromEntries(
    [...new Set(records.map((r) => r.publisher))].map((c) => [
      c,
      records.filter((r) => r.publisher === c).length,
    ]),
  ),
  withPublishedPrice: records.filter((r) => r.publishedPriceAmount || r.publishedPriceRange).length,
  withType: records.filter((r) => r.propertyTypes.length).length,
  metadataConflicts: records.filter((r) => r.metadataConflict).length,
  checkedPages: checked.length,
  failedPages: checked.filter((x) => x.error).map((x) => ({ url: x.url, error: x.error })),
  approvedForImport: 0,
};
await fs.writeFile(
  `${dir}/summary.json`,
  await format(JSON.stringify(summary), { ...formatting, parser: 'json' }),
);
console.log(JSON.stringify(summary, null, 2));
