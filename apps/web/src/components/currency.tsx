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
import { Button } from './ui/button';
import { ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from './ui/dropdown-menu';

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
export function CurrencySelect({ menu = false }: { shadcn?: boolean; menu?: boolean }) {
  const { currency, setCurrency } = useCurrency();
  const id = useId();
  if (menu)
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="currency-menu-trigger"
            aria-label={`Display currency: ${currency}`}
          >
            {currency}
            <ChevronDown size={13} aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" aria-label="Display currency" className="currency-menu">
          <DropdownMenuRadioGroup
            value={currency}
            onValueChange={(value) => {
              if (isCurrency(value)) setCurrency(value);
            }}
          >
            {currencies.map((value) => (
              <DropdownMenuRadioItem key={value} value={value}>
                <span>{value}</span>
                <span className="currency-menu-name">
                  {
                    {
                      INR: 'Indian Rupee',
                      USD: 'US Dollar',
                      EUR: 'Euro',
                      GBP: 'British Pound',
                      AED: 'UAE Dirham',
                    }[value]
                  }
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );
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
      <NativeSelect {...props}>
        {currencies.map((value) => (
          <NativeSelectOption key={value}>{value}</NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}
export function Price({
  price,
  directRate,
  approximate = false,
}: {
  price: DisplayPrice;
  directRate?: string;
  approximate?: boolean;
}) {
  const { currency } = useCurrency();
  const { rates, updatedAt } = useExchangeRates();
  const converted = formatPrice(price, currency, directRate, rates ?? undefined);
  const missing = converted === 'Exchange rate unavailable';
  const text = missing ? formatPrice(price) : converted;
  const original = price.kind !== 'legacy' && price.kind !== 'contact' ? price.currency : currency;
  const title = missing
    ? `Original listing price in ${original}. Conversion to ${currency} is temporarily unavailable; rates will retry automatically.`
    : original !== currency
      ? `Approximate conversion to ${currency}${updatedAt ? ` using exchange rates updated ${updatedAt}` : ''}. Original listing price: ${formatPrice(price)}.`
      : undefined;
  return (
    <span className="price" title={title} aria-label={title ? `${text}. ${title}` : undefined}>
      {approximate && !missing && original !== currency && !text.includes('≈') ? '≈ ' : ''}
      {text}
    </span>
  );
}
