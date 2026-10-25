/* global document, window */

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
  for (let attempt = 0; attempt < 180; attempt++) {
    try {
      if ((await fetch('http://localhost:13000/')).ok) break;
    } catch {
      /* Wait for Next. */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await mkdir(fileURLToPath(new URL('.artifacts/navbar/', root)), { recursive: true });
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://localhost:13000/');
  await expect(page.getByRole('link', { name: 'Sign in', exact: true }).first()).toBeVisible();
  const currency = page.getByRole('button', { name: 'Display currency: INR', exact: true });
  await currency.click();
  await expect(page.getByRole('menuitemradio')).toHaveCount(5);
  await page.screenshot({ path: fileURLToPath(new URL('.artifacts/navbar/currency.png', root)) });
  await page.getByRole('menuitemradio', { name: 'USD US Dollar' }).click();
  await expect(
    page.getByRole('button', { name: 'Display currency: USD', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Display currency: USD', exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: fileURLToPath(new URL('.artifacts/navbar/desktop.png', root)) });
  api = await playwrightRequest.newContext({
    extraHTTPHeaders: { Origin: 'http://localhost:13000' },
  });
  for (const role of ['builder', 'individual']) {
    const csrf = (await (await api.get(`${fixture.base}/auth/csrf`)).json()).data.csrfToken;
    const email = `nav-${randomUUID()}@example.com`,
      password = 'StrongPass9';
    const result = await api.post(`${fixture.base}/auth/register`, {
      headers: { 'X-CSRF-Token': csrf },
      data: { name: 'Navbar Review', email, password, role },
    });
    assert.equal(result.status(), 201);
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const signed = await context.newPage();
    await signed.goto('http://localhost:13000/login');
    await signed.getByLabel('Email', { exact: true }).fill(email);
    await signed.getByLabel('Password', { exact: true }).fill(password);
    await signed.getByRole('button', { name: 'Sign in', exact: true }).click();
    await signed.waitForURL(role === 'builder' ? '**/sell' : 'http://localhost:13000/');
    await signed.goto('http://localhost:13000/');
    const header = signed.locator('.site-header');
    await expect(header.getByRole('button', { name: 'Open account menu' })).toBeVisible();
    assert.equal(
      await header.getByRole('link', { name: 'Submit a property', exact: true }).count(),
      role === 'builder' ? 1 : 0,
    );
    await header.getByRole('button', { name: 'Open account menu' }).click();
    await expect(signed.getByRole('menuitem', { name: 'Profile', exact: true })).toBeVisible();
    await signed.screenshot({
      path: fileURLToPath(new URL(`.artifacts/navbar/account-${role}.png`, root)),
    });
    await signed.keyboard.press('Escape');
    await expect(header.getByRole('button', { name: 'Open account menu' })).toBeFocused();
    await context.close();
  }
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.getByRole('button', { name: 'Open menu', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Explore Luxora' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'Display currency: USD', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'EUR Euro', exact: true }).click();
    await expect(
      sheet.getByRole('button', { name: 'Display currency: EUR', exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: fileURLToPath(new URL(`.artifacts/navbar/mobile-${width}.png`, root)),
    });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.mouse.click(10, 300);
    await expect(sheet).not.toBeVisible();
    await page.getByRole('button', { name: 'Open menu', exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Open menu', exact: true })).toBeFocused();
    if (width === 390) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.getByRole('button', { name: 'Display currency: EUR', exact: true }).click();
      await page.getByRole('menuitemradio', { name: 'USD US Dollar', exact: true }).click();
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    'Navbar UI passed: desktop, currency selection/persistence, builder/individual access, account menu, Escape/focus return, outside dismissal and 390/320px mobile overflow.',
  );
} finally {
  await browser?.close();
  await api?.dispose();
  child.kill('SIGTERM');
  await fixture.close();
}
