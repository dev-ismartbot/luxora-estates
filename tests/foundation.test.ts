import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ApiEnvironmentSchema,
  WebEnvironmentSchema,
  HealthResponseSchema,
  PropertyInputSchema,
  formatEnvironmentError,
} from '@luxora/contracts';

test('property input accepts an unlocated canonical-city listing and rejects half a coordinate pair', () => {
  const input = {
    title: 'Harbor Residence',
    description: 'A completed test property.',
    propertyType: 'Villa',
    listingType: 'sale',
    street: '10 Shore Road',
    city: 'Kochi',
    country: 'India',
    zip: '682001',
    bedrooms: 3,
    bathrooms: 2,
    features: [],
    price: { mode: 'fixed', currency: 'INR', amount: '12500000.00' },
    mediaIds: ['11111111-1111-4111-8111-111111111111'],
  };
  assert.equal(PropertyInputSchema.safeParse(input).success, true);
  assert.equal(PropertyInputSchema.safeParse({ ...input, latitude: 9.93 }).success, false);
});

test('health is a nonsecret, strict shared envelope', () => {
  assert.deepEqual(HealthResponseSchema.parse({ data: { status: 'ok' } }), {
    data: { status: 'ok' },
  });
  assert.equal(
    HealthResponseSchema.safeParse({ data: { status: 'ok', DATABASE_URL: 'secret' } }).success,
    false,
  );
});
test('local skeleton starts without provider credentials', () => {
  const env = ApiEnvironmentSchema.parse({});
  assert.equal(env.APP_ENV, 'local');
  assert.equal(env.PORT, 4000);
  assert.equal(env.DATABASE_URL, undefined);
});
test('Razorpay credentials require an explicit environment mode', () => {
  assert.equal(
    ApiEnvironmentSchema.safeParse({ RAZORPAY_KEY_ID: 'rzp_test_fixture' }).success,
    false,
  );
  assert.equal(
    ApiEnvironmentSchema.safeParse({
      RAZORPAY_KEY_ID: 'rzp_test_fixture',
      RAZORPAY_KEY_SECRET: 'fixture-secret',
    }).success,
    false,
  );
  assert.equal(
    ApiEnvironmentSchema.safeParse({
      RAZORPAY_KEY_ID: 'rzp_live_fixture',
      RAZORPAY_KEY_SECRET: 'fixture-secret',
      RAZORPAY_MODE: 'test',
    }).success,
    false,
  );
  const configured = ApiEnvironmentSchema.parse({
    RAZORPAY_KEY_ID: 'rzp_test_fixture',
    RAZORPAY_KEY_SECRET: 'fixture-secret',
    RAZORPAY_MODE: 'test',
  });
  assert.equal(configured.RAZORPAY_MODE, 'test');
  assert.equal(configured.RAZORPAY_API_TIMEOUT_MS, 8000);
});
test('hosted environments reject implicit localhost and development builds', () => {
  assert.equal(ApiEnvironmentSchema.safeParse({ APP_ENV: 'prod' }).success, false);
  assert.equal(
    WebEnvironmentSchema.safeParse({ APP_ENV: 'dev', NODE_ENV: 'production' }).success,
    false,
  );
  assert.equal(
    ApiEnvironmentSchema.safeParse({
      APP_ENV: 'dev',
      NODE_ENV: 'production',
      FRONTEND_URL: 'https://web.example.com',
      MEDIA_STORAGE_DRIVER: 'supabase',
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-only-server-key',
      SUPABASE_MEDIA_BUCKET: 'test-media',
    }).success,
    true,
  );
  assert.equal(
    WebEnvironmentSchema.safeParse({
      APP_ENV: 'prod',
      NODE_ENV: 'production',
      NEXT_PUBLIC_API_URL: 'https://api.example.com/api/v1',
    }).success,
    true,
  );
});
test('invalid ports, non-origins and malformed DB URL fail without reflecting secret values', () => {
  assert.equal(ApiEnvironmentSchema.safeParse({ PORT: 'bad' }).success, false);
  assert.equal(ApiEnvironmentSchema.safeParse({ PORT: 70000 }).success, false);
  assert.equal(
    ApiEnvironmentSchema.safeParse({ FRONTEND_URL: 'http://localhost:3000/path' }).success,
    false,
  );
  assert.equal(ApiEnvironmentSchema.safeParse({ FRONTEND_URL: 'not-a-url' }).success, false);
  assert.equal(WebEnvironmentSchema.safeParse({ NEXT_PUBLIC_API_URL: 'not-a-url' }).success, false);
  const result = ApiEnvironmentSchema.safeParse({ DATABASE_URL: 'secret-value' });
  assert.equal(result.success, false);
  if (!result.success)
    assert.ok(!formatEnvironmentError(result.error.issues).includes('secret-value'));
});
