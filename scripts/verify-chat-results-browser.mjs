/* global document, window */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect } from '@playwright/test';
import { chatBrowser } from '../apps/api/test/chat-fixtures.mjs';
import { formatPrice } from '../apps/web/src/lib/price.ts';

const base = 'http://localhost:4000/api/v1';
const client = chatBrowser(base);
async function capture(message) {
  let r = await client.send(message, { signal: AbortSignal.timeout(95000) });
  if (r.response.status === 429) {
    console.log('Waiting for local request window before browser samples');
    await new Promise((resolve) => setTimeout(resolve, 60000));
    r = await client.send(message, { signal: AbortSignal.timeout(95000) });
  }
  assert.equal(r.response.status, 200);
  assert.equal(r.events.at(-1).data.outcome, 'success');
  return r;
}
const search = await capture('Show cheapest villas in Hyderabad');
const more = await capture('Show more');
const exhausted = await capture('Show more');
await capture('Show cheapest villas in Hyderabad');
const compare = await capture('Compare property 1 and property 2');
const detail = await capture('Show details for property 2');
await capture('Show cheapest villas in Hyderabad');
const eighth = await capture('Show details for property 8');
const dubai = await capture('Find apartments in Dubai under AED 1950000');
const rates = (await (await fetch(base + '/properties/exchange-rates')).json()).data;
const results = [];
const browser = await chromium.launch({ headless: true });
await mkdir('.artifacts/chat', { recursive: true });
async function check(id, fn) {
  try {
    await fn();
    results.push({ id, status: 'passed' });
  } catch (e) {
    results.push({ id, status: 'failed', reason: e.message.slice(0, 900) });
  }
  console.log(id, results.at(-1).status, results.at(-1).reason ?? '');
}
try {
  for (const width of [1366, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
    });
    const p = await context.newPage();
    await p.route('**/properties/exchange-rates', (route) =>
      route.fulfill({ json: { data: rates } }),
    );
    let current = search,
      pageIndex = 0,
      mode = 'normal',
      calls = 0;
    await p.route('**/rag/recommend', async (route) => {
      calls++;
      if (mode === 'stall') {
        await new Promise((r) => setTimeout(r, 3000));
        return route.abort().catch(() => {});
      }
      if (mode === '429') return route.fulfill({ status: 429, body: '{}' });
      const message = route.request().postDataJSON().message;
      if (/Show cheapest/.test(message)) pageIndex = 0;
      current = /Dubai/.test(message)
        ? dubai
        : /Compare property/.test(message)
          ? compare
          : /property 8/.test(message)
            ? eighth
            : /details/i.test(message)
              ? detail
              : /Show more/.test(message)
                ? pageIndex++ === 0
                  ? more
                  : exhausted
                : search;
      const events = current.events.map((e) =>
        e.event === 'session'
          ? { event: e.event, data: { ...e.data, sessionToken: 'browser-fixture' } }
          : e,
      );
      return route.fulfill({
        contentType: 'text/event-stream',
        body: events.map((e) => `event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`).join(''),
      });
    });
    await p.goto('http://localhost:3000/chat');
    const input = p.getByRole('textbox', { name: 'Your message' });
    const cards = p.locator('.chat-property');
    async function reset() {
      await p.getByRole('button', { name: 'New chat', exact: true }).click();
    }
    async function send(message) {
      await input.fill(message);
      await p.getByRole('button', { name: 'Send message', exact: true }).click();
      await expect(input).toBeEnabled();
      await expect(p.getByRole('button', { name: 'Stop response' })).toHaveCount(0);
    }
    await check(`U01,U02,U06,U07@${width}`, async () => {
      await send('Show cheapest villas in Hyderabad');
      await expect(cards).toHaveCount(3);
      await expect(
        p.getByText('Showing 3 of 8 listings in this response', { exact: true }),
      ).toBeVisible();
      assert.equal(await p.locator('.advisor-answer-text').count(), 0);
      await expect(cards.first().getByText('No photo available', { exact: true })).toBeVisible();
      assert.match(await cards.first().innerText(), /\[DEMO CHAT\].*|carpet area/);
      assert.match(await cards.first().innerText(), /Listed by/);
    });
    await check(`U08,A02,A03@${width}`, async () => {
      const c = cards.first();
      await c.getByRole('button', { name: 'More information', exact: true }).click();
      await c.getByRole('button', { name: 'Request a visit', exact: true }).click();
      const dialog = p.getByRole('dialog', { name: 'Request a visit' });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText(/not a confirmed appointment/)).toBeVisible();
      await p.keyboard.press('Escape');
      const whatsapp = c.getByRole('button', { name: /^Check WhatsApp/ });
      if (await whatsapp.count()) {
        await whatsapp.click();
        const link = c.getByRole('link', { name: /Continue to WhatsApp/ });
        await expect(link).toBeVisible();
        assert.match(await link.getAttribute('href'), /^https:\/\/wa\.me\//);
      }
      await c.getByRole('button', { name: 'Less information', exact: true }).click();
      await expect(c.getByRole('button', { name: 'Request a visit', exact: true })).toHaveCount(0);
    });
    await check(`U03,U10,U14@${width}`, async () => {
      await p.getByRole('button', { name: 'Show 5 more in this response', exact: true }).click();
      await expect(cards).toHaveCount(8);
      for (let i = 0; i < 3; i++)
        await cards.nth(i).getByRole('button', { name: 'Compare', exact: true }).click();
      await expect(p.getByRole('button', { name: 'Selected', exact: true })).toHaveCount(2);
      await cards.nth(2).getByRole('button', { name: 'Selected', exact: true }).click();
      await expect(p.getByRole('button', { name: 'Selected', exact: true })).toHaveCount(1);
      await send('Show details for property 8');
      assert.equal(
        await cards.last().getByRole('link', { name: eighth.items[0].title, exact: true }).count(),
        1,
      );
    });
    await check(`U09,U11,U12,C04@${width}`, async () => {
      await reset();
      await send('Show cheapest villas in Hyderabad');
      for (let i = 0; i < 2; i++)
        await cards.nth(i).getByRole('button', { name: 'Compare', exact: true }).click();
      await p.getByRole('button', { name: 'Compare selected properties', exact: true }).click();
      const table = p.getByRole('region', { name: 'Property comparison' }).getByRole('table');
      await expect(table).toBeVisible();
      const links = await table
        .getByRole('link', { name: 'View property', exact: true })
        .evaluateAll((els) => els.map((a) => a.getAttribute('href')));
      assert.deepEqual(
        links,
        search.items.slice(0, 2).map((v) => '/property/' + v.id),
      );
      for (const label of ['Location', 'Beds / baths', 'Amenities', 'Listed by'])
        assert.ok((await table.innerText()).includes(label), label);
      await p.evaluate(() => {
        window.localStorage.setItem('luxora:currency', 'USD');
        window.dispatchEvent(new window.Event('storage'));
      });
      await expect(table.locator('.price')).toHaveCount(2);
      await expect(table.locator('.price').first()).toContainText('USD');
      await expect(table.locator('.price').last()).toContainText('USD');
    });
    await check(`U15,U16@${width}`, async () => {
      await send('Find apartments in Dubai under AED 1950000');
      await expect(
        p
          .locator('.chat-result-group')
          .first()
          .getByRole('button', { name: 'Compare', exact: true }),
      ).toHaveCount(0);
      const before = calls;
      await p.getByRole('button', { name: 'Edit search', exact: true }).click();
      assert.equal(await input.inputValue(), 'Find apartments in Dubai under AED 1950000');
      assert.equal(calls, before);
      await expect(input).toBeFocused();
    });
    await check(`C01,C02,C03,C05,A06@${width}`, async () => {
      // Existing public FX snapshot; rendered decimal amounts compared with production formatter.
      for (const currency of ['AED', 'USD', 'EUR', 'GBP', 'INR']) {
        await p.evaluate((value) => {
          window.localStorage.setItem('luxora:currency', value);
          window.dispatchEvent(new window.Event('storage'));
        }, currency);
        await expect(cards.last().locator('.chat-property-price')).toContainText(
          formatPrice(
            { kind: 'fixed', currency: 'AED', amount: '1950000' },
            currency,
            undefined,
            rates.ratesToInr,
          ),
        );
      }
      await p.reload();
      await expect(cards.last().locator('.chat-property-price')).toContainText('INR');
      await expect(
        p.getByText('Earlier result · availability may have changed.').first(),
      ).toBeVisible();
    });
    await check(`U13,A13,A14,A16@${width}`, async () => {
      await reset();
      await send('Show cheapest villas in Hyderabad');
      await send('Show details for property 2');
      await expect(
        cards.last().getByRole('button', { name: 'Less information', exact: true }),
      ).toBeVisible();
      await input.focus();
      await p.keyboard.press('Tab');
      assert.ok(await p.evaluate(() => document.activeElement?.tagName !== 'BODY'));
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      if (width === 1366) {
        await p.evaluate(() => {
          document.body.style.zoom = '2';
        });
        assert.ok(
          await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        );
        await input.focus();
        await expect(input).toBeFocused();
        await p.evaluate(() => {
          document.body.style.zoom = '';
        });
      }
      await p.screenshot({ path: `.artifacts/chat/acceptance-${width}.png`, fullPage: true });
    });
    await check(`A08@${width}`, async () => {
      await input.fill('');
      await expect(p.getByRole('button', { name: 'Send message', exact: true })).toBeDisabled();
      await input.fill('x'.repeat(501));
      assert.ok(
        (await input.inputValue()).length <= 500 ||
          (await p.getByRole('button', { name: 'Send message', exact: true }).isDisabled()),
      );
    });
    await check(`U04,U05@${width}`, async () => {
      await reset();
      await send('Show cheapest villas in Hyderabad');
      await p.getByRole('button', { name: 'Show 5 more in this response', exact: true }).click();
      await p.getByRole('button', { name: 'Next results', exact: true }).click();
      await expect(p.locator('.chat-result-group').last().locator('.chat-property')).toHaveCount(3);
      await p.getByRole('button', { name: 'Show 1 more in this response', exact: true }).click();
      await expect(p.locator('.chat-result-group').last().locator('.chat-property')).toHaveCount(4);
      await send('Show more');
      await expect(p.locator('.advisor-answer-text').last()).toContainText(
        /No additional|No available/i,
      );
    });
    await check(`A04,A05,A09@${width}`, async () => {
      await reset();
      mode = 'stall';
      await input.fill('hi');
      await p.getByRole('button', { name: 'Send message', exact: true }).click();
      await p.getByRole('button', { name: 'Stop response' }).click();
      await expect(input).toBeEnabled();
      mode = '429';
      await send('hi');
      await expect(p.getByText(/Too many requests/).first()).toBeVisible();
      mode = 'normal';
      await p.getByRole('button', { name: 'Resend message', exact: true }).click();
      await expect(cards).toHaveCount(3);
    });
    await check(`A15@${width}`, async () => {
      await p.goto('http://localhost:3000/');
      const launcher = p.getByRole('button', { name: 'Open property advisor' });
      await launcher.click();
      const dialog = p.getByRole('dialog', { name: 'Luxora advisor' });
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('.chat-property')).toHaveCount(3);
      await dialog
        .getByRole('button', { name: 'Show 5 more in this response', exact: true })
        .click();
      await expect(dialog.locator('.chat-property')).toHaveCount(8);
      await p.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(launcher).toBeFocused();
    });
    await context.close();
  }
  await check('C06,C07', async () => {
    const context = await browser.newContext();
    try {
      const p = await context.newPage();
      let available = false,
        attempts = 0;
      await p.route('**/properties/exchange-rates', (route) => {
        attempts++;
        return available
          ? route.fulfill({ json: { data: rates } })
          : route.fulfill({ status: 503, json: { error: { code: 'DEPENDENCY_UNAVAILABLE' } } });
      });
      await p.route('**/rag/recommend', (route) =>
        route.fulfill({
          contentType: 'text/event-stream',
          body: dubai.events
            .map(
              (e) =>
                `event: ${e.event}\ndata: ${JSON.stringify(e.event === 'session' ? { ...e.data, sessionToken: 'browser-fixture' } : e.data)}\n\n`,
            )
            .join(''),
        }),
      );
      await p.goto('http://localhost:3000/chat');
      await p
        .getByRole('textbox', { name: 'Your message' })
        .fill('Find apartments in Dubai under AED 1950000');
      await p.getByRole('button', { name: 'Send message', exact: true }).click();
      const price = p.locator('.chat-property-price .price').first();
      await expect(price).toContainText('AED');
      await expect(price).toHaveAttribute('title', /Conversion to INR is temporarily unavailable/);
      available = true;
      await expect(price).toContainText('INR', { timeout: 35000 });
      assert.ok(attempts >= 2);
      await expect(price).toHaveAttribute('title', /rates updated/);
    } finally {
      await context.close();
    }
  });
} finally {
  await browser.close();
  await writeFile(
    '.artifacts/chat/browser-acceptance.json',
    JSON.stringify(
      {
        scope:
          'real browser, captured local API public result replay; controlled transport failures',
        results,
      },
      null,
      2,
    ),
  );
}
if (results.some((r) => r.status === 'failed')) process.exitCode = 1;
