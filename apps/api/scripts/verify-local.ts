import { readFileSync } from 'node:fs';
import { config } from 'dotenv';
import { Client } from 'pg';

config({ path: ['.env.local', '.env'], quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required');

let parsedUrl: URL;
try {
  parsedUrl = new URL(databaseUrl);
} catch {
  throw new Error('DATABASE_URL must be a valid PostgreSQL URL');
}

if (
  process.env.APP_ENV !== 'local' ||
  process.env.NODE_ENV !== 'development' ||
  !['postgres:', 'postgresql:'].includes(parsedUrl.protocol) ||
  !['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname) ||
  parsedUrl.pathname !== '/luxora_estates_local' ||
  Boolean(parsedUrl.search || parsedUrl.hash)
) {
  throw new Error('Verification is restricted to localhost/luxora_estates_local');
}

const client = new Client({ connectionString: databaseUrl });
try {
  await client.connect();
  const database = await client.query<{ name: string }>('select current_database() as name');
  if (database.rows[0]?.name !== 'luxora_estates_local') throw new Error('Unexpected database');

  const tables = await client.query<{ table_name: string }>(
    "select table_name from information_schema.tables where table_schema = 'public' and table_name = any($1) order by table_name",
    [
      [
        'users',
        'properties',
        'property_media',
        'favorites',
        'refresh_sessions',
        'property_edit_requests',
        'property_deletion_requests',
        'subscription_plans',
        'system_settings',
        'payment_orders',
        'verified_payment_events',
        'entitlement_history',
        'enquiries',
        'appointments',
        'newsletter_campaigns',
        'newsletter_subscriptions',
        'public_form_idempotency',
        'chat_filter_state',
        'auth_flows',
        'oauth_identities',
      ],
    ],
  );
  const constraints = await client.query<{ constraint_type: string; total: number }>(
    "select constraint_type, count(*)::integer as total from information_schema.table_constraints where table_schema = 'public' and table_name = any($1) group by constraint_type order by constraint_type",
    [
      [
        'users',
        'properties',
        'property_media',
        'favorites',
        'refresh_sessions',
        'property_edit_requests',
        'property_deletion_requests',
        'subscription_plans',
        'system_settings',
        'payment_orders',
        'verified_payment_events',
        'entitlement_history',
        'enquiries',
        'appointments',
        'newsletter_campaigns',
        'newsletter_subscriptions',
        'public_form_idempotency',
        'chat_filter_state',
        'auth_flows',
        'oauth_identities',
      ],
    ],
  );
  const userNameUniqueConstraint = await client.query<{ constraint_name: string }>(
    "select constraint_name from information_schema.table_constraints where table_schema = 'public' and table_name = 'users' and constraint_name = 'users_name_unique'",
  );
  const builderCompanyIndex = await client.query<{ indexdef: string }>(
    "select indexdef from pg_indexes where schemaname = 'public' and tablename = 'users' and indexname = 'users_builder_company_unique'",
  );
  const journal = await client.query<{ total: number }>(
    'select count(*)::integer as total from drizzle.__drizzle_migrations',
  );
  const columns = await client.query<{
    table_name: string;
    column_name: string;
    is_nullable: string;
    data_type: string;
    numeric_precision: number | null;
    numeric_scale: number | null;
    column_default: string | null;
  }>(
    "select table_name, column_name, is_nullable, data_type, numeric_precision, numeric_scale, column_default from information_schema.columns where table_schema = 'public' and (table_name in ('refresh_sessions', 'property_edit_requests', 'property_deletion_requests', 'subscription_plans', 'system_settings', 'payment_orders', 'verified_payment_events', 'entitlement_history', 'enquiries', 'appointments', 'newsletter_campaigns', 'newsletter_subscriptions', 'public_form_idempotency', 'chat_filter_state') or (table_name in ('users', 'properties') and column_name = 'deleted_at') or (table_name = 'users' and column_name in ('photo_media_id', 'specializations')) or (table_name = 'properties' and column_name = any($1)) or (table_name = 'property_media' and column_name in ('upload_status', 'owner_id'))) ",
    [
      [
        'latitude',
        'longitude',
        'features',
        'price_mode',
        'price_currency',
        'price_amount',
        'price_minimum',
        'price_maximum',
        'legacy_price_text',
      ],
    ],
  );
  const propertyChecks = await client.query<{ conname: string }>(
    "select conname from pg_constraint where conrelid = 'public.properties'::regclass and contype = 'c'",
  );
  const indexes = await client.query<{ indexname: string }>(
    "select indexname from pg_indexes where schemaname = 'public' and tablename = 'refresh_sessions'",
  );
  const sessionForeignKey = await client.query<{ confdeltype: string; confupdtype: string }>(
    "select confdeltype, confupdtype from pg_constraint where conname = 'refresh_sessions_user_id_users_id_fk'",
  );
  const mediaOwnerForeignKey = await client.query<{ confdeltype: string; confupdtype: string }>(
    "select confdeltype, confupdtype from pg_constraint where conname = 'property_media_owner_id_users_id_fk'",
  );
  const requestForeignKeys = await client.query<{
    conname: string;
    confdeltype: string;
    confupdtype: string;
  }>('select conname, confdeltype, confupdtype from pg_constraint where conname = any($1)', [
    [
      'property_edit_requests_requester_id_users_id_fk',
      'property_edit_requests_property_id_properties_id_fk',
      'property_deletion_requests_requester_id_users_id_fk',
      'property_deletion_requests_property_id_properties_id_fk',
    ],
  ]);
  const requestIndexes = await client.query<{ tablename: string; indexname: string }>(
    "select tablename, indexname from pg_indexes where schemaname = 'public' and tablename in ('property_edit_requests', 'property_deletion_requests')",
  );
  const names = tables.rows.map((row) => row.table_name);
  const sessionColumns = columns.rows.filter((row) => row.table_name === 'refresh_sessions');
  const propertyColumns = columns.rows.filter((row) => row.table_name === 'properties');
  const requestTables = ['property_edit_requests', 'property_deletion_requests'];
  const planColumns = columns.rows.filter((row) => row.table_name === 'subscription_plans');
  const settingColumns = columns.rows.filter((row) => row.table_name === 'system_settings');
  const requiredPropertyChecks = [
    'properties_coordinates_pair',
    'properties_latitude_range',
    'properties_longitude_range',
    'properties_features_strings',
    'properties_price_shape',
    'properties_price_amount_valid',
    'properties_price_minimum_valid',
    'properties_price_maximum_valid',
    'properties_price_range_order',
  ];
  if (
    names.join(',') !==
      'appointments,auth_flows,chat_filter_state,enquiries,entitlement_history,favorites,newsletter_campaigns,newsletter_subscriptions,oauth_identities,payment_orders,properties,property_deletion_requests,property_edit_requests,property_media,public_form_idempotency,refresh_sessions,subscription_plans,system_settings,users,verified_payment_events' ||
    journal.rows[0]?.total !==
      (
        JSON.parse(
          readFileSync(new URL('../drizzle/meta/_journal.json', import.meta.url), 'utf8'),
        ) as { entries: unknown[] }
      ).entries.length ||
    userNameUniqueConstraint.rowCount !== 0 ||
    builderCompanyIndex.rowCount !== 1 ||
    !builderCompanyIndex.rows[0]?.indexdef.includes('lower(btrim(company))') ||
    planColumns
      .map((row) => row.column_name)
      .sort()
      .join(',') !== 'active,created_at,currency,duration,id,name,price,property_limit' ||
    planColumns.some((row) => row.is_nullable !== 'NO' || row.column_default !== null) ||
    ![
      ['active', 'boolean'],
      ['created_at', 'timestamp with time zone'],
      ['currency', 'text'],
      ['duration', 'interval'],
      ['id', 'uuid'],
      ['name', 'text'],
      ['price', 'numeric'],
      ['property_limit', 'integer'],
    ].every(
      ([name, type]) => planColumns.find((row) => row.column_name === name)?.data_type === type,
    ) ||
    planColumns.find((row) => row.column_name === 'price')?.numeric_precision !== null ||
    settingColumns
      .map((row) => row.column_name)
      .sort()
      .join(',') !== 'created_at,key,value' ||
    settingColumns.some((row) => row.is_nullable !== 'NO' || row.column_default !== null) ||
    ![
      ['created_at', 'timestamp with time zone'],
      ['key', 'text'],
      ['value', 'jsonb'],
    ].every(
      ([name, type]) => settingColumns.find((row) => row.column_name === name)?.data_type === type,
    ) ||
    !requestTables.every((tableName) => {
      const requestColumns = columns.rows.filter((row) => row.table_name === tableName);
      const expected =
        tableName === 'property_edit_requests'
          ? [
              'created_at',
              'id',
              'prior_state',
              'property_id',
              'proposed_state',
              'requester_id',
              'status',
            ]
          : ['created_at', 'id', 'prior_state', 'property_id', 'reason', 'requester_id', 'status'];
      return (
        requestColumns
          .map((row) => row.column_name)
          .sort()
          .join(',') === expected.join(',') &&
        requestColumns.every(
          (row) => row.is_nullable === (row.column_name === 'reason' ? 'YES' : 'NO'),
        ) &&
        [
          'prior_state',
          ...(tableName === 'property_edit_requests' ? ['proposed_state'] : []),
        ].every(
          (name) => requestColumns.find((row) => row.column_name === name)?.data_type === 'jsonb',
        ) &&
        requestColumns.find((row) => row.column_name === 'status')?.data_type === 'text' &&
        requestColumns.find((row) => row.column_name === 'status')?.column_default === null &&
        requestColumns.find((row) => row.column_name === 'id')?.data_type === 'uuid' &&
        ['requester_id', 'property_id'].every(
          (name) => requestColumns.find((row) => row.column_name === name)?.data_type === 'uuid',
        ) &&
        ['property_id', 'requester_id'].every((name) =>
          requestIndexes.rows.some(
            (row) => row.tablename === tableName && row.indexname === `${tableName}_${name}_idx`,
          ),
        )
      );
    }) ||
    requestForeignKeys.rows.length !== 4 ||
    requestForeignKeys.rows.some((row) => row.confdeltype !== 'a' || row.confupdtype !== 'a') ||
    columns.rows.find(
      (row) => row.table_name === 'property_media' && row.column_name === 'upload_status',
    )?.is_nullable !== 'YES' ||
    columns.rows.find(
      (row) => row.table_name === 'property_media' && row.column_name === 'upload_status',
    )?.data_type !== 'text' ||
    columns.rows.find(
      (row) => row.table_name === 'property_media' && row.column_name === 'upload_status',
    )?.column_default !== null ||
    columns.rows.find(
      (row) => row.table_name === 'property_media' && row.column_name === 'owner_id',
    )?.is_nullable !== 'NO' ||
    mediaOwnerForeignKey.rows[0]?.confdeltype !== 'a' ||
    mediaOwnerForeignKey.rows[0]?.confupdtype !== 'a' ||
    columns.rows.find((row) => row.table_name === 'users' && row.column_name === 'deleted_at')
      ?.is_nullable !== 'YES' ||
    columns.rows.find((row) => row.table_name === 'users' && row.column_name === 'photo_media_id')
      ?.data_type !== 'uuid' ||
    columns.rows.find((row) => row.table_name === 'users' && row.column_name === 'photo_media_id')
      ?.is_nullable !== 'YES' ||
    columns.rows.find((row) => row.table_name === 'users' && row.column_name === 'specializations')
      ?.data_type !== 'jsonb' ||
    columns.rows.find((row) => row.table_name === 'users' && row.column_name === 'specializations')
      ?.column_default !== "'[]'::jsonb" ||
    columns.rows.find((row) => row.table_name === 'properties' && row.column_name === 'deleted_at')
      ?.is_nullable !== 'YES' ||
    sessionColumns
      .map((row) => row.column_name)
      .sort()
      .join(',') !==
      'authenticated_at,created_at,expires_at,mfa_verified_at,revoked_at,session_id,token_hash,user_id' ||
    sessionColumns.find((row) => row.column_name === 'revoked_at')?.is_nullable !== 'YES' ||
    sessionColumns.some(
      (row) =>
        !['revoked_at', 'mfa_verified_at'].includes(row.column_name) && row.is_nullable !== 'NO',
    ) ||
    !indexes.rows.some((row) => row.indexname === 'refresh_sessions_user_id_idx') ||
    !indexes.rows.some((row) => row.indexname === 'refresh_sessions_pkey') ||
    sessionForeignKey.rows[0]?.confdeltype !== 'a' ||
    sessionForeignKey.rows[0]?.confupdtype !== 'a' ||
    !['latitude', 'longitude'].every((name) => {
      const column = propertyColumns.find((row) => row.column_name === name);
      return (
        column?.is_nullable === 'YES' &&
        column.data_type === 'numeric' &&
        column.numeric_precision === 9 &&
        column.numeric_scale === 6
      );
    }) ||
    !['price_amount', 'price_minimum', 'price_maximum'].every((name) => {
      const column = propertyColumns.find((row) => row.column_name === name);
      return (
        column?.is_nullable === 'YES' &&
        column.data_type === 'numeric' &&
        column.numeric_precision === null
      );
    }) ||
    propertyColumns.find((row) => row.column_name === 'features')?.data_type !== 'jsonb' ||
    !['price_mode', 'price_currency', 'legacy_price_text'].every(
      (name) => propertyColumns.find((row) => row.column_name === name)?.data_type === 'text',
    ) ||
    !requiredPropertyChecks.every((name) => propertyChecks.rows.some((row) => row.conname === name))
  ) {
    throw new Error('Schema or migration journal is incomplete');
  }
  const paymentTables = ['payment_orders', 'verified_payment_events', 'entitlement_history'];
  const paymentColumns = columns.rows.filter((row) => paymentTables.includes(row.table_name));
  const paymentConstraints = await client.query<{
    conname: string;
    contype: string;
    confdeltype: string;
    confupdtype: string;
  }>(
    "select conname, contype, confdeltype, confupdtype from pg_constraint where conrelid in ('public.payment_orders'::regclass, 'public.verified_payment_events'::regclass, 'public.entitlement_history'::regclass)",
  );
  const paymentIndexes = await client.query<{ tablename: string; indexname: string }>(
    "select tablename, indexname from pg_indexes where schemaname = 'public' and tablename in ('payment_orders', 'verified_payment_events', 'entitlement_history')",
  );
  const orderTrigger = await client.query<{ tgname: string }>(
    "select tgname from pg_trigger where tgrelid = 'public.payment_orders'::regclass and not tgisinternal and tgname = 'payment_orders_preserve_terms_before_update'",
  );
  const requiredPaymentColumns: [string, string, string, string][] = [
    ['payment_orders', 'provider_order_id', 'text', 'YES'],
    ['payment_orders', 'provider_receipt', 'text', 'YES'],
    ['payment_orders', 'idempotency_key', 'text', 'YES'],
    ['payment_orders', 'idempotency_payload_hash', 'text', 'YES'],
    ['payment_orders', 'plan_snapshot', 'jsonb', 'NO'],
    ['payment_orders', 'charged_amount', 'numeric', 'NO'],
    ['payment_orders', 'charged_currency', 'text', 'NO'],
    ['payment_orders', 'status', 'text', 'NO'],
    ['verified_payment_events', 'provider', 'text', 'NO'],
    ['verified_payment_events', 'provider_event_id', 'text', 'NO'],
    ['verified_payment_events', 'provider_payment_id', 'text', 'NO'],
    ['verified_payment_events', 'event_type', 'text', 'NO'],
    ['verified_payment_events', 'successful', 'boolean', 'NO'],
    ['verified_payment_events', 'received_at', 'timestamp with time zone', 'NO'],
    ['verified_payment_events', 'verified_at', 'timestamp with time zone', 'NO'],
    ['entitlement_history', 'source_event_id', 'uuid', 'NO'],
    ['entitlement_history', 'source_event_successful', 'boolean', 'NO'],
    ['entitlement_history', 'started_at', 'timestamp with time zone', 'NO'],
    ['entitlement_history', 'ended_at', 'timestamp with time zone', 'YES'],
    ['entitlement_history', 'status', 'text', 'NO'],
  ];
  const requiredPaymentConstraints = [
    'payment_orders_positive_charge',
    'payment_orders_id_user_plan_unique',
    'verified_payment_events_provider_event_unique',
    'verified_payment_events_id_order_successful_unique',
    'entitlement_history_source_event_unique',
    'entitlement_history_success_required',
  ];
  const requiredPaymentForeignKeys = [
    'payment_orders_user_id_users_id_fk',
    'payment_orders_plan_id_subscription_plans_id_fk',
    'verified_payment_events_order_id_payment_orders_id_fk',
    'entitlement_history_verified_success_fk',
    'entitlement_history_order_owner_plan_fk',
  ];
  const requiredPaymentIndexes = [
    'payment_orders_user_id_idx',
    'payment_orders_plan_id_idx',
    'payment_orders_provider_order_unique',
    'payment_orders_provider_receipt_unique',
    'payment_orders_user_idempotency_unique',
    'verified_payment_events_order_id_idx',
    'verified_payment_events_provider_payment_idx',
    'entitlement_history_user_id_idx',
    'entitlement_history_plan_id_idx',
    'entitlement_history_source_order_id_idx',
  ];
  if (
    !requiredPaymentColumns.every(([tableName, columnName, dataType, nullable]) =>
      paymentColumns.some(
        (row) =>
          row.table_name === tableName &&
          row.column_name === columnName &&
          row.data_type === dataType &&
          row.is_nullable === nullable,
      ),
    ) ||
    paymentColumns.find(
      (row) => row.table_name === 'payment_orders' && row.column_name === 'charged_amount',
    )?.numeric_precision !== null ||
    !requiredPaymentConstraints.every((name) =>
      paymentConstraints.rows.some((row) => row.conname === name),
    ) ||
    !requiredPaymentForeignKeys.every((name) =>
      paymentConstraints.rows.some(
        (row) =>
          row.conname === name &&
          row.contype === 'f' &&
          row.confdeltype === 'a' &&
          row.confupdtype === 'a',
      ),
    ) ||
    !requiredPaymentIndexes.every((name) =>
      paymentIndexes.rows.some((row) => row.indexname === name),
    ) ||
    orderTrigger.rows.length !== 1
  ) {
    throw new Error('Payment schema or order immutability is incomplete');
  }
  const formColumns: [string, string, string, string][] = [
    ['enquiries', 'property_id', 'uuid', 'NO'],
    ['enquiries', 'name', 'text', 'NO'],
    ['enquiries', 'phone', 'text', 'NO'],
    ['enquiries', 'email', 'text', 'NO'],
    ['enquiries', 'preferred_date', 'date', 'NO'],
    ['enquiries', 'message', 'text', 'YES'],
    ['enquiries', 'idempotency_key', 'text', 'NO'],
    ['appointments', 'property_id', 'uuid', 'NO'],
    ['appointments', 'visit_type', 'text', 'YES'],
    ['appointments', 'date', 'date', 'NO'],
    ['appointments', 'time', 'time without time zone', 'YES'],
    ['appointments', 'name', 'text', 'NO'],
    ['appointments', 'phone', 'text', 'NO'],
    ['appointments', 'email', 'text', 'YES'],
    ['appointments', 'notes', 'text', 'YES'],
    ['appointments', 'idempotency_key', 'text', 'NO'],
    ['newsletter_subscriptions', 'email', 'text', 'NO'],
    ['newsletter_subscriptions', 'idempotency_key', 'text', 'NO'],
    ['newsletter_subscriptions', 'status', 'text', 'NO'],
    ['newsletter_subscriptions', 'confirmation_expires_at', 'timestamp with time zone', 'YES'],
    ['newsletter_subscriptions', 'confirmed_at', 'timestamp with time zone', 'YES'],
    ['newsletter_subscriptions', 'unsubscribed_at', 'timestamp with time zone', 'YES'],
    ['newsletter_campaigns', 'subject', 'text', 'NO'],
    ['newsletter_campaigns', 'body', 'text', 'NO'],
    ['newsletter_campaigns', 'status', 'text', 'NO'],
    ['newsletter_campaigns', 'created_by', 'uuid', 'NO'],
    ['public_form_idempotency', 'form_type', 'text', 'NO'],
    ['public_form_idempotency', 'idempotency_key', 'text', 'NO'],
    ['public_form_idempotency', 'payload_hash', 'text', 'NO'],
    ['public_form_idempotency', 'response_id', 'uuid', 'NO'],
    ['public_form_idempotency', 'response_status', 'integer', 'NO'],
  ];
  const formConstraints = await client.query<{
    conname: string;
    contype: string;
    confdeltype: string;
    confupdtype: string;
  }>(
    "select conname, contype, confdeltype, confupdtype from pg_constraint where conrelid in ('public.enquiries'::regclass, 'public.appointments'::regclass, 'public.newsletter_subscriptions'::regclass, 'public.newsletter_campaigns'::regclass, 'public.public_form_idempotency'::regclass)",
  );
  const formIndexes = await client.query<{ indexname: string }>(
    "select indexname from pg_indexes where schemaname = 'public' and tablename in ('enquiries', 'appointments', 'newsletter_subscriptions', 'newsletter_campaigns')",
  );
  if (
    !formColumns.every(([tableName, columnName, dataType, nullable]) =>
      columns.rows.some(
        (row) =>
          row.table_name === tableName &&
          row.column_name === columnName &&
          row.data_type === dataType &&
          row.is_nullable === nullable,
      ),
    ) ||
    !['appointments', 'enquiries', 'newsletter_subscriptions'].every((tableName) =>
      formConstraints.rows.some(
        (row) => row.conname === `${tableName}_idempotency_key_unique` && row.contype === 'u',
      ),
    ) ||
    !formConstraints.rows.some(
      (row) => row.conname === 'public_form_idempotency_type_key_unique' && row.contype === 'u',
    ) ||
    ![
      'public_form_idempotency_form_type',
      'public_form_idempotency_hash',
      'public_form_idempotency_status',
    ].every((name) =>
      formConstraints.rows.some((row) => row.conname === name && row.contype === 'c'),
    ) ||
    !formConstraints.rows.some(
      (row) => row.conname === 'newsletter_subscriptions_email_unique' && row.contype === 'u',
    ) ||
    !formConstraints.rows.some(
      (row) => row.conname === 'newsletter_subscriptions_status_check' && row.contype === 'c',
    ) ||
    !formConstraints.rows.some(
      (row) => row.conname === 'newsletter_campaigns_status_check' && row.contype === 'c',
    ) ||
    !formConstraints.rows.some(
      (row) => row.conname === 'newsletter_campaigns_created_by_users_id_fk' && row.contype === 'f',
    ) ||
    !['newsletter_subscriptions_status_created_idx', 'newsletter_campaigns_created_at_idx'].every(
      (name) => formIndexes.rows.some((row) => row.indexname === name),
    ) ||
    !['appointments', 'enquiries'].every(
      (tableName) =>
        formConstraints.rows.some(
          (row) =>
            row.conname === `${tableName}_property_id_properties_id_fk` &&
            row.contype === 'f' &&
            row.confdeltype === 'a' &&
            row.confupdtype === 'a',
        ) && formIndexes.rows.some((row) => row.indexname === `${tableName}_property_id_idx`),
    ) ||
    ![
      'appointments_email_normalized',
      'appointments_phone_normalized',
      'enquiries_email_normalized',
      'enquiries_phone_normalized',
      'newsletter_subscriptions_email_normalized',
    ].every((name) =>
      formConstraints.rows.some((row) => row.conname === name && row.contype === 'c'),
    )
  ) {
    throw new Error('Public form schema is incomplete');
  }
  const chatColumns: [string, string, string][] = [
    ['conversation_id', 'uuid', 'NO'],
    ['user_id', 'uuid', 'YES'],
    ['visitor_session_hash', 'text', 'YES'],
    ['filters', 'jsonb', 'NO'],
    ['messages', 'jsonb', 'NO'],
    ['result_history', 'jsonb', 'NO'],
    ['focus_ids', 'jsonb', 'NO'],
    ['locality', 'jsonb', 'NO'],
    ['context_expires_at', 'timestamp with time zone', 'NO'],
    ['turn_lock_token', 'uuid', 'YES'],
    ['turn_lock_expires_at', 'timestamp with time zone', 'YES'],
    ['created_at', 'timestamp with time zone', 'NO'],
  ];
  const chatConstraints = await client.query<{
    conname: string;
    contype: string;
    confdeltype: string;
    confupdtype: string;
  }>(
    "select conname, contype, confdeltype, confupdtype from pg_constraint where conrelid = 'public.chat_filter_state'::regclass",
  );
  const chatIndexes = await client.query<{ indexname: string }>(
    "select indexname from pg_indexes where schemaname = 'public' and tablename = 'chat_filter_state'",
  );
  if (
    !chatColumns.every(([name, type, nullable]) =>
      columns.rows.some(
        (row) =>
          row.table_name === 'chat_filter_state' &&
          row.column_name === name &&
          row.data_type === type &&
          row.is_nullable === nullable,
      ),
    ) ||
    !chatConstraints.rows.some(
      (row) => row.conname === 'chat_filter_state_pkey' && row.contype === 'p',
    ) ||
    !chatConstraints.rows.some(
      (row) =>
        row.conname === 'chat_filter_state_user_id_users_id_fk' &&
        row.contype === 'f' &&
        row.confdeltype === 'a' &&
        row.confupdtype === 'a',
    ) ||
    ![
      'one_owner',
      'lock_pair',
      'messages_cap',
      'result_history_cap',
      'result_ids_cap',
      'focus_ids_cap',
    ].every((suffix) =>
      chatConstraints.rows.some(
        (row) => row.conname === `chat_filter_state_${suffix}` && row.contype === 'c',
      ),
    ) ||
    !['user_id', 'visitor_session_hash', 'context_expires_at'].every((column) =>
      chatIndexes.rows.some((row) => row.indexname === `chat_filter_state_${column}_idx`),
    )
  ) {
    throw new Error('Chat context schema is incomplete');
  }
  const authConstraints = await client.query<{ conname: string; confdeltype: string }>(
    "select conname, confdeltype from pg_constraint where conrelid in ('public.refresh_sessions'::regclass, 'public.oauth_identities'::regclass, 'public.auth_flows'::regclass)",
  );
  if (
    ![
      'refresh_sessions_session_id_unique',
      'oauth_identities_provider_subject_pk',
      'auth_flows_pkey',
    ].every((name) => authConstraints.rows.some((row) => row.conname === name)) ||
    !authConstraints.rows.some(
      (row) => row.conname === 'oauth_identities_user_id_users_id_fk' && row.confdeltype === 'a',
    ) ||
    !sessionColumns.some(
      (row) =>
        row.column_name === 'session_id' && row.data_type === 'uuid' && row.is_nullable === 'NO',
    )
  )
    throw new Error('Auth schema is incomplete');
  const enterpriseTables = [
    'organizations',
    'organization_memberships',
    'organization_offices',
    'developments',
    'buildings',
    'unit_types',
    'real_assets',
    'listing_drafts',
    'listing_revisions',
    'listing_status_events',
    'media_assets',
    'audit_events',
    'rate_limit_buckets',
  ];
  const enterprise = await client.query<{ relname: string; relrowsecurity: boolean }>(
    "select c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=any($1::text[])",
    [enterpriseTables],
  );
  if (
    enterprise.rows.length !== enterpriseTables.length ||
    enterprise.rows.some((row) => !row.relrowsecurity)
  )
    throw new Error('Enterprise schema protection is incomplete');
  const exposed = await client.query<{ total: number }>(
    "select count(*)::int as total from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) acl left join pg_roles r on r.oid=acl.grantee where n.nspname='public' and c.relkind='r' and (acl.grantee=0 or r.rolname in ('anon','authenticated'))",
  );
  if (exposed.rows[0]?.total !== 0)
    throw new Error('Browser role grants remain on application tables');
  const eventTriggers = await client.query<{ total: number }>(
    'select count(*)::int as total from pg_trigger where not tgisinternal and tgname=any($1::text[])',
    [
      [
        'listing_revisions_immutable',
        'listing_status_events_immutable',
        'audit_events_immutable',
        'real_assets_scope_guard',
        'properties_scope_guard',
      ],
    ],
  );
  if (eventTriggers.rows[0]?.total !== 5)
    throw new Error('Required event/scope protections are missing');
  const preserved = await client.query<{ properties: number }>(
    'select count(*)::int as properties from properties',
  );
  const explained = await client.query<{
    'QUERY PLAN': Array<{
      Plan: { 'Actual Rows': number };
      'Planning Time': number;
      'Execution Time': number;
    }>;
  }>(
    "EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) SELECT p.id FROM properties p JOIN users u ON u.id=p.owner_id WHERE p.status='available' AND p.deleted_at IS NULL AND (p.publication_expires_at IS NULL OR p.publication_expires_at>now()) AND u.deleted_at IS NULL AND u.role='builder' ORDER BY p.created_at DESC,p.id LIMIT 12",
  );
  const measured = explained.rows[0]?.['QUERY PLAN'][0];
  const locationState = await client.query(`select
    (select count(*)::int from location_cities) as cities,
    (select count(*)::int from location_aliases) as aliases,
    (select count(*)::int from properties where city_id is not null) as linked_listings,
    (select count(*)::int from properties where city_id is null) as unresolved_listings,
    (select count(*)::int from pg_constraint where contype='f' and confrelid='public.location_cities'::regclass) as city_foreign_keys,
    (select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('location_cities','location_aliases') and c.relrowsecurity) as protected_tables,
    pg_total_relation_size('location_cities')+pg_total_relation_size('location_aliases') as directory_bytes`);
  if (
    locationState.rows[0]?.city_foreign_keys !== 5 ||
    locationState.rows[0]?.protected_tables !== 2
  )
    throw new Error('Location reference schema is incomplete');
  process.stdout.write(`Location directory verified: ${JSON.stringify(locationState.rows[0])}.\n`);
  if (!measured) throw new Error('Missing query plan');
  process.stdout.write(
    `Local bounded discovery plan: ${JSON.stringify({ rows: measured.Plan['Actual Rows'], planningMs: measured['Planning Time'], executionMs: measured['Execution Time'], inventoryCount: preserved.rows[0]?.properties })}. This small demo is not a production load benchmark.\n`,
  );
  process.stdout.write(
    `Enterprise schema verified: ${enterprise.rows.length} added tables, RLS enabled, browser role grants absent, 5 event/scope triggers, ${preserved.rows[0]?.properties} retained listings.\n`,
  );
  process.stdout.write(
    `Local schema verified: ${names.join(', ')}; constraints ${JSON.stringify(constraints.rows)}; migrations ${journal.rows[0].total}.\n`,
  );
} catch (error) {
  const code =
    error instanceof Error && 'code' in error && typeof error.code === 'string'
      ? error.code
      : 'unknown';
  const known = [
    'Schema or migration journal is incomplete',
    'Location reference schema is incomplete',
    'Payment schema or order immutability is incomplete',
    'Public form schema is incomplete',
    'Chat context schema is incomplete',
    'Auth schema is incomplete',
    'Enterprise schema protection is incomplete',
    'Browser role grants remain on application tables',
    'Required event/scope protections are missing',
  ];
  const stage =
    error instanceof Error && known.includes(error.message) ? error.message : 'database_check';
  process.stderr.write(`Local verification failed (code: ${code}; stage: ${stage}).\n`);
  process.exitCode = 1;
} finally {
  await client.end();
}
