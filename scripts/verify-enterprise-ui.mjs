/* global document, window */
import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect, chromium, request as playwrightRequest } from '@playwright/test';
import { startAuthFixture } from '../apps/api/test/auth-fixture.mjs';
const root = new URL('../', import.meta.url);
process.chdir(fileURLToPath(new URL('apps/api/', root)));
const fixture = await startAuthFixture(14000, 'http://localhost:13000');
const next = createRequire(new URL('apps/web/package.json', root)).resolve('next/dist/bin/next');
const child = spawn(
  process.execPath,
  [next, 'dev', '--webpack', '--hostname', '127.0.0.1', '--port', '13000'],
  {
    cwd: fileURLToPath(new URL('apps/web/', root)),
    env: {
      ...process.env,
      APP_ENV: 'local',
      NODE_ENV: 'development',
      LUXORA_AUTH_PREVIEW: 'true',
      NEXT_PUBLIC_API_URL: fixture.base,
      NEXT_PUBLIC_AUTH_TRANSPORT: 'same-origin',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  },
);
let logs = '';
child.stdout.on('data', (data) => {
  logs = (logs + data).slice(-6000);
});
child.stderr.on('data', (data) => {
  logs = (logs + data).slice(-6000);
});
let browser, api;
try {
  const deadline = Date.now() + 90000;
  let ready = false;
  while (Date.now() < deadline) {
    try {
      const response = await fetch('http://localhost:13000/login');
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      /* Wait for Next startup. */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.ok(ready, logs);
  api = await playwrightRequest.newContext({
    extraHTTPHeaders: { Origin: 'http://localhost:13000' },
  });
  const csrf = (await (await api.get(`${fixture.base}/auth/csrf`)).json()).data.csrfToken;
  const email = `ui-${randomUUID()}@example.com`;
  const password = 'StrongPass9';
  const registered = await api.post(`${fixture.base}/auth/register`, {
    headers: { 'X-CSRF-Token': csrf },
    data: { name: 'Workspace Test', email, password, role: 'builder' },
  });
  assert.equal(registered.status(), 201);
  const session = (await registered.json()).data;
  await fixture.pool.query(
    "INSERT INTO system_settings(key,value,created_at) VALUES('FREE_PROPERTY_LIMIT','50'::jsonb,now())",
  );
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('http://localhost:13000/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/sell');
  await page.getByRole('heading', { name: 'Create a listing', exact: true }).waitFor();
  await page.getByLabel('Listing title', { exact: true }).fill('Gallery draft test');
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jS1sAAAAASUVORK5CYII=',
    'base64',
  );
  const fileInput = page.getByLabel('Add property photos and videos');
  await fileInput.setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: png });
  await fileInput.setInputFiles({ name: 'second.png', mimeType: 'image/png', buffer: png });
  assert.equal(
    await page.locator('.media-queue-item').count(),
    2,
    'separate file selections retain both entries',
  );
  await page.getByRole('button', { name: 'Move second.png earlier' }).click();
  assert.equal(await page.locator('.media-queue-item strong').first().textContent(), 'second.png');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await page.getByText('Draft saved.', { exact: false }).waitFor();
  await mkdir(fileURLToPath(new URL('.artifacts/enterprise/', root)), { recursive: true });
  await page.screenshot({
    path: fileURLToPath(new URL('.artifacts/enterprise/listing-desktop.png', root)),
    fullPage: true,
  });
  await page.reload();
  await page.getByLabel('Resume a saved draft').selectOption({ label: 'Gallery draft test' });
  await page.getByLabel('Listing title', { exact: true }).waitFor();
  await expect(page.getByLabel('Listing title', { exact: true })).toHaveValue('Gallery draft test');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: fileURLToPath(new URL('.artifacts/enterprise/listing-mobile.png', root)),
    fullPage: true,
  });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    'listing fits mobile viewport',
  );
  await page.goto('http://localhost:13000/inventory');
  await page.getByRole('heading', { name: 'Organizations & inventory', exact: true }).waitFor();
  await page.getByLabel('Name', { exact: true }).fill('Gallery Group');
  await page.getByLabel('Legal name', { exact: true }).fill('Gallery Group Ltd');
  await page.getByLabel('Country code', { exact: true }).fill('IN');
  await page.getByRole('button', { name: 'Save record', exact: true }).click();
  await page.getByText('Saved successfully.', { exact: false }).waitFor();
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    'inventory fits mobile viewport',
  );
  const uploaded = await api.post(`${fixture.base}/media/upload`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    multipart: {
      purpose: 'property-media',
      file: { name: 'gallery.png', mimeType: 'image/png', buffer: png },
    },
  });
  assert.equal(uploaded.status(), 201);
  const media = (await uploaded.json()).data;
  const metadata = await api.patch(`${fixture.base}/media/${media.mediaId}/metadata`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    data: { rightsConfirmed: true },
  });
  assert.equal(metadata.status(), 200, await metadata.text());
  const created = await api.post(`${fixture.base}/properties`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    data: {
      title: 'UI gallery residence',
      description: 'An isolated local browser test property.',
      propertyType: 'Villa',
      listingType: 'sale',
      street: '10 Shore Road',
      city: 'Kochi',
      country: 'India',
      zip: '682001',
      latitude: 9.93,
      longitude: 76.26,
      bedrooms: 3,
      bathrooms: 2,
      features: ['Garden'],
      price: { mode: 'fixed', currency: 'INR', amount: '10000000' },
      mediaIds: [media.mediaId],
      specifications: {
        areas: [{ amount: '140', unit: 'sqm', basis: 'carpet' }],
        addressVisibility: 'approximate',
        verificationStatus: 'unverified',
      },
    },
  });
  assert.equal(created.status(), 201, await created.text());
  const property = (await created.json()).data;
  await fixture.pool.query("UPDATE properties SET status='available' WHERE id=$1", [property.id]);
  await page.goto(`http://localhost:13000/property/${property.id}`);
  await page.getByRole('heading', { name: property.title, exact: true }).waitFor();
  await page.getByRole('button', { name: 'View full gallery' }).click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 0, 'Escape closes gallery');
  await page.getByRole('button', { name: 'View full gallery' }).click();
  await page.locator('.modal-backdrop').click({ position: { x: 4, y: 4 } });
  assert.equal(await page.getByRole('dialog').count(), 0, 'Outside click closes gallery');
  await page.goto('http://localhost:13000/just-for-you');
  await page.getByRole('heading', { name: 'Available properties' }).waitFor();
  await page.getByText('1 listings · Page 1', { exact: false }).waitFor();
  await page.getByRole('button', { name: 'Filters & sort' }).click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    'search fits mobile viewport',
  );
  await fixture.pool.query("UPDATE users SET role='admin' WHERE id=$1", [session.user.id]);
  await page.goto('http://localhost:13000/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/admin');
  await page.goto('http://localhost:13000/admin/settings');
  await page.getByRole('heading', { name: 'FREE listing allowance', exact: true }).waitFor();
  await page.getByLabel('FREE property limit', { exact: true }).fill('37');
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith('/subscription/admin/settings') &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Save allowance', exact: true }).click();
  assert.equal((await saved).status(), 200);
  const allowance = await fixture.pool.query(
    "SELECT value FROM system_settings WHERE key='FREE_PROPERTY_LIMIT'",
  );
  assert.equal(allowance.rows[0].value, 37, 'Admin button submits the configured allowance');
  assert.deepEqual(pageErrors, []);
  console.log(
    'Enterprise browser checks passed: same-origin login/refresh, admin custom allowance, mobile filters, persistent media queue/reorder, drafts, organization creation, gallery dismissal, search, mobile overflow and reduced-motion rendering.',
  );
} finally {
  await browser?.close();
  await api?.dispose();
  child.kill('SIGTERM');
  await fixture.close();
}
