import assert from 'node:assert/strict';
import test from 'node:test';
import {
  convertAmount,
  formatMoney,
  formatCompactMoney,
  formatPrice,
  isCurrency,
} from '../apps/web/src/lib/price.js';
import { ExchangeRatesSchema, convertCurrencyAmount } from '@luxora/contracts';

test('compact prices round to two decimals and identify approximations', () => {
  assert.equal(formatCompactMoney('500000000', 'INR'), 'INR 50 crore');
  assert.equal(formatCompactMoney('12500000', 'INR'), 'INR 1.25 crore');
  assert.equal(formatCompactMoney('100001.01', 'INR'), '≈ INR 1.00 lakh');
  assert.equal(formatCompactMoney('56950168', 'INR'), '≈ INR 5.70 crore');
  for (const currency of ['USD', 'EUR', 'GBP', 'AED'] as const)
    assert.equal(formatCompactMoney('1500000', currency), `${currency} 1.5 million`);
  assert.equal(formatCompactMoney('9007199254740993.27', 'USD'), '≈ USD 9007.20 trillion');
});

test('money formatting retains decimals and integers beyond Number precision in all supported currencies', () => {
  for (const currency of ['INR', 'USD', 'EUR', 'GBP', 'AED'] as const) {
    const text = formatMoney('9007199254740993.27', currency);
    assert.ok(text.includes(currency));
    assert.equal(text.replace(/\D/g, ''), '900719925474099327');
  }
  assert.equal(formatMoney('12500000', 'INR').replace(/\s/g, ' '), 'INR 1,25,00,000');
  assert.equal(isCurrency('invalid'), false);
});
test('price labels distinguish contact, starting, range, legacy and missing conversion rates', () => {
  assert.match(formatPrice({ kind: 'starting', currency: 'USD', amount: '100.25' }), /^From USD/);
  assert.match(
    formatPrice({ kind: 'range', currency: 'EUR', minimum: '100', maximum: '200' }),
    /100.*–.*200/,
  );
  assert.equal(formatPrice({ kind: 'contact', currency: 'AED' }, 'USD'), 'Contact for price');
  assert.equal(formatPrice({ kind: 'legacy', text: 'Original text' }, 'INR'), 'Original text');
  assert.equal(
    formatPrice({ kind: 'fixed', currency: 'EUR', amount: '100' }, 'USD'),
    'Exchange rate unavailable',
  );
});
test('explicit decimal conversion rounds once without binary float error or fabricated rates', () => {
  assert.equal(convertAmount('0.10', '1.05'), '0.11');
  assert.equal(convertAmount('9007199254740993.27', '1'), '9007199254740993.27');
  assert.equal(convertAmount('100', '0.012'), '1.20');
  for (const rate of ['0', '-1', 'NaN', 'Infinity'])
    assert.throws(() => convertAmount('100', rate));
  for (const amount of ['1.234', '-1', 'Infinity']) assert.throws(() => formatMoney(amount, 'USD'));
});

test('multi-currency conversion uses explicit INR rates and reports missing pairs', () => {
  const rates = { INR: '1', USD: '83', EUR: '90', GBP: '105', AED: '22.6' };
  assert.equal(convertCurrencyAmount('100', 'USD', 'INR', rates), '8300.00');
  assert.equal(convertCurrencyAmount('8300', 'INR', 'USD', rates), '100.00');
  assert.equal(convertCurrencyAmount('90', 'EUR', 'USD', rates), '97.59');
  assert.equal(convertCurrencyAmount('100', 'USD', 'GBP', rates), '79.05');
  assert.equal(
    formatPrice(
      { kind: 'fixed', currency: 'USD', amount: '100' },
      'INR',
      undefined,
      rates,
    )?.replace(/\u00a0/g, ' '),
    'INR 8,300',
  );
  assert.equal(convertCurrencyAmount('100', 'USD', 'AED', { ...rates, AED: null }), null);
  assert.throws(() => convertCurrencyAmount('1.001', 'USD', 'INR', rates));
});

test('live exchange-rate contract preserves precision separately from currency amounts', () => {
  const snapshot = {
    base: 'INR',
    ratesToInr: {
      INR: '1',
      USD: '83.123456',
      EUR: '90.12345',
      GBP: '105.123456789',
      AED: '22.654321',
    },
    updatedAt: '2026-10-22T00:00:00.000Z',
  };
  assert.deepEqual(ExchangeRatesSchema.parse(snapshot), snapshot);
  for (const rate of ['0', '-1', 'NaN', 'Infinity'])
    assert.equal(
      ExchangeRatesSchema.safeParse({
        ...snapshot,
        ratesToInr: { ...snapshot.ratesToInr, USD: rate },
      }).success,
      false,
    );
});
