/* global document, window */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

// Real local inventory, fixture SSE transport: no provider requests or database writes.
const response = await fetch('http://localhost:4000/api/v1/properties');
assert.equal(response.status, 200);
const properties = (await response.json()).data.slice(0, 3);
assert.equal(properties.length, 3);
const wire = [
  [
    'session',
    {
      sessionToken: 'mobile-layout-fixture',
      contextExpiresAt: new Date(Date.now() + 1800000).toISOString(),
    },
  ],
  ['criteria', { items: ['India', 'Villa', 'required: pool'] }],
  ['properties', { items: properties }],
  [
    'delta',
    {
      text: 'Here are the properties matching your search. You can ask for details or refine your requirements.',
    },
  ],
  ['suggestions', { items: ['Compare the first and second properties', 'New search'] }],
  ['done', { outcome: 'success' }],
]
  .map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  .join('');

const browser = await chromium.launch({ headless: true });
const results = [];
await mkdir('.artifacts/chat-mobile', { recursive: true });
try {
  for (const [width, height] of [
    [390, 844],
    [320, 700],
    [844, 390],
    [1366, 900],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      const viewport = window.visualViewport;
      if (!viewport) return;
      let height = window.innerHeight;
      let top = 0;
      Object.defineProperty(viewport, 'height', { configurable: true, get: () => height });
      Object.defineProperty(viewport, 'offsetTop', { configurable: true, get: () => top });
      window.__setChatTestViewport = (nextHeight, nextTop) => {
        height = nextHeight;
        top = nextTop;
        viewport.dispatchEvent(new window.Event('resize'));
        viewport.dispatchEvent(new window.Event('scroll'));
      };
    });
    await page.route('**/rag/recommend', (route) =>
      route.fulfill({ contentType: 'text/event-stream', body: wire }),
    );
    await page.goto('http://localhost:3000/chat');
    const input = page.getByRole('textbox', { name: 'Your message' });
    await input.fill('Find villas with a pool');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(page.locator('.chat-property')).toHaveCount(3);
    await expect(page.locator('.advisor-applied-filters')).toBeVisible();
    async function check(label, visibleHeight, top) {
      await page.evaluate(([h, t]) => window.__setChatTestViewport(h, t), [visibleHeight, top]);
      await expect
        .poll(() =>
          page.locator('.advisor-composer').evaluate((el) => el.getBoundingClientRect().bottom),
        )
        .toBeLessThanOrEqual(visibleHeight + top + 2);
      const metrics = await page.evaluate(() => {
        const rect = (selector) => {
          const r = document.querySelector(selector).getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, height: r.height };
        };
        return {
          composer: rect('.advisor-composer'),
          messages: rect('.advisor-messages'),
          input: rect('.advisor-input-row'),
          documentWidth: document.documentElement.scrollWidth,
        };
      });
      assert.ok(metrics.documentWidth <= width, JSON.stringify(metrics));
      assert.ok(metrics.messages.height >= 80, JSON.stringify(metrics));
      assert.ok(metrics.input.top >= top, JSON.stringify(metrics));
      if (width <= 600 || height <= 500)
        assert.ok(
          Math.abs(metrics.composer.bottom - visibleHeight - top) <= 2,
          JSON.stringify(metrics),
        );
      results.push({ width, height, label, visibleHeight, top, ...metrics });
    }
    await check('keyboard-closed', height, 0);
    await page.screenshot({ path: `.artifacts/chat-mobile/full-${width}.png` });
    if (width <= 600) {
      await input.fill('Please show more information');
      await check('visual-viewport-keyboard', 400, 0);
      await page.screenshot({
        path: `.artifacts/chat-mobile/keyboard-${width}.png`,
        clip: { x: 0, y: 0, width, height: 400 },
      });
      await check('keyboard-panned', 400, 80);
      await check('keyboard-dismissed', height, 0);
    }
    await page.getByRole('link', { name: 'Privacy', exact: true }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.style.getPropertyValue('--chat-viewport-top')),
      )
      .toBe('');
    await page.close();
  }
  await writeFile('.artifacts/chat-mobile/metrics.json', JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ checks: results.length, results }, null, 2));
} finally {
  await browser.close();
}
