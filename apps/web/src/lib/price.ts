// Presentation helpers only. Domain validation and rate retrieval belong to later modules.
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
export function formatPrice(price: DisplayPrice, target?: Currency, directRate?: string): string {
  if (price.kind === 'legacy') return price.text;
  if (price.kind === 'contact') return 'Contact for price';
  const currency = target ?? price.currency;
  if (currency !== price.currency && !directRate) return 'Exchange rate unavailable';
  const money = (value: string) =>
    formatMoney(currency === price.currency ? value : convertAmount(value, directRate!), currency);
  if (price.kind === 'range') return `${money(price.minimum)} – ${money(price.maximum)}`;
  return `${price.kind === 'starting' ? 'From ' : ''}${money(price.amount)}`;
}
