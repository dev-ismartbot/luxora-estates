export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';

export type RatesToInr = Record<Currency, string | null>;

export function scaleMoneyAmount(value: string, unit: 'full' | 'lakh' | 'crore' = 'full'): string {
  const amount = cents(value);
  if (amount <= 0n) throw new Error('Enter a positive amount with at most two decimal places.');
  return formatCents(amount * (unit === 'crore' ? 10_000_000n : unit === 'lakh' ? 100_000n : 1n));
}

function decimalParts(value: string): { coefficient: bigint; scale: number } {
  if (!/^\d+(?:\.\d+)?$/.test(value)) throw new Error('Invalid decimal value');
  const [whole = '0', fraction = ''] = value.split('.');
  return { coefficient: BigInt(whole + fraction), scale: fraction.length };
}

function cents(value: string): bigint {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) throw new Error('Invalid money amount');
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

export function compareMoney(left: string, right: string): number {
  const a = cents(left);
  const b = cents(right);
  return a < b ? -1 : a > b ? 1 : 0;
}

export function convertCurrencyAmount(
  amount: string,
  source: Currency,
  target: Currency,
  rates: RatesToInr,
): string | null {
  if (source === target) return formatCents(cents(amount));
  const sourceValue = rates[source];
  const targetValue = rates[target];
  if (!sourceValue || !targetValue) return null;
  const sourceRate = decimalParts(sourceValue);
  const targetRate = decimalParts(targetValue);
  if (sourceRate.coefficient <= 0n || targetRate.coefficient <= 0n) return null;
  const numerator = cents(amount) * sourceRate.coefficient * 10n ** BigInt(targetRate.scale);
  const denominator = targetRate.coefficient * 10n ** BigInt(sourceRate.scale);
  const rounded = (numerator * 2n + denominator) / (denominator * 2n);
  return formatCents(rounded);
}

function formatCents(value: bigint): string {
  return `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
}
