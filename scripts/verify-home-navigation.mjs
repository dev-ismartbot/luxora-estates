import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const baseUrl = process.env.LUXORA_WEB_URL ?? 'http://127.0.0.1:3000';
const browser = await chromium.launch();
try {
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mobile.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await mobile.waitForTimeout(1000);
  const menu = mobile.getByRole('button', { name: 'Open menu' });
  await menu.click();
  const drawer = mobile.locator('[data-slot="sheet-content"]');
  await drawer.waitFor({ state: 'visible' });
  await mobile.waitForTimeout(350);
  const drawerBounds = await drawer.boundingBox();
  assert.ok(drawerBounds && drawerBounds.x >= 40, 'Drawer must leave a backdrop tap area');
  assert.equal(await mobile.locator('.header-currency').isVisible(), false);
  assert.equal(await drawer.getByRole('button', { name: /^Display currency:/ }).isVisible(), true);
  await mobile.screenshot({ path: 'docs/verification/chunk-1-menu-mobile.png' });
  await mobile.mouse.click(12, 400);
  await drawer.waitFor({ state: 'hidden' });
  await mobile.waitForFunction(
    'document.activeElement?.getAttribute("aria-label") === "Open menu"',
  );

  await menu.click();
  await mobile.keyboard.press('Escape');
  await drawer.waitFor({ state: 'hidden' });
  await menu.click();
  await drawer.getByRole('link', { name: 'Properties' }).click();
  await mobile.waitForURL('**/just-for-you');
  await drawer.waitFor({ state: 'hidden' });

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desktop.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  const header = desktop.locator('.site-header');
  await header.getByRole('link', { name: 'Sign in' }).waitFor({ state: 'visible' });
  assert.equal(await header.getByRole('link', { name: 'Luxora Estates home' }).isVisible(), true);
  assert.equal(await header.getByRole('link', { name: 'Properties' }).isVisible(), true);
  assert.equal(await header.getByRole('link', { name: 'Agencies' }).isVisible(), true);
  assert.equal(await header.getByRole('link', { name: 'Sign in' }).isVisible(), true);
  assert.equal(await header.getByRole('link', { name: 'Advisor', exact: true }).count(), 0);
  assert.equal(await header.getByRole('link', { name: 'Home', exact: true }).count(), 0);
  await desktop.screenshot({ path: 'docs/verification/chunk-1-home-desktop.png' });
  const search = desktop.getByRole('form', { name: 'Search properties' });
  await search.getByRole('textbox', { name: 'City' }).fill('Paris');
  await search.getByRole('textbox', { name: 'Country' }).fill('France');
  await search.getByRole('textbox', { name: 'Property type' }).fill('Villa');
  await search.getByRole('button', { name: 'Search homes' }).click();
  await desktop.waitForURL(
    (url) =>
      url.pathname === '/just-for-you' &&
      url.searchParams.get('city') === 'Paris' &&
      url.searchParams.get('country') === 'France' &&
      url.searchParams.get('propertyType') === 'Villa',
  );

  const narrow = await browser.newPage({ viewport: { width: 320, height: 720 } });
  await narrow.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  assert.equal(
    await narrow.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),
    true,
  );
  console.log(
    'Home navigation: desktop hierarchy and mobile outside tap, Escape and route close passed.',
  );
} finally {
  await browser.close();
}
