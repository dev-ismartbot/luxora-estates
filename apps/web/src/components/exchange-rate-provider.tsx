'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { RatesToInr } from '@luxora/contracts';
import { getRates } from '../lib/discovery';

type ExchangeRateState = { rates: RatesToInr | null; unavailable: boolean };
const ExchangeRateContext = createContext<ExchangeRateState>({ rates: null, unavailable: false });
const hour = 60 * 60 * 1000;

export function ExchangeRateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ExchangeRateState>({ rates: null, unavailable: false });

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getRates();
        if (active) setState({ rates: data.ratesToInr, unavailable: false });
      } catch {
        if (active) setState({ rates: null, unavailable: true });
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), hour);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return <ExchangeRateContext.Provider value={state}>{children}</ExchangeRateContext.Provider>;
}

export function useExchangeRates() {
  return useContext(ExchangeRateContext);
}
