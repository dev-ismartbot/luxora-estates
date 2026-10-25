/* global window */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';

// Browser localhost and direct API 127.0.0.1 are deliberately different sites.
// Uses only the existing local API/database, with no hosted writes or provider calls.
const browser = await chromium.launch({
  headless: true,
  args: ['--test-third-party-cookie-phaseout'],
});
await mkdir('.artifacts/chat-guest-proxy', { recursive: true });
try {
  const context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  const page = await context.newPage();
  await page.goto('http://localhost:3000/chat');
  const direct = await page.evaluate(async () => {
    async function send(sessionToken) {
      const response = await fetch('http://127.0.0.1:4000/api/v1/rag/recommend', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'hi', ...(sessionToken ? { sessionToken } : {}) }),
      });
      const wire = await response.text();
      const match = wire.match(/event: session\ndata: ([^\n]+)/);
      return {
        status: response.status,
        token: match ? JSON.parse(match[1]).sessionToken : undefined,
      };
    }
    const first = await send();
    const second = await send(first.token);
    return { firstStatus: first.status, secondStatus: second.status };
  });
  assert.deepEqual(direct, { firstStatus: 200, secondStatus: 401 });
  const statuses = [];
  async function turn(message) {
    await page.getByRole('textbox', { name: 'Your message' }).fill(message);
    const next = page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/api/chat',
    );
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    statuses.push((await next).status());
    assert.equal(statuses.at(-1), 200);
    await expect(page.getByRole('button', { name: 'Stop response' })).toHaveCount(0);
    await expect(page.locator('.advisor-turn').last()).not.toContainText(
      'This conversation has expired',
    );
  }
  const token = () =>
    page.evaluate(
      () => JSON.parse(window.sessionStorage.getItem('luxora:chat:visitor')).sessionToken,
    );
  await turn('Find villas in Hyderabad');
  await expect(page.locator('.chat-property')).toHaveCount(3);
  const firstToken = await token();
  assert.ok(firstToken);
  await turn('Show details for the first property');
  await expect(
    page
      .locator('.advisor-turn')
      .last()
      .getByRole('heading', { name: 'Property details', exact: true }),
  ).toBeVisible();
  await turn('Show more');
  await expect(
    page
      .locator('.advisor-turn')
      .last()
      .getByRole('heading', { name: 'Properties matching your search', exact: true }),
  ).toBeVisible();
  await page.reload();
  await turn('Show details for the first property');
  await expect(
    page
      .locator('.advisor-turn')
      .last()
      .getByRole('heading', { name: 'Property details', exact: true }),
  ).toBeVisible();
  assert.equal(await token(), firstToken);
  const cookies = await context.cookies();
  assert.ok(
    cookies.some(
      (cookie) =>
        cookie.name === 'luxora_chat_visitor' &&
        cookie.domain === 'localhost' &&
        cookie.httpOnly &&
        cookie.sameSite === 'Lax',
    ),
  );
  const other = await browser.newContext();
  const stranger = await other.newPage();
  await stranger.goto('http://localhost:3000/chat');
  const stolenStatus = await stranger.evaluate(async (sessionToken) => {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'hi', sessionToken }),
    });
    await response.text();
    return response.status;
  }, firstToken);
  assert.equal(stolenStatus, 401);
  await page.screenshot({ path: '.artifacts/chat-guest-proxy/guest-sequence.png' });
  const results = {
    directCrossSite: direct,
    proxiedStatuses: statuses,
    sameConversationAfterReload: true,
    hostOnlyHttpOnlyLaxCookie: true,
    foreignVisitorStatus: stolenStatus,
  };
  await writeFile('.artifacts/chat-guest-proxy/results.json', JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await other.close();
  await context.close();
} finally {
  await browser.close();
}
