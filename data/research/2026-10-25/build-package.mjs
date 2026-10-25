// Build review artifacts only. This script never connects to a database.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { format } from 'prettier';

const output = fileURLToPath(new URL('./', import.meta.url));
const root = fileURLToPath(new URL('../../../', import.meta.url));
const evidence = resolve(root, '.artifacts/research-2026-10-25');
const raw = JSON.parse(await readFile(resolve(evidence, 'source-research.json'), 'utf8')).data;
const audit = JSON.parse(await readFile(resolve(evidence, 'source-audit-final.json'), 'utf8'));
try {
  audit.push(...JSON.parse(await readFile(resolve(evidence, 'source-audit-extra.json'), 'utf8')));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const stock = JSON.parse(await readFile(resolve(output, 'illustrative-media.json'), 'utf8'));
const key = (prefix, value) =>
  prefix + '_' + createHash('sha256').update(value).digest('hex').slice(0, 24);
const normalize = (value) =>
  String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/https?:\/\/[^\s)]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const urlOkay = (value) => {
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};
const developers = new Map(),
  locations = new Map(),
  catalogue = [],
  media = [];
const seen = new Set();
for (let original of raw.records) {
  const row = structuredClone(original);
  const corrections = {
    'Prestige Garden Trails': {
      city: 'Mumbai',
      reason:
        'Official portfolio explicitly locates this project at Mira Road East, Mira Bhayandar, Mumbai.',
    },
    'Prestige Spring Heights': {
      city: 'Hyderabad',
      reason:
        'Official portfolio explicitly locates this project at Rajendranagar Mandal, Budwel, Hyderabad.',
    },
    'Casagrand Edensa': {
      city: 'Tiruppur',
      reason:
        'Official portfolio explicitly locates this project at Veerapandi, Tiruppur; Coimbatore is the broader website category.',
    },
  };
  if (corrections[row.name]) {
    row.research_corrections = [
      {
        field: 'city',
        previous_candidate_value: row.city,
        corrected_value: corrections[row.name].city,
        reason: corrections[row.name].reason,
        source_url: row.source_url,
      },
    ];
    row.city = corrections[row.name].city;
  }
  // Preserve development-scale area separately: it is not an individual unit's floor area.
  const detailedCapture = [...audit]
    .reverse()
    .find((item) => item.url === row.source_url && item.metadata?.statusCode === 200);
  if (row.developer_name === 'Prestige Group' && detailedCapture) {
    const marker = '## ' + row.name;
    const start = detailedCapture.markdown.indexOf(marker);
    if (start >= 0) {
      const afterHeading = detailedCapture.markdown.slice(start + marker.length);
      const end = afterHeading.search(/\n## [^#]/);
      const block = end >= 0 ? afterHeading.slice(0, end) : afterHeading;
      row.project_site_area_text = block.match(/Development Size\s*\n\s*\n([^\n]+)/)?.[1] ?? null;
      row.bedroom_configuration_text = block.match(/Bedrooms\s*\n\s*\n([^\n]+)/)?.[1] ?? null;
      row.original_price_display_text =
        block.match(/\)\s*([^\n]*(?:Cr|Crore|Lakh)[^\n]*)/i)?.[1] ?? null;
      row.source_claimed_project_type = block.match(/Project Type\s*\n\s*\n([^\n]+)/)?.[1] ?? null;
      row.notes +=
        ' Additional original project-scale display fields were captured directly; they do not establish a specific available unit.';
      const precedingImages = [
        ...detailedCapture.markdown
          .slice(Math.max(0, start - 650), start)
          .matchAll(/!\[[^\]]*\]\((https:\/\/[^)]+\/projectimage\/[^)]+)\)/g),
      ]
        .map((match) => match[1])
        .slice(-2);
      original = {
        ...original,
        media: [
          ...(original.media ?? []),
          ...precedingImages.map((url) => ({
            kind: 'image',
            url,
            source_page_url: row.source_url,
            credit: null,
            license: null,
            license_url: null,
            rights_status: 'permission_required',
          })),
        ],
      };
    }
  }
  if (!row.name || !urlOkay(row.source_url) || !/^[A-Z]{2}$/.test(row.country_code))
    throw new Error('Malformed research record');
  const identity = JSON.stringify([row.country_code, normalize(row.name), row.developer_name]);
  if (seen.has(identity)) throw new Error('Duplicate development: ' + row.name);
  seen.add(identity);
  const id = key('project', identity);
  let developerId = null,
    locationId = null;
  if (row.developer_name) {
    developerId = key('developer', JSON.stringify([row.developer_name, row.developer_website]));
    const entry = developers.get(developerId) ?? {
      record_key: developerId,
      payload: {
        name: row.developer_name,
        website: row.developer_website,
        source_urls: [],
        identity_status: 'research_grouping_only',
        legal_name: null,
        claimed_account: false,
      },
    };
    if (!entry.payload.source_urls.includes(row.source_url))
      entry.payload.source_urls.push(row.source_url);
    developers.set(developerId, entry);
  }
  if (row.city) {
    locationId = key('location', JSON.stringify([row.country_code, row.city]));
    locations.set(locationId, {
      record_key: locationId,
      payload: {
        country_code: row.country_code,
        country: row.country,
        city_reported: row.city,
        canonical_city_id: null,
        identity_status: 'requires_GeoNames_identity_review',
      },
    });
  }
  const supportingUrls = new Set([
    row.source_url,
    ...(row.media ?? []).map((item) => item.source_page_url),
  ]);
  const captures = audit.filter((item) => supportingUrls.has(item.url));
  const confirmed = captures.find(
    (item) =>
      item.metadata?.statusCode === 200 && normalize(item.markdown).includes(normalize(row.name)),
  );
  const latest = captures.at(-1);
  const sourceCheck = {
    checked_on: '2026-10-25',
    name_observed_on_page: Boolean(confirmed),
    supporting_page: confirmed?.url ?? null,
    supporting_http_status: confirmed?.metadata?.statusCode ?? latest?.metadata?.statusCode ?? null,
    status: confirmed ? 'name_observed_fields_still_need_review' : 'candidate_needs_source_review',
    // HTTP 200 or a matching name alone is not validation of price, location or availability.
    details_verified: false,
    capture_problem: confirmed
      ? null
      : latest?.error
        ? /Rate limit/i.test(latest.error)
          ? 'provider_rate_limited'
          : 'source_unavailable'
        : latest?.metadata?.statusCode === 200
          ? 'name_not_found_in_returned_content'
          : 'source_unavailable',
  };
  const reportedAvailability = row.availability;
  delete row.media;
  delete row.availability;
  row.property_types = Array.isArray(row.property_types) ? row.property_types : [];
  row.source_reported_availability = reportedAvailability;
  row.current_unit_availability = null;
  row.review_status = 'needs_review';
  row.app_publishable = false;
  row.source_check = sourceCheck;
  row.import_blockers = [
    'Actual authorized listing owner/account required',
    'Property/development facts and current unit availability require review',
    'Actual address, postcode, room counts and asset identity required for an app listing',
    'Media reuse permission required',
    ...(row.price_currency && !['INR', 'USD', 'EUR', 'GBP', 'AED'].includes(row.price_currency)
      ? ['App does not support original currency ' + row.price_currency]
      : []),
  ];
  const refs = [...(original.media ?? [])];
  // These two project-specific video associations were directly observed on the named project pages.
  if (original.source_url === 'https://trielle.mirvac.com/')
    refs.push({
      kind: 'video',
      url: 'https://vimeo.com/796483748?fl=pl&fe=vl',
      source_page_url: original.source_url,
      credit: 'Mirvac (source uploader)',
      license: null,
      license_url: null,
      rights_status: 'permission_required',
    });
  if (original.source_url === 'https://thevillage.mirvac.com/')
    refs.push({
      kind: 'video',
      url: 'https://vimeo.com/1084118398?fl=pl&fe=vl',
      source_page_url: original.source_url,
      credit: 'Mirvac (source uploader)',
      license: null,
      license_url: null,
      rights_status: 'permission_required',
    });
  const uniqueMedia = new Set();
  for (const ref of refs) {
    if (
      !urlOkay(ref.url) ||
      !urlOkay(ref.source_page_url) ||
      !['image', 'video'].includes(ref.kind)
    )
      throw new Error('Malformed media reference');
    if (uniqueMedia.has(ref.url)) continue;
    uniqueMedia.add(ref.url);
    const capture = audit.find(
      (item) => item.url === ref.source_page_url && item.metadata?.statusCode === 200,
    );
    media.push({
      record_key: key('media', id + ref.url),
      catalogue_key: id,
      payload: {
        ...ref,
        rights_status: 'permission_required',
        downloaded: false,
        delivery:
          ref.kind === 'video'
            ? 'external_source_page_not_playable_upload'
            : 'source_image_reference',
        url_seen_in_independent_capture: Boolean(
          capture && (capture.markdown?.includes(ref.url) || capture.links?.includes(ref.url)),
        ),
        permitted_for_public_listing: false,
      },
    });
  }
  catalogue.push({
    record_key: id,
    developer_key: developerId,
    location_key: locationId,
    payload: row,
  });
}
const illustrations = stock.assets.map((asset) => ({ record_key: asset.asset_id, payload: asset }));
const counts = Object.fromEntries(
  [...new Set(catalogue.map((row) => row.payload.country))].map((country) => [
    country,
    catalogue.filter((row) => row.payload.country === country).length,
  ]),
);
const quality = {
  assembled_on: '2026-10-25',
  requested_total: 300,
  research_candidates: catalogue.length,
  entity_kind_counts: {
    development: catalogue.filter((row) => row.payload.entity_kind === 'development').length,
  },
  country_counts: counts,
  developer_groups: developers.size,
  location_labels: locations.size,
  independently_observed_names: catalogue.filter(
    (row) => row.payload.source_check.name_observed_on_page,
  ).length,
  records_with_missing_city: catalogue.filter((row) => !row.payload.city).length,
  records_with_missing_developer: catalogue.filter((row) => !row.payload.developer_name).length,
  records_with_reported_price: catalogue.filter(
    (row) => row.payload.price_amount || row.payload.price_min || row.payload.price_max,
  ).length,
  source_media_references: media.length,
  source_image_references: media.filter((row) => row.payload.kind === 'image').length,
  source_video_references: media.filter((row) => row.payload.kind === 'video').length,
  reusable_illustrative_photos: illustrations.filter((row) => row.payload.kind === 'image').length,
  reusable_illustrative_videos: illustrations.filter((row) => row.payload.kind === 'video').length,
  complete_app_publishable_listings: 0,
  limitations: [
    'All 300 candidates are development-level records, not individually available homes.',
    'A matching project name does not validate city, developer legal identity, unit specifications, price or current availability.',
    'Research facts and media references are unapproved for app publication. No real user/owner/agency account, payment, lead, subscriber or endorsement is invented.',
    'Original source claims remain visible for review. Nulls are not replaced with zero rooms, guessed prices or addresses.',
    'The SQL import populates only private research tables. It does not populate application listings or storage.',
  ],
};
const bundle = {
  metadata: quality,
  developers: [...developers.values()],
  locations: [...locations.values()],
  catalogue,
  media,
  illustrations,
};
await writeFile(resolve(output, 'catalogue.json'), JSON.stringify(bundle, null, 2) + '\n');
await writeFile(resolve(output, 'data-quality.json'), JSON.stringify(quality, null, 2) + '\n');
const csv = (rows, headers) =>
  '\ufeff' +
  [headers, ...rows.map((row) => headers.map((header) => row[header]))]
    .map((row) =>
      row
        .map((value) => {
          let text =
            value === null || value === undefined
              ? ''
              : typeof value === 'object'
                ? JSON.stringify(value)
                : String(value);
          if (/^[=+@-]/.test(text)) text = "'" + text;
          return '"' + text.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n') +
  '\r\n';
await writeFile(
  resolve(output, 'catalogue.csv'),
  csv(
    catalogue.map((row) => ({
      record_key: row.record_key,
      ...row.payload,
      source_name_observed: row.payload.source_check.name_observed_on_page,
    })),
    [
      'record_key',
      'name',
      'entity_kind',
      'developer_name',
      'developer_website',
      'country',
      'city',
      'property_types',
      'source_claimed_project_type',
      'bedroom_configuration_text',
      'project_site_area_text',
      'original_price_display_text',
      'bedrooms_min',
      'bedrooms_max',
      'bathrooms',
      'area_min',
      'area_max',
      'area_unit',
      'area_basis',
      'price_amount',
      'price_min',
      'price_max',
      'price_currency',
      'price_basis',
      'source_reported_availability',
      'source_url',
      'source_name_observed',
      'research_corrections',
      'notes',
    ],
  ),
);
await writeFile(
  resolve(output, 'media.csv'),
  csv(
    media.map((row) => ({
      record_key: row.record_key,
      catalogue_key: row.catalogue_key,
      ...row.payload,
    })),
    [
      'record_key',
      'catalogue_key',
      'kind',
      'url',
      'source_page_url',
      'credit',
      'license',
      'license_url',
      'rights_status',
      'delivery',
      'url_seen_in_independent_capture',
    ],
  ),
);
const literal = (value) => "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";
const schema = 'luxora_research_20261025';
let sql = `-- REVIEW DATA ONLY: ${catalogue.length} development candidates; not application listings.\n-- Adds a private schema; no writes to public.*, auth.* or storage.*.\n-- Supabase SQL Editor: select the intended project before running.\nBEGIN;\nSET LOCAL standard_conforming_strings = on;\nSET LOCAL lock_timeout = '5s';\nSET LOCAL statement_timeout = '120s';\nCREATE SCHEMA IF NOT EXISTS ${schema};\nREVOKE ALL ON SCHEMA ${schema} FROM PUBLIC;\n`;
const tableDefinitions = {
  developers: 'record_key text PRIMARY KEY, payload jsonb NOT NULL',
  locations: 'record_key text PRIMARY KEY, payload jsonb NOT NULL',
  catalogue: `record_key text PRIMARY KEY, developer_key text REFERENCES ${schema}.developers(record_key), location_key text REFERENCES ${schema}.locations(record_key), payload jsonb NOT NULL, review_status text NOT NULL DEFAULT 'needs_review' CHECK (review_status = 'needs_review')`,
  media: `record_key text PRIMARY KEY, catalogue_key text NOT NULL REFERENCES ${schema}.catalogue(record_key), payload jsonb NOT NULL`,
  illustrations: 'record_key text PRIMARY KEY, payload jsonb NOT NULL',
};
for (const [table, definition] of Object.entries(tableDefinitions))
  sql += `CREATE TABLE IF NOT EXISTS ${schema}.${table} (${definition});\nALTER TABLE ${schema}.${table} ENABLE ROW LEVEL SECURITY;\nREVOKE ALL ON ${schema}.${table} FROM PUBLIC;\n`;
sql += `DO $permissions$ DECLARE role_name text; BEGIN FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN EXECUTE format('REVOKE ALL ON SCHEMA ${schema} FROM %I', role_name); EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA ${schema} FROM %I', role_name); END IF; END LOOP; END $permissions$;\n`;
for (const [table, rows] of Object.entries({
  developers: bundle.developers,
  locations: bundle.locations,
  catalogue,
  media,
  illustrations,
})) {
  const fields =
    table === 'catalogue'
      ? ['record_key', 'developer_key', 'location_key']
      : table === 'media'
        ? ['record_key', 'catalogue_key']
        : ['record_key'];
  sql += `INSERT INTO ${schema}.${table} (${fields.join(', ')}, payload) SELECT ${fields.map((field) => "item->>'" + field + "'").join(', ')}, item->'payload' FROM jsonb_array_elements(${literal(rows)}) AS data(item) ON CONFLICT (record_key) DO UPDATE SET ${fields
    .filter((field) => field !== 'record_key')
    .concat('payload')
    .map((field) => field + ' = EXCLUDED.' + field)
    .join(', ')};\n`;
}
sql += `DO $counts$ BEGIN IF (SELECT count(*) FROM ${schema}.catalogue WHERE record_key = ANY (ARRAY[${catalogue.map((row) => "'" + row.record_key + "'").join(',')}])) <> ${catalogue.length} THEN RAISE EXCEPTION 'Research import row count mismatch'; END IF; END $counts$;\nSELECT payload->>'country' AS country, count(*) AS development_candidates FROM ${schema}.catalogue GROUP BY 1 ORDER BY 1;\nCOMMIT;\n`;
await writeFile(resolve(output, 'import-research.sql'), sql);
const policy = {
  location_cities:
    'Import official GeoNames data with existing guarded location importer; preserve attribution and existing IDs.',
  location_aliases: 'Import GeoNames names with existing guarded location importer.',
  organizations:
    'Use authorized builder business details and a genuine owner account; research developer groups are not claimed organizations.',
  organization_memberships: 'Genuine owner/editor/viewer grants only.',
  organization_offices: 'Owner-approved public offices and contacts only.',
  developments:
    'Review factual source data, authorized owner, canonical city and construction status before app creation.',
  buildings: 'Create verified buildings/towers only; no invented tower/floor counts.',
  unit_types:
    'Require actual unit configurations, bathrooms and area basis; development ranges are insufficient.',
  real_assets: 'Require verified specific asset identity and organization ownership.',
  properties:
    'Require complete authorized listing, actual owner, valid currency, address, room counts and reviewed availability.',
  property_media:
    'Upload actual authorized property files through the application; source URLs are not owned uploads.',
  media_assets: 'Application creates file ownership/validation records after real uploads.',
  subscription_plans:
    'Admin supplies actual approved commercial names, prices, currencies, limits and durations.',
  system_settings: 'Admin supplies actual business settings such as free listing allowance.',
};
for (const table of ['users', 'refresh_sessions', 'oauth_identities', 'auth_flows'])
  policy[table] =
    'Real account/authentication workflow only; never generate credentials or impersonate a researched builder.';
for (const table of ['payment_orders', 'verified_payment_events', 'entitlement_history'])
  policy[table] = 'Verified payment/entitlement workflow only; never fabricate payment evidence.';
for (const table of [
  'listing_drafts',
  'listing_revisions',
  'listing_status_events',
  'property_edit_requests',
  'property_deletion_requests',
  'audit_events',
])
  policy[table] = 'Produced by genuine application authoring/moderation actions; preserve history.';
for (const table of [
  'favorites',
  'enquiries',
  'appointments',
  'newsletter_subscriptions',
  'newsletter_campaigns',
  'public_form_idempotency',
  'chat_filter_state',
  'rate_limit_buckets',
])
  policy[table] =
    'Produced by genuine user/application activity; no fake customers, consent or runtime state.';
const actualTables = [];
for (const filename of ['schema.ts', 'enterprise-schema.ts', 'location-schema.ts']) {
  const source = await readFile(resolve(root, 'apps/api/src/db', filename), 'utf8');
  for (const match of source.matchAll(/pgTable\(\s*'([^']+)'/g)) actualTables.push(match[1]);
}
if (actualTables.length !== 35 || actualTables.some((table) => !policy[table]))
  throw new Error('Application table policy coverage mismatch');
await writeFile(
  resolve(output, 'application-table-policy.csv'),
  csv(
    actualTables.map((table) => ({
      table,
      preparation: policy[table],
      rows_inserted_by_this_package: 0,
    })),
    ['table', 'preparation', 'rows_inserted_by_this_package'],
  ),
);
await writeFile(
  resolve(output, 'source-checks.csv'),
  csv(
    catalogue.map((row) => ({
      name: row.payload.name,
      country: row.payload.country,
      source_url: row.payload.source_url,
      ...row.payload.source_check,
    })),
    [
      'name',
      'country',
      'source_url',
      'name_observed_on_page',
      'supporting_page',
      'supporting_http_status',
      'status',
      'details_verified',
      'capture_problem',
    ],
  ),
);
for (const name of ['catalogue.json', 'review.html']) {
  const path = resolve(output, name);
  await writeFile(path, await format(await readFile(path, 'utf8'), { filepath: path }));
}
console.log(JSON.stringify(quality, null, 2));
