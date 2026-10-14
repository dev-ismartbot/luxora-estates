import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  boolean,
  index,
  integer,
  interval,
  jsonb,
  numeric,
  pgTable,
  text,
  time,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    passwordHash: text('password_hash'),
    role: text('role').notNull(),
    phone: text('phone'),
    bio: text('bio'),
    company: text('company'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    unique('users_email_unique').on(table.email),
    unique('users_name_unique').on(table.name),
  ],
);

export const refreshSessions = pgTable(
  'refresh_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [index('refresh_sessions_user_id_idx').on(table.userId)],
);

export const properties = pgTable(
  'properties',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    title: text('title').notNull(),
    description: text('description').notNull(),
    propertyType: text('property_type').notNull(),
    listingType: text('listing_type').notNull(),
    status: text('status').notNull(),
    street: text('street').notNull(),
    city: text('city').notNull(),
    country: text('country').notNull(),
    zip: text('zip').notNull(),
    latitude: numeric('latitude', { precision: 9, scale: 6 }),
    longitude: numeric('longitude', { precision: 9, scale: 6 }),
    bedrooms: integer('bedrooms').notNull(),
    bathrooms: integer('bathrooms').notNull(),
    features: jsonb('features').$type<string[]>(),
    priceMode: text('price_mode'),
    priceCurrency: text('price_currency'),
    priceAmount: numeric('price_amount'),
    priceMinimum: numeric('price_minimum'),
    priceMaximum: numeric('price_maximum'),
    legacyPriceText: text('legacy_price_text'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    check(
      'properties_coordinates_pair',
      sql`(${table.latitude} is null) = (${table.longitude} is null)`,
    ),
    check('properties_latitude_range', sql`${table.latitude} between -90 and 90`),
    check('properties_longitude_range', sql`${table.longitude} between -180 and 180`),
    check(
      'properties_features_strings',
      sql`${table.features} is null or (jsonb_typeof(${table.features}) = 'array' and not jsonb_path_exists(${table.features}, '$[*] ? (@.type() != "string")'))`,
    ),
    check(
      'properties_price_shape',
      sql`coalesce((
    (${table.priceMode} is null and ${table.priceCurrency} is null and ${table.priceAmount} is null and ${table.priceMinimum} is null and ${table.priceMaximum} is null)
    or (${table.priceMode} in ('fixed', 'starting') and ${table.priceCurrency} in ('INR', 'USD', 'EUR', 'GBP', 'AED') and ${table.priceAmount} is not null and ${table.priceMinimum} is null and ${table.priceMaximum} is null)
    or (${table.priceMode} = 'range' and ${table.priceCurrency} in ('INR', 'USD', 'EUR', 'GBP', 'AED') and ${table.priceAmount} is null and ${table.priceMinimum} is not null and ${table.priceMaximum} is not null)
    or (${table.priceMode} = 'contact' and ${table.priceCurrency} in ('INR', 'USD', 'EUR', 'GBP', 'AED') and ${table.priceAmount} is null and ${table.priceMinimum} is null and ${table.priceMaximum} is null)
  ), false)`,
    ),
    check(
      'properties_price_amount_valid',
      sql`${table.priceAmount} is null or (${table.priceAmount} > 0 and ${table.priceAmount} = round(${table.priceAmount}, 2))`,
    ),
    check(
      'properties_price_minimum_valid',
      sql`${table.priceMinimum} is null or (${table.priceMinimum} > 0 and ${table.priceMinimum} = round(${table.priceMinimum}, 2))`,
    ),
    check(
      'properties_price_maximum_valid',
      sql`${table.priceMaximum} is null or (${table.priceMaximum} > 0 and ${table.priceMaximum} = round(${table.priceMaximum}, 2))`,
    ),
    check(
      'properties_price_range_order',
      sql`${table.priceMinimum} is null or ${table.priceMaximum} is null or ${table.priceMaximum} >= ${table.priceMinimum}`,
    ),
  ],
);

