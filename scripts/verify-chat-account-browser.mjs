import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import { startAuthFixture } from '../apps/api/test/auth-fixture.mjs';
import { users, properties, appointments } from '../apps/api/dist/db/schema.js';

// All account, favorite and appointment writes stay inside a disposable local schema.
process.chdir(fileURLToPath(new URL('../apps/api/', import.meta.url)));
const fixture = await startAuthFixture();
const browser = await chromium.launch({ headless: true });
const results = [];
const ownerId = randomUUID(),
  id = randomUUID();
try {
  await fixture.db.insert(users).values({
    id: ownerId,
    name: 'Acceptance Builder',
    email: `${ownerId}@example.com`,
    role: 'builder',
  });
  await fixture.db.insert(properties).values({
    id,
    ownerId,
    title: '[TEST] Account Browser Villa',
    description: 'Fictional isolated browser acceptance listing.',
    city: 'Hyderabad',
    country: 'India',
    street: 'Test Road',
    zip: '500001',
    status: 'available',
    propertyType: 'Villa',
    listingType: 'sale',
    bedrooms: 3,
    bathrooms: 3,
    features: ['Pool'],
    priceMode: 'fixed',
    priceCurrency: 'INR',
    priceAmount: '10000000',
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  async function forward(route) {
    const url = new URL(route.request().url());
    const path = url.pathname.startsWith('/api/auth')
      ? url.pathname.replace('/api/auth', '/auth')
      : url.pathname.replace('/api/v1', '');
    const response = await route.fetch({ url: fixture.base + path + url.search });
    await route.fulfill({ response });
  }
  await page.route('http://localhost:4000/api/v1/**', forward);
  await page.route('http://localhost:3000/api/auth/**', forward);
  async function signup() {
    await page.goto('http://localhost:3000/signup/individual');
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Acceptance Buyer');
    await page
      .getByRole('textbox', { name: 'Email', exact: true })
      .fill(`${randomUUID()}@example.com`);
    await page.getByLabel('Password', { exact: true }).fill(`TestA9${randomUUID()}`);
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await page.waitForURL('http://localhost:3000/');
  }
  await signup();
  await page.goto('http://localhost:3000/chat');
  const input = page.getByRole('textbox', { name: 'Your message' });
  await input.fill('Find villas in Hyderabad');
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  const card = page.locator('.chat-property');
  await expect(card).toHaveCount(1);
  await card.getByRole('button', { name: 'Save this home', exact: true }).click();
  await expect(card.getByRole('button', { name: 'Remove from saved homes' })).toBeEnabled();
  await page.goto('http://localhost:3000/profile');
  await expect(page.getByRole('heading', { name: 'Saved listings', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '[TEST] Account Browser Villa', exact: true }),
  ).toHaveCount(1);
  await page.getByRole('button', { name: 'Remove from saved homes' }).click();
  await expect(
    page.getByRole('heading', { name: '[TEST] Account Browser Villa', exact: true }),
  ).toHaveCount(0);
  results.push({ id: 'A01', status: 'passed', layer: 'browser plus isolated real API/database' });
  await page.goto('http://localhost:3000/chat');
  await card.getByRole('button', { name: 'More information', exact: true }).click();
  await card.getByRole('button', { name: 'Request a visit', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Request a visit' });
  await dialog.getByLabel('Name', { exact: true }).fill('Acceptance Buyer');
  await dialog.getByLabel('Phone', { exact: true }).fill('+919999999999');
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  await dialog.getByLabel('Preferred date', { exact: true }).fill(tomorrow);
  await dialog.getByRole('button', { name: 'Request a visit', exact: true }).click();
  await expect(
    dialog.getByText('Request received. This is a preference, not a confirmed appointment.', {
      exact: true,
    }),
  ).toBeVisible();
  const rows = await fixture.db.select().from(appointments);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].propertyId, id);
  results.push({
    id: 'A02',
    status: 'passed',
    layer: 'browser submission and isolated database persistence',
  });
  await page.keyboard.press('Escape');
  await page.goto('http://localhost:3000/');
  await page.getByRole('button', { name: 'Open account menu', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  await page.waitForURL('**/login');
  await signup();
  await page.goto('http://localhost:3000/chat');
  await expect(page.locator('.advisor-turn')).toHaveCount(0);
  results.push({
    id: 'A07',
    status: 'passed',
    layer: 'browser account switch with real isolated sessions',
  });
  await context.close();
} catch (e) {
  results.push({ status: 'failed', reason: e.message.slice(0, 1200) });
  process.exitCode = 1;
} finally {
  await browser.close();
  await fixture.close();
  await writeFile(
    fileURLToPath(new URL('../.artifacts/chat/account-acceptance.json', import.meta.url)),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results));
}
