/* global document, window */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { expect, chromium } from '@playwright/test';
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
let browser;
try {
  for (let attempt = 0; attempt < 180; attempt++) {
    try {
      if ((await fetch('http://localhost:13000/chat')).ok) break;
    } catch {
      /* Wait for the isolated preview. */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  await mkdir(fileURLToPath(new URL('.artifacts/chat/', root)), { recursive: true });
  await page.route('**/rag/recommend', (route) =>
    route.fulfill({
      contentType: 'text/event-stream',
      body: [
        [
          'session',
          {
            sessionToken: 'fixture',
            contextExpiresAt: new Date(Date.now() + 1800000).toISOString(),
          },
        ],
        ['delta', { text: 'Tell me your preferred city and budget so I can narrow your search.' }],
        ['suggestions', { items: ['Find villas'] }],
        ['done', { outcome: 'success' }],
      ]
        .map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        .join(''),
    }),
  );
  await page.goto('http://localhost:13000/chat');
  const input = page.getByRole('textbox', { name: 'Your message' });
  await expect(input).toBeEnabled();
  await page.screenshot({ path: fileURLToPath(new URL('.artifacts/chat/desktop.png', root)) });
  await input.fill('Looking for a villa');
  await input.press('Shift+Enter');
  assert.ok((await input.inputValue()).includes('\n'));
  await input.press('Enter');
  await expect(
    page.getByText('Tell me your preferred city and budget so I can narrow your search.', {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'New chat', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A place to call your own.' })).toBeVisible();
  await page.goto('http://localhost:13000/');
  const launcher = page.getByRole('button', { name: 'Open property advisor' });
  await launcher.hover();
  await expect(launcher).toHaveCSS('background-color', 'rgb(57, 68, 60)');
  await expect(launcher).toHaveCSS('color', 'rgb(255, 253, 249)');
  await page.screenshot({
    path: fileURLToPath(new URL('.artifacts/chat/launcher-hover.png', root)),
  });
  await launcher.click();
  const dialog = page.getByRole('dialog', { name: 'Luxora advisor' });
  await expect(dialog).toBeVisible();
  let bounds = await dialog.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 1440);
  await page.screenshot({ path: fileURLToPath(new URL('.artifacts/chat/floating.png', root)) });
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(launcher).toBeVisible();
    await launcher.click();
    await expect(dialog).toBeVisible();
    bounds = await dialog.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width);
    const composer = await dialog.getByRole('textbox').boundingBox();
    assert.ok(composer.y + composer.height <= 844);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.screenshot({
      path: fileURLToPath(new URL(`.artifacts/chat/mobile-${width}.png`, root)),
    });
    await page.keyboard.press('Escape');
  }
  console.log(
    'Chat UI passed: desktop/full/floating, fixture reply, reset, Enter/Shift+Enter, Escape, 390/320px bounds and visible composer, reduced motion.',
  );
} finally {
  await browser?.close();
  child.kill('SIGTERM');
  await fixture.close();
}
