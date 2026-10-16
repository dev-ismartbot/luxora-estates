import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { Currency } from '@luxora/contracts';
import { ApiConfig } from '../config/config.module.js';
import { ApiException } from '../http/api-exception.js';

const currencies: readonly Currency[] = ['INR', 'USD', 'EUR', 'GBP', 'AED'];
const refreshIntervalMs = 60 * 60 * 1000;
const retryIntervalMs = 60 * 1000;

type RateSnapshot = {
  ratesToInr: Record<Currency, string | null>;
  updatedAt: string | null;
  expiresAt: number;
};

@Injectable()
export class ExchangeRatesService implements OnModuleInit {
  private snapshot?: RateSnapshot;
  private refreshTask?: Promise<RateSnapshot>;

  constructor(@Inject(ApiConfig) private readonly config: ApiConfig) {}

  async onModuleInit() {
    await this.refresh().catch(() => undefined);
  }

  async getRates(): Promise<RateSnapshot> {
    if (this.snapshot && this.snapshot.expiresAt > Date.now()) return this.snapshot;
    return this.refresh();
  }

  async requireInrRate(currency: Currency): Promise<string> {
    const rates = await this.getRates();
    const rate = rates.ratesToInr[currency];
    if (!rate) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return rate;
  }

  private async refresh(): Promise<RateSnapshot> {
    if (this.refreshTask) return this.refreshTask;
    const overrides = this.overrides();
    const allCurrenciesOverridden = currencies.every((currency) => overrides[currency] !== null);
    const task = (async (): Promise<RateSnapshot> => {
      const ratesToInr: Record<Currency, string | null> = {
        INR: '1',
        USD: overrides.USD,
        EUR: overrides.EUR,
        GBP: overrides.GBP,
        AED: overrides.AED,
      };
      let updatedAt: string | null = allCurrenciesOverridden ? new Date().toISOString() : null;

      if (!allCurrenciesOverridden) {
        const requested = currencies.filter(
          (currency) => currency !== 'INR' && !overrides[currency],
        );
        const responses = await Promise.all(
          requested.map(async (currency) => {
            try {
              const response = await fetch(`https://open.er-api.com/v6/latest/${currency}`, {
                signal: AbortSignal.timeout(5000),
                headers: { Accept: 'application/json' },
              });
              if (!response.ok) return null;
              const body: unknown = await response.json();
              if (!body || typeof body !== 'object') return null;
              const rates = (body as { conversion_rates?: unknown }).conversion_rates;
              const value =
                rates && typeof rates === 'object'
                  ? (rates as Record<string, unknown>).INR
                  : undefined;
              const rate = typeof value === 'number' ? String(value) : value;
              if (
                typeof rate !== 'string' ||
                !/^\d+(?:\.\d+)?$/.test(rate) ||
                !Number.isFinite(Number(rate)) ||
                Number(rate) <= 0
              )
                return null;
              const unix = (body as { time_last_update_unix?: unknown }).time_last_update_unix;
              return {
                currency,
                rate,
                updatedAt:
                  typeof unix === 'number' && Number.isFinite(unix)
                    ? new Date(unix * 1000).toISOString()
                    : null,
              };
            } catch {
              return null;
            }
          }),
        );
        for (const result of responses)
          if (result) {
            ratesToInr[result.currency] = result.rate;
            updatedAt = result.updatedAt ?? updatedAt;
          }
      }

      const ready = currencies.every((currency) => ratesToInr[currency] !== null);
      const expiresAt = Date.now() + (ready ? refreshIntervalMs : retryIntervalMs);
      const snapshot = { ratesToInr, updatedAt, expiresAt };
      this.snapshot = snapshot;
      return snapshot;
    })();
    this.refreshTask = task;
    try {
      return await task;
    } finally {
      if (this.refreshTask === task) this.refreshTask = undefined;
    }
  }

  private overrides(): Record<Currency, string | null> {
    const values = this.config.values;
    return {
      INR: '1',
      USD: values.USD_TO_INR ?? null,
      EUR: values.EUR_TO_INR ?? null,
      GBP: values.GBP_TO_INR ?? null,
      AED: values.AED_TO_INR ?? null,
    };
  }
}
