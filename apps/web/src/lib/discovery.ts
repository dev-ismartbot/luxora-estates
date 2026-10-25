import {
  CitiesSchema,
  CountriesSchema,
  ExchangeRatesSchema,
  MaxPriceSchema,
  PropertyCardSchema,
  PropertyDetailSchema,
  PropertySearchResultSchema,
  PropertyStatsSchema,
  PublicBuilderSchema,
  PaginatedPublicBuildersSchema,
  z,
  type PropertyCard,
  type PropertyDetail,
  type PropertySearchQuery,
} from '@luxora/contracts';
import { apiBase } from './api-config.ts';

export class DiscoveryRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function get<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload
        ? (payload.error as { message?: unknown })?.message
        : null;
    throw new DiscoveryRequestError(
      typeof message === 'string' ? message : 'Marketplace data is unavailable.',
      response.status,
    );
  }
  const data =
    payload && typeof payload === 'object' && 'data' in payload ? payload.data : undefined;
  return schema.parse(data);
}

export function searchProperties(query: PropertySearchQuery = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined && value !== '') params.set(key, String(value));
  const suffix = params.size ? `?${params.toString()}` : '';
  return get(`/properties/search${suffix}`, PropertySearchResultSchema).then((result) =>
    Array.isArray(result) ? result : result.items,
  );
}

export function searchPropertyPage(query: PropertySearchQuery = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({
    ...query,
    page: query.page ?? 1,
    limit: query.limit ?? 12,
  }))
    if (value !== undefined && value !== '') params.set(key, String(value));
  return get(`/properties/search?${params}`, PropertySearchResultSchema).then((result) =>
    Array.isArray(result)
      ? { items: result, total: result.length, page: 1, limit: 12 }
      : { items: result.items, ...result.pagination },
  );
}

export const listBuilders = () => get('/users/builders', z.array(PublicBuilderSchema));
export const listBuilderPage = (page: number, limit: number, query = '') => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (query.trim()) params.set('q', query.trim());
  return get(`/users/builders?${params}`, PaginatedPublicBuildersSchema);
};
export const getBuilder = (id: string) =>
  get(`/users/builders/${encodeURIComponent(id)}`, PublicBuilderSchema);
export const builderListings = (id: string) =>
  get(`/properties/builders/${encodeURIComponent(id)}`, z.array(PropertyCardSchema));
export const builderListingsPage = (id: string, page: number, limit: number) => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  return get(
    `/properties/builders/${encodeURIComponent(id)}?${params}`,
    PropertySearchResultSchema,
  ).then((result) =>
    Array.isArray(result)
      ? { items: result, total: result.length, page: 1, limit }
      : { items: result.items, ...result.pagination },
  );
};
export const getProperty = (id: string) =>
  get(`/properties/${encodeURIComponent(id)}`, PropertyDetailSchema);
export const getCountries = () => get('/properties/countries', CountriesSchema);
export const getCities = (country?: string) => {
  const params = new URLSearchParams();
  if (country) params.set('country', country);
  return get(`/properties/cities${params.size ? `?${params.toString()}` : ''}`, CitiesSchema);
};
export const getMaxPrice = (
  query: Pick<PropertySearchQuery, 'country' | 'city' | 'cityId' | 'propertyType'>,
) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  return get(`/properties/max-price${params.size ? `?${params.toString()}` : ''}`, MaxPriceSchema);
};
export const getPropertyStats = () => get('/properties/stats', PropertyStatsSchema);
export const getRates = () => get('/properties/exchange-rates', ExchangeRatesSchema);
export type { PropertyCard, PropertyDetail };