export const propertyMedia = pgTable('property_media', {
  id: uuid('id').primaryKey(),
  propertyId: uuid('property_id').references(() => properties.id),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id),
  url: text('url').notNull(),
  kind: text('kind').notNull(),
  uploadStatus: text('upload_status'),
  roomType: text('room_type'),
  thumbnailUrl: text('thumbnail_url'),
  displayOrder: integer('display_order'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const propertyEditRequests = pgTable(
  'property_edit_requests',
  {
    id: uuid('id').primaryKey(),
    requesterId: uuid('requester_id')
      .notNull()
      .references(() => users.id),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id),
    priorState: jsonb('prior_state').$type<Record<string, unknown>>().notNull(),
    proposedState: jsonb('proposed_state').$type<Record<string, unknown>>().notNull(),
    status: text('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('property_edit_requests_property_id_idx').on(table.propertyId),
    index('property_edit_requests_requester_id_idx').on(table.requesterId),
  ],
);

export const propertyDeletionRequests = pgTable(
  'property_deletion_requests',
  {
    id: uuid('id').primaryKey(),
    requesterId: uuid('requester_id')
      .notNull()
      .references(() => users.id),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id),
    priorState: jsonb('prior_state').$type<Record<string, unknown>>().notNull(),
    reason: text('reason'),
    status: text('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('property_deletion_requests_property_id_idx').on(table.propertyId),
    index('property_deletion_requests_requester_id_idx').on(table.requesterId),
  ],
);

export const subscriptionPlans = pgTable('subscription_plans', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  price: numeric('price').notNull(),
  currency: text('currency').notNull(),
  propertyLimit: integer('property_limit').notNull(),
  duration: interval('duration').notNull(),
  active: boolean('active').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const paymentOrders = pgTable(
  'payment_orders',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    planId: uuid('plan_id')
      .notNull()
      .references(() => subscriptionPlans.id),
    planSnapshot: jsonb('plan_snapshot').$type<Record<string, unknown>>().notNull(),
    chargedAmount: numeric('charged_amount').notNull(),
    chargedCurrency: text('charged_currency').notNull(),
    status: text('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    check('payment_orders_positive_charge', sql`${table.chargedAmount} > 0`),
    unique('payment_orders_id_user_plan_unique').on(table.id, table.userId, table.planId),
    index('payment_orders_user_id_idx').on(table.userId),
    index('payment_orders_plan_id_idx').on(table.planId),
  ],
);

export const verifiedPaymentEvents = pgTable(
  'verified_payment_events',
  {
    id: uuid('id').primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => paymentOrders.id),
    provider: text('provider').notNull(),
    providerEventId: text('provider_event_id').notNull(),
    providerPaymentId: text('provider_payment_id').notNull(),
    eventType: text('event_type').notNull(),
    successful: boolean('successful').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    unique('verified_payment_events_provider_event_unique').on(
      table.provider,
      table.providerEventId,
    ),
    unique('verified_payment_events_id_order_successful_unique').on(
      table.id,
      table.orderId,
      table.successful,
    ),
    index('verified_payment_events_order_id_idx').on(table.orderId),
    index('verified_payment_events_provider_payment_idx').on(
      table.provider,
      table.providerPaymentId,
    ),
  ],
);

export const entitlementHistory = pgTable(
  'entitlement_history',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    planId: uuid('plan_id').notNull(),
    sourceOrderId: uuid('source_order_id').notNull(),
    sourceEventId: uuid('source_event_id').notNull(),
    sourceEventSuccessful: boolean('source_event_successful').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    status: text('status').notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.sourceEventId, table.sourceOrderId, table.sourceEventSuccessful],
      foreignColumns: [
        verifiedPaymentEvents.id,
        verifiedPaymentEvents.orderId,
        verifiedPaymentEvents.successful,
      ],
      name: 'entitlement_history_verified_success_fk',
    }),
    foreignKey({
      columns: [table.sourceOrderId, table.userId, table.planId],
      foreignColumns: [paymentOrders.id, paymentOrders.userId, paymentOrders.planId],
      name: 'entitlement_history_order_owner_plan_fk',
    }),
    check('entitlement_history_success_required', sql`${table.sourceEventSuccessful} = true`),
    unique('entitlement_history_source_event_unique').on(table.sourceEventId),
    index('entitlement_history_user_id_idx').on(table.userId),
    index('entitlement_history_plan_id_idx').on(table.planId),
    index('entitlement_history_source_order_id_idx').on(table.sourceOrderId),
  ],
);

export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<unknown>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const favorites = pgTable(
  'favorites',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('favorites_user_property_unique').on(table.userId, table.propertyId)],
);

export const enquiries = pgTable(
  'enquiries',
  {
    id: uuid('id').primaryKey(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    email: text('email').notNull(),
    preferredDate: date('preferred_date', { mode: 'string' }).notNull(),
    message: text('message'),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('enquiries_idempotency_key_unique').on(table.idempotencyKey),
    index('enquiries_property_id_idx').on(table.propertyId),
    check('enquiries_email_normalized', sql`${table.email} = lower(btrim(${table.email}))`),
    check('enquiries_phone_normalized', sql`${table.phone} ~ '^[+]?[0-9]+$'`),
  ],
);

export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').primaryKey(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id),
    visitType: text('visit_type'),
    date: date('date', { mode: 'string' }).notNull(),
    time: time('time'),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    notes: text('notes'),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('appointments_idempotency_key_unique').on(table.idempotencyKey),
    index('appointments_property_id_idx').on(table.propertyId),
    check(
      'appointments_email_normalized',
      sql`${table.email} is null or ${table.email} = lower(btrim(${table.email}))`,
    ),
    check('appointments_phone_normalized', sql`${table.phone} ~ '^[+]?[0-9]+$'`),
  ],
);

export const newsletterSubscriptions = pgTable(
  'newsletter_subscriptions',
  {
    id: uuid('id').primaryKey(),
    email: text('email').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('newsletter_subscriptions_email_unique').on(table.email),
    unique('newsletter_subscriptions_idempotency_key_unique').on(table.idempotencyKey),
    check(
      'newsletter_subscriptions_email_normalized',
      sql`${table.email} = lower(btrim(${table.email}))`,
    ),
  ],
);
