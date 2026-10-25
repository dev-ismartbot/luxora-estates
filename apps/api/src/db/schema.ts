import { sql } from 'drizzle-orm';
import { locationCities } from './location-schema.js';
export { locationCities, locationAliases } from './location-schema.js';
import { organizations, developments, realAssets, mediaAssets } from './enterprise-schema.js';
import type { PropertySpecifications } from '@luxora/contracts';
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
  uniqueIndex,
  primaryKey,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    passwordHash: text('password_hash'),
    mfaSecretEncrypted: text('mfa_secret_encrypted'),
    mfaEnabledAt: timestamp('mfa_enabled_at', { withTimezone: true }),
    mfaLastStep: integer('mfa_last_step'),
    role: text('role').notNull(),
    phone: text('phone'),
    bio: text('bio'),
    company: text('company'),
    photoMediaId: uuid('photo_media_id'),
    specializations: jsonb('specializations')
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    unique('users_email_unique').on(table.email),
    uniqueIndex('users_builder_company_unique')
      .on(sql`lower(btrim(${table.company}))`)
      .where(
        sql`${table.role} = 'builder' and ${table.company} is not null and ${table.deletedAt} is null`,
      ),
  ],
);

export const refreshSessions = pgTable(
  'refresh_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    sessionId: uuid('session_id').notNull().defaultRandom().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    mfaVerifiedAt: timestamp('mfa_verified_at', { withTimezone: true }),
    authenticatedAt: timestamp('authenticated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('refresh_sessions_user_id_idx').on(table.userId)],
);

export const oauthIdentities = pgTable(
  'oauth_identities',
  {
    provider: text('provider').notNull(),
    subject: text('subject').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.subject] }),
    index('oauth_identities_user_id_idx').on(table.userId),
  ],
);

export const authFlows = pgTable(
  'auth_flows',
  {
    tokenHash: text('token_hash').primaryKey(),
    kind: text('kind').notNull(),
    browserHash: text('browser_hash').notNull(),
    payload: jsonb('payload').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('auth_flows_expires_at_idx').on(table.expiresAt)],
);

