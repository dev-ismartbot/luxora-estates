// Presentation helpers only. Domain validation and rate retrieval belong to later modules.
import { convertCurrencyAmount, type RatesToInr } from '@luxora/contracts';
export const currencies = ['INR', 'USD', 'EUR', 'GBP', 'AED'] as const;
export type Currency = (typeof currencies)[number];
export function isCurrency(value: unknown): value is Currency {
  return currencies.includes(value as Currency);
}
export type DisplayPrice =
  | { kind: 'fixed' | 'starting'; currency: Currency; amount: string }
  | { kind: 'range'; currency: Currency; minimum: string; maximum: string }
  | { kind: 'contact'; currency: Currency }
  | { kind: 'legacy'; text: string };
function minorUnits(amount: string): bigint {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) throw new Error('Invalid decimal amount');
  const [whole = '0', fraction = ''] = amount.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}
export function formatMoney(amount: string, currency: Currency): string {
  const minor = minorUnits(amount);
  const fraction = minor % 100n;
  const formatter = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    minimumFractionDigits: fraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return formatter
    .formatToParts(minor / 100n)
    .map((part) => (part.type === 'fraction' ? fraction.toString().padStart(2, '0') : part.value))
    .join('');
}
// Explicit direct rate: units of target currency per one source unit. No fallback rate.
export function convertAmount(amount: string, rate: string): string {
  if (!/^\d+(?:\.\d+)?$/.test(rate)) throw new Error('Invalid exchange rate');
  const [whole, fraction = ''] = rate.split('.');
  const numerator = BigInt(whole + fraction);
  if (numerator <= 0n) throw new Error('Invalid exchange rate');
  const denominator = 10n ** BigInt(fraction.length);
  const minor = (minorUnits(amount) * numerator * 2n + denominator) / (denominator * 2n);
  return `${minor / 100n}.${(minor % 100n).toString().padStart(2, '0')}`;
}
export function formatPrice(
  price: DisplayPrice,
  target?: Currency,
  directRate?: string,
  ratesToInr?: RatesToInr,
): string {
  if (price.kind === 'legacy') return price.text;
  if (price.kind === 'contact') return 'Contact for price';
  const currency = target ?? price.currency;
  if (currency !== price.currency && !directRate && !ratesToInr) return 'Exchange rate unavailable';
  const money = (value: string): string | null => {
    const converted =
      currency === price.currency
        ? value
        : directRate
          ? convertAmount(value, directRate)
          : convertCurrencyAmount(value, price.currency, currency, ratesToInr!);
    return converted === null ? null : formatMoney(converted, currency);
  };
  if (price.kind === 'range') {
    const minimum = money(price.minimum);
    const maximum = money(price.maximum);
    return minimum === null || maximum === null
      ? 'Exchange rate unavailable'
      : `${minimum} – ${maximum}`;
  }
  const amount = money(price.amount);
  if (amount === null) return 'Exchange rate unavailable';
  return `${price.kind === 'starting' ? 'From ' : ''}${amount}`;
}
