'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { RatesToInr } from '@luxora/contracts';
import { getRates } from '../lib/discovery';

type ExchangeRateState = {
  rates: RatesToInr | null;
  unavailable: boolean;
  updatedAt: string | null;
};
const ExchangeRateContext = createContext<ExchangeRateState>({
  rates: null,
  unavailable: false,
  updatedAt: null,
});
const hour = 60 * 60 * 1000;

export function ExchangeRateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ExchangeRateState>({
    rates: null,
    unavailable: false,
    updatedAt: null,
  });

  useEffect(() => {
    let active = true;
    let timer: number;
    let running = false;
    let lastAttempt = 0;
    const load = async () => {
      if (running || !active) return;
      running = true;
      lastAttempt = Date.now();
      window.clearTimeout(timer);
      let delay = 30_000;
      try {
        const data = await getRates();
        const complete = Object.values(data.ratesToInr).every((rate) => rate !== null);
        if (active)
          setState({ rates: data.ratesToInr, unavailable: !complete, updatedAt: data.updatedAt });
        if (complete) delay = hour;
      } catch {
        if (active) setState({ rates: null, unavailable: true, updatedAt: null });
      } finally {
        running = false;
        if (active) timer = window.setTimeout(() => void load(), delay);
      }
    };
    const resume = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastAttempt > 60_000) void load();
    };
    void load();
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, []);

  return <ExchangeRateContext.Provider value={state}>{children}</ExchangeRateContext.Provider>;
}

export function useExchangeRates() {
  return useContext(ExchangeRateContext);
}
