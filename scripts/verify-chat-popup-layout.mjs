import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ headless: true });
const results = [];
await mkdir('.artifacts/chat', { recursive: true });
try {
  for (const [width, height] of [
    [1366, 900],
    [1366, 768],
    [390, 844],
    [320, 700],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await p.goto('http://localhost:3000/');
    const launcher = p.getByRole('button', { name: 'Open property advisor' });
    await launcher.click();
    const dialog = p.getByRole('dialog', { name: 'Luxora advisor' });
    const input = dialog.getByRole('textbox', { name: 'Your message' });
    await input.fill('Show cheapest villas in Hyderabad');
    const response = p.waitForResponse((r) => r.url().endsWith('/rag/recommend'));
    await dialog.getByRole('button', { name: 'Send message', exact: true }).click();
    if ((await response).status() === 429) {
      console.log('Waiting for local request-limit window');
      await p.waitForTimeout(60000);
      await dialog.getByRole('button', { name: 'Resend message', exact: true }).click();
    }
    await expect(dialog.locator('.chat-property')).toHaveCount(3);
    await expect(dialog.getByRole('button', { name: 'Stop response' })).toHaveCount(0);
    await p.waitForTimeout(300);
    const metrics = await dialog.evaluate((el) => {
      const rect = (selector) => {
        const r = el.querySelector(selector).getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, height: r.height };
      };
      const d = el.getBoundingClientRect();
      return {
        dialog: { top: d.top, bottom: d.bottom, left: d.left, right: d.right, height: d.height },
        messages: rect('.advisor-messages'),
        firstCard: rect('.chat-property'),
        composer: rect('.advisor-composer'),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      };
    });
    await p.screenshot({ path: `.artifacts/chat/popup-${width}-${height}.png` });
    assert.ok(metrics.dialog.top >= 0 && metrics.dialog.bottom <= height + 1);
    assert.ok(metrics.dialog.left >= 0 && metrics.dialog.right <= width + 1);
    assert.ok(metrics.scrollWidth <= metrics.clientWidth + 1);
    assert.ok(metrics.composer.bottom <= metrics.dialog.bottom);
    assert.ok(metrics.messages.height >= metrics.dialog.height * 0.5);
    assert.ok(metrics.firstCard.top >= metrics.messages.top);
    results.push({ width, height, ...metrics });
    await dialog.getByRole('button', { name: 'Show 5 more in this response', exact: true }).click();
    await expect(dialog.locator('.chat-property')).toHaveCount(8);
    const first = dialog.locator('.chat-property').first();
    await first.getByRole('button', { name: 'More information', exact: true }).click();
    await first.getByRole('button', { name: 'Request a visit', exact: true }).click();
    const visit = p.getByRole('dialog', { name: 'Request a visit', exact: true });
    await expect(visit).toBeVisible();
    await p.keyboard.press('Escape');
    await expect(visit).not.toBeVisible();
    await expect(dialog).toBeVisible();
    await first.getByRole('button', { name: 'Less information', exact: true }).click();
    for (let i = 0; i < 2; i++)
      await dialog
        .locator('.chat-property')
        .nth(i)
        .getByRole('button', { name: 'Compare', exact: true })
        .click();
    await dialog.getByRole('button', { name: 'Compare selected properties', exact: true }).click();
    await expect(dialog.getByRole('region', { name: 'Property comparison' })).toBeVisible();
    await p.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(launcher).toBeFocused();
    await launcher.click();
    await dialog.getByRole('link', { name: 'Open full conversation ↗' }).click();
    await p.waitForURL('**/chat');
    await expect(p.getByRole('region', { name: 'Property comparison' })).toBeVisible();
    await p.close();
  }
  console.log(JSON.stringify(results));
} finally {
  await browser.close();
  await writeFile('.artifacts/chat/popup-metrics.json', JSON.stringify(results, null, 2));
}
