import { sql } from 'drizzle-orm';
import { locationCities } from './location-schema.js';
import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  index,
  uniqueIndex,
  check,
  foreignKey,
} from 'drizzle-orm/pg-core';
import { users, properties } from './schema.js';
import type { PropertySpecifications } from '@luxora/contracts';

export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    name: text('name').notNull(),
    legalName: text('legal_name').notNull(),
    countryCode: text('country_code').notNull(),
    website: text('website'),
    registrationReference: text('registration_reference'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    index('organizations_owner_idx').on(t.ownerId),
    check('organizations_country_code', sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
  ],
);
export const organizationMemberships = pgTable(
  'organization_memberships',
  {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    role: text('role').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('organization_membership_unique').on(t.organizationId, t.userId),
    index('organization_member_user_idx').on(t.userId),
    check('organization_membership_role', sql`${t.role} in ('owner','editor','viewer')`),
  ],
);
export const organizationOffices = pgTable(
  'organization_offices',
  {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id),
    name: text('name').notNull(),
    country: text('country').notNull(),
    city: text('city').notNull(),
    cityId: uuid('city_id'),
    address: text('address'),
    phone: text('phone'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('organization_offices_org_idx').on(t.organizationId),
    foreignKey({
      columns: [t.cityId],
      foreignColumns: [locationCities.id],
      name: 'organization_offices_city_id_fkey',
    }),
  ],
);
export const developments = pgTable(
  'developments',
  {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id),
    name: text('name').notNull(),
    country: text('country').notNull(),
    city: text('city').notNull(),
    cityId: uuid('city_id'),
    description: text('description').notNull(),
    status: text('status').notNull(),
    amenities: jsonb('amenities').$type<string[]>().notNull().default([]),
    reference: text('reference'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    index('developments_org_idx').on(t.organizationId),
    index('developments_location_idx').on(t.country, t.city),
    foreignKey({
      columns: [t.cityId],
      foreignColumns: [locationCities.id],
      name: 'developments_city_id_fkey',
    }),
    uniqueIndex('developments_org_reference')
      .on(t.organizationId, t.reference)
      .where(sql`${t.reference} is not null`),
    check(
      'development_construction_state',
      sql`${t.status} in ('planned','under_construction','ready')`,
    ),
  ],
);
export const buildings = pgTable(
  'buildings',
  {
    id: uuid('id').primaryKey(),
    developmentId: uuid('development_id')
      .notNull()
      .references(() => developments.id),
    name: text('name').notNull(),
    totalFloors: integer('total_floors'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('buildings_development_idx').on(t.developmentId),
    check('buildings_floors_positive', sql`${t.totalFloors} is null or ${t.totalFloors}>0`),
  ],
);
export const unitTypes = pgTable(
  'unit_types',
  {
    id: uuid('id').primaryKey(),
    developmentId: uuid('development_id')
      .notNull()
      .references(() => developments.id),
    name: text('name').notNull(),
    bedrooms: integer('bedrooms').notNull(),
    bathrooms: integer('bathrooms').notNull(),
    areas: jsonb('areas').notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('unit_types_development_idx').on(t.developmentId),
    check('unit_types_rooms_nonnegative', sql`${t.bedrooms}>=0 and ${t.bathrooms}>=0`),
  ],
);
export const realAssets = pgTable(
  'real_assets',
  {
    id: uuid('id').primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id),
    developmentId: uuid('development_id').references(() => developments.id),
    buildingId: uuid('building_id').references(() => buildings.id),
    unitTypeId: uuid('unit_type_id').references(() => unitTypes.id),
    kind: text('kind').notNull(),
    reference: text('reference').notNull(),
    country: text('country').notNull(),
    city: text('city').notNull(),
    cityId: uuid('city_id'),
    specifications: jsonb('specifications').$type<PropertySpecifications>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('real_assets_org_reference').on(t.organizationId, t.reference),
    index('real_assets_development_idx').on(t.developmentId),
    foreignKey({
      columns: [t.cityId],
      foreignColumns: [locationCities.id],
      name: 'real_assets_city_id_fkey',
    }),
    check('real_assets_kind', sql`${t.kind} in ('apartment','house','land','other')`),
  ],
);
export const listingDrafts = pgTable(
  'listing_drafts',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    propertyId: uuid('property_id').references(() => properties.id),
    title: text('title').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('listing_drafts_owner_idx').on(t.ownerId)],
);
export const listingRevisions = pgTable(
  'listing_revisions',
  {
    id: uuid('id').primaryKey(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id),
    action: text('action').notNull(),
    reason: text('reason'),
    snapshot: jsonb('snapshot').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('listing_revisions_property_idx').on(t.propertyId, t.createdAt)],
);
export const listingStatusEvents = pgTable(
  'listing_status_events',
  {
    id: uuid('id').primaryKey(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id),
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('listing_status_events_property_idx').on(t.propertyId, t.createdAt)],
);
export const mediaAssets = pgTable(
  'media_assets',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    storageKey: text('storage_key').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    checksum: text('checksum').notNull(),
    rightsConfirmed: boolean('rights_confirmed').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('media_assets_owner_idx').on(t.ownerId),
    uniqueIndex('media_assets_storage_unique').on(t.storageKey),
    check('media_assets_size_positive', sql`${t.sizeBytes}>0`),
  ],
);
export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').primaryKey(),
    actorId: uuid('actor_id').references(() => users.id),
    organizationId: uuid('organization_id').references(() => organizations.id),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: uuid('resource_id'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('audit_events_resource_idx').on(t.resourceType, t.resourceId, t.createdAt),
    index('audit_events_actor_idx').on(t.actorId),
  ],
);

export const rateLimitBuckets = pgTable(
  'rate_limit_buckets',
  {
    key: text('key').primaryKey(),
    namespace: text('namespace').notNull(),
    count: integer('count').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('rate_limit_expiry_idx').on(t.expiresAt),
    index('rate_limit_namespace_idx').on(t.namespace),
    check('rate_limit_count_positive', sql`${t.count}>0`),
  ],
);