export const properties = pgTable(
  'properties',
  {
    id: uuid('id').primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id),
    organizationId: uuid('organization_id').references(() => organizations.id),
    assetId: uuid('asset_id').references(() => realAssets.id),
    developmentId: uuid('development_id').references(() => developments.id),
    specifications: jsonb('specifications')
      .$type<PropertySpecifications>()
      .notNull()
      .default({ areas: [], addressVisibility: 'exact', verificationStatus: 'unverified' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    propertyType: text('property_type').notNull(),
    listingType: text('listing_type').notNull(),
    status: text('status').notNull(),
    publicationExpiresAt: timestamp('publication_expires_at', { withTimezone: true }),
    street: text('street').notNull(),
    city: text('city').notNull(),
    country: text('country').notNull(),
    zip: text('zip').notNull(),
    latitude: numeric('latitude', { precision: 9, scale: 6 }),
    cityId: uuid('city_id'),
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
    index('properties_owner_state_idx').on(table.ownerId, table.status),
    index('properties_public_location_idx')
      .on(table.country, table.city, table.status)
      .where(sql`${table.deletedAt} is null`),
    index('properties_published_date_idx')
      .on(table.createdAt, table.id)
      .where(sql`${table.status}='available' and ${table.deletedAt} is null`),
    index('properties_organization_idx').on(table.organizationId),
    index('properties_city_id_idx').on(table.cityId),
    foreignKey({
      columns: [table.cityId],
      foreignColumns: [locationCities.id],
      name: 'properties_city_id_fkey',
    }),
    check('properties_rooms_nonnegative', sql`${table.bedrooms}>=0 and ${table.bathrooms}>=0`),
    check(
      'properties_single_offer_target',
      sql`${table.assetId} is null or ${table.developmentId} is null`,
    ),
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

export const propertyMedia = pgTable(
  'property_media',
  {
    id: uuid('id').primaryKey(),
    assetId: uuid('asset_id').references(() => mediaAssets.id),
    altText: text('alt_text'),
    caption: text('caption'),
    category: text('category'),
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
  },
  (t) => [
    index('property_media_listing_order_idx').on(t.propertyId, t.displayOrder),
    index('property_media_owner_idx').on(t.ownerId),
  ],
);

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
    providerOrderId: text('provider_order_id'),
    providerReceipt: text('provider_receipt'),
    idempotencyKey: text('idempotency_key'),
    idempotencyPayloadHash: text('idempotency_payload_hash'),
    status: text('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    check('payment_orders_positive_charge', sql`${table.chargedAmount} > 0`),
    unique('payment_orders_id_user_plan_unique').on(table.id, table.userId, table.planId),
    index('payment_orders_user_id_idx').on(table.userId),
    index('payment_orders_plan_id_idx').on(table.planId),
    uniqueIndex('payment_orders_provider_order_unique')
      .on(table.providerOrderId)
      .where(sql`${table.providerOrderId} is not null`),
    uniqueIndex('payment_orders_user_idempotency_unique')
      .on(table.userId, table.idempotencyKey)
      .where(sql`${table.idempotencyKey} is not null`),
    uniqueIndex('payment_orders_provider_receipt_unique')
      .on(table.providerReceipt)
      .where(sql`${table.providerReceipt} is not null`),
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
    status: text('status').notNull().default('to_contact'),
    statusUpdatedAt: timestamp('status_updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('enquiries_idempotency_key_unique').on(table.idempotencyKey),
    index('enquiries_property_id_idx').on(table.propertyId),
    check('enquiries_email_normalized', sql`${table.email} = lower(btrim(${table.email}))`),
    check('enquiries_phone_normalized', sql`${table.phone} ~ '^[+]?[0-9]+$'`),
    check(
      'enquiries_status_valid',
      sql`${table.status} in ('to_contact', 'contacted', 'finished')`,
    ),
    index('enquiries_status_idx').on(table.status),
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
    status: text('status').notNull().default('to_contact'),
    statusUpdatedAt: timestamp('status_updated_at', { withTimezone: true }).notNull().defaultNow(),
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
    check(
      'appointments_status_valid',
      sql`${table.status} in ('to_contact', 'contacted', 'finished')`,
    ),
    index('appointments_status_idx').on(table.status),
  ],
);

export const newsletterSubscriptions = pgTable(
  'newsletter_subscriptions',
  {
    id: uuid('id').primaryKey(),
    email: text('email').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    status: text('status').notNull().default('pending'),
    confirmationExpiresAt: timestamp('confirmation_expires_at', { withTimezone: true }),
    confirmationSentAt: timestamp('confirmation_sent_at', { withTimezone: true }),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    unsubscribedAt: timestamp('unsubscribed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('newsletter_subscriptions_email_unique').on(table.email),
    unique('newsletter_subscriptions_idempotency_key_unique').on(table.idempotencyKey),
    index('newsletter_subscriptions_status_created_idx').on(table.status, table.createdAt),
    check(
      'newsletter_subscriptions_status_check',
      sql`${table.status} in ('pending','active','unsubscribed')`,
    ),
    check(
      'newsletter_subscriptions_email_normalized',
      sql`${table.email} = lower(btrim(${table.email}))`,
    ),
  ],
);

export const newsletterCampaigns = pgTable(
  'newsletter_campaigns',
  {
    id: uuid('id').primaryKey(),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    status: text('status').notNull().default('sending'),
    recipientCount: integer('recipient_count').notNull().default(0),
    sentCount: integer('sent_count').notNull().default(0),
    failedCount: integer('failed_count').notNull().default(0),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    idempotencyKey: text('idempotency_key').notNull(),
    payloadHash: text('payload_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    check('newsletter_campaigns_status_check', sql`${table.status} in ('sending','sent','failed')`),
    check(
      'newsletter_campaigns_counts_nonnegative',
      sql`${table.recipientCount} >= 0 and ${table.sentCount} >= 0 and ${table.failedCount} >= 0`,
    ),
    index('newsletter_campaigns_created_at_idx').on(table.createdAt),
    unique('newsletter_campaigns_idempotency_key_unique').on(table.idempotencyKey),
  ],
);

export const publicFormIdempotency = pgTable(
  'public_form_idempotency',
  {
    id: uuid('id').primaryKey(),
    formType: text('form_type').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    payloadHash: text('payload_hash').notNull(),
    // The form type selects which receipt table owns this UUID.
    responseId: uuid('response_id').notNull(),
    responseStatus: integer('response_status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('public_form_idempotency_type_key_unique').on(table.formType, table.idempotencyKey),
    check(
      'public_form_idempotency_form_type',
      sql`${table.formType} in ('enquiry', 'appointment', 'newsletter')`,
    ),
    check('public_form_idempotency_hash', sql`${table.payloadHash} ~ '^[a-f0-9]{64}$'`),
    check('public_form_idempotency_status', sql`${table.responseStatus} in (200, 201)`),
  ],
);

type ChatFilters = Partial<import('@luxora/contracts').ChatFilters>;

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
};

type ChatResultTurn = { propertyIds: string[] };

export const chatFilterState = pgTable(
  'chat_filter_state',
  {
    conversationId: uuid('conversation_id').primaryKey(),
    userId: uuid('user_id').references(() => users.id),
    visitorSessionHash: text('visitor_session_hash'),
    filters: jsonb('filters').$type<ChatFilters>().notNull(),
    messages: jsonb('messages').$type<ChatMessage[]>().notNull(),
    resultHistory: jsonb('result_history').$type<ChatResultTurn[]>().notNull(),
    focusIds: jsonb('focus_ids').$type<string[]>().notNull(),
    locality: jsonb('locality')
      .$type<{
        city: string | null;
        country: string | null;
        pending?: ChatFilters;
        unsupportedTravel?: boolean;
        seenIds?: string[];
        lastRequestId?: string;
        lastResultIds?: string[];
      }>()
      .notNull(),
    contextExpiresAt: timestamp('context_expires_at', { withTimezone: true }).notNull(),
    turnLockToken: uuid('turn_lock_token'),
    turnLockExpiresAt: timestamp('turn_lock_expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      'chat_filter_state_one_owner',
      sql`(${table.userId} is null) <> (${table.visitorSessionHash} is null)`,
    ),
    check(
      'chat_filter_state_lock_pair',
      sql`(${table.turnLockToken} is null) = (${table.turnLockExpiresAt} is null)`,
    ),
    check(
      'chat_filter_state_messages_cap',
      sql`jsonb_typeof(${table.messages}) = 'array' and jsonb_array_length(${table.messages}) <= 12`,
    ),
    check(
      'chat_filter_state_result_history_cap',
      sql`jsonb_typeof(${table.resultHistory}) = 'array' and jsonb_array_length(${table.resultHistory}) <= 4`,
    ),
    check(
      'chat_filter_state_result_ids_cap',
      sql`not jsonb_path_exists(${table.resultHistory}, '$[*].propertyIds ? (@.size() > 8)')`,
    ),
    check(
      'chat_filter_state_focus_ids_cap',
      sql`jsonb_typeof(${table.focusIds}) = 'array' and jsonb_array_length(${table.focusIds}) <= 2`,
    ),
    index('chat_filter_state_user_id_idx').on(table.userId),
    index('chat_filter_state_visitor_session_hash_idx').on(table.visitorSessionHash),
    index('chat_filter_state_context_expires_at_idx').on(table.contextExpiresAt),
  ],
);

export * from './enterprise-schema.js';
