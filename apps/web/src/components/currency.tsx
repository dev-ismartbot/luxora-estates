'use client';
import { useId, useSyncExternalStore } from 'react';
import {
  currencies,
  isCurrency,
  type Currency,
  type DisplayPrice,
  formatPrice,
} from '../lib/price';
import { useExchangeRates } from './exchange-rate-provider';
import { NativeSelect, NativeSelectOption } from './ui/native-select';

const key = 'luxora:currency';
function snapshot(): Currency {
  try {
    const value = localStorage.getItem(key);
    return isCurrency(value) ? value : 'INR';
  } catch {
    return 'INR';
  }
}
const listeners = new Set<() => void>();
let memory: Currency | undefined;
function subscribe(callback: () => void) {
  const storage = () => {
    memory = undefined;
    callback();
  };
  listeners.add(callback);
  window.addEventListener('storage', storage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', storage);
  };
}
function clientSnapshot() {
  return memory ?? snapshot();
}
export function useCurrency() {
  const currency = useSyncExternalStore(subscribe, clientSnapshot, () => 'INR' as Currency);
  return {
    currency,
    setCurrency(value: Currency) {
      memory = value;
      try {
        localStorage.setItem(key, value);
      } catch {
        /* In-memory selection works when storage is restricted. */
      }
      listeners.forEach((listener) => listener());
    },
  };
}
export function CurrencySelect({ shadcn = false }: { shadcn?: boolean }) {
  const { currency, setCurrency } = useCurrency();
  const id = useId();
  const props = {
    id,
    value: currency,
    onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
      if (isCurrency(event.target.value)) setCurrency(event.target.value);
    },
  };
  return (
    <div className="currency-select">
      <label className="sr-only" htmlFor={id}>
        Display currency
      </label>
      {shadcn ? (
        <NativeSelect {...props}>
          {currencies.map((value) => (
            <NativeSelectOption key={value}>{value}</NativeSelectOption>
          ))}
        </NativeSelect>
      ) : (
        <select {...props}>
          {currencies.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      )}
    </div>
  );
}
export function Price({ price, directRate }: { price: DisplayPrice; directRate?: string }) {
  const { currency } = useCurrency();
  const { rates } = useExchangeRates();
  return (
    <span className="price">{formatPrice(price, currency, directRate, rates ?? undefined)}</span>
  );
}
