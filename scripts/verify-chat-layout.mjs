/* global document, window */
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const browser = await chromium.launch({ headless: true });
const results = [];
await mkdir('.artifacts/chat', { recursive: true });
try {
  for (const [width, height] of [
    [1920, 934],
    [1366, 900],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.goto('http://localhost:3000/chat');
    await page
      .getByRole('textbox', { name: 'Your message' })
      .fill('Show cheapest villas in Hyderabad');
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(page.locator('.chat-property')).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Stop response' })).toHaveCount(0);
    await page.waitForTimeout(300);
    const metrics = await page.evaluate(() => {
      const bounds = (selector) => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, height: r.height };
      };
      return {
        viewport: window.innerHeight,
        documentHeight: document.documentElement.scrollHeight,
        documentWidth: document.documentElement.scrollWidth,
        panel: bounds('.advisor-panel'),
        messages: bounds('.advisor-messages'),
        firstCard: bounds('.chat-property'),
        composer: bounds('.advisor-composer'),
        overflow: [...document.body.children]
          .filter((e) => e.getBoundingClientRect().bottom > window.innerHeight)
          .map((e) => ({
            tag: e.tagName,
            cls: e.className,
            bottom: e.getBoundingClientRect().bottom,
          })),
      };
    });
    await page.screenshot({ path: `.artifacts/chat/workspace-${width}.png` });
    assert.ok(metrics.documentHeight <= height + 2, JSON.stringify(metrics));
    assert.ok(metrics.documentWidth <= width);
    assert.ok(metrics.composer.bottom <= height + 1);
    assert.ok(metrics.messages.height >= height * 0.55);
    assert.ok(metrics.firstCard.top >= metrics.messages.top);
    if (width > 600) assert.ok(metrics.firstCard.height <= 320);
    await page.screenshot({ path: `.artifacts/chat/workspace-${width}.png` });
    results.push({ width, height, ...metrics });
    await page.close();
  }
  console.log(JSON.stringify(results));
  await writeFile('.artifacts/chat/layout-metrics.json', JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
