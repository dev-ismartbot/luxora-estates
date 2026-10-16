'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { PropertyCard } from '@luxora/contracts';
import { getCities, getCountries, getMaxPrice, searchProperties } from '../lib/discovery';
import { convertCurrencyAmount } from '@luxora/contracts';
import { useCurrency } from './currency';
import { useExchangeRates } from './exchange-rate-provider';
import { PropertyCards } from './property-cards';
import { ErrorState } from './ui';

type Filters = {
  country: string;
  city: string;
  propertyType: string;
  maxPriceInr: string;
  minBedrooms: string;
  sort: 'newest' | 'price';
};
const defaults: Filters = {
  country: '',
  city: '',
  propertyType: '',
  maxPriceInr: '',
  minBedrooms: '',
  sort: 'newest',
};

function readFilters(): Filters {
  const params = new URLSearchParams(window.location.search);
  const bedrooms = params.get('minBedrooms') ?? '';
  const budget = params.get('maxPriceInr') ?? '';
  return {
    country: params.get('country') ?? '',
    city: params.get('city') ?? '',
    propertyType: params.get('propertyType') ?? '',
    maxPriceInr: /^\d+(?:\.\d{1,2})?$/.test(budget) && Number(budget) > 0 ? budget : '',
    minBedrooms: /^\d+$/.test(bedrooms) && Number.isSafeInteger(Number(bedrooms)) ? bedrooms : '',
    sort: params.get('sort') === 'price' ? 'price' : 'newest',
  };
}

function lowerPrice(property: PropertyCard) {
  if (!property.price || property.price.mode === 'contact') return null;
  return property.price.mode === 'range' ? property.price.minimum : property.price.amount;
}

export function PropertyCatalog() {
  const [filters, setFilters] = useState<Filters>(defaults);
  const [appliedFilters, setAppliedFilters] = useState<Filters>(defaults);
  const [countries, setCountries] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [data, setData] = useState<PropertyCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterError, setFilterError] = useState('');
  const [maxPrice, setMaxPrice] = useState<string | null>(null);
  const [priceError, setPriceError] = useState('');
  const [initialized, setInitialized] = useState(false);
  const { currency } = useCurrency();
  const { rates } = useExchangeRates();

  useEffect(() => {
    let active = true;
    const initial = readFilters();
    // Browser URL state is only available after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilters(initial);
    setAppliedFilters(initial);
    setInitialized(true);
    void getCountries()
      .then((items) => active && setCountries(items))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!initialized) return;
    let active = true;
    void getCities(filters.country || undefined)
      .then((items) => active && setCities(items))
      .catch(() => active && setCities([]));
    return () => {
      active = false;
    };
  }, [filters.country, initialized]);

  useEffect(() => {
    if (!initialized) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void getMaxPrice({
        country: filters.country || undefined,
        city: filters.city || undefined,
        propertyType: filters.propertyType || undefined,
      })
        .then((result) => {
          if (active) {
            setMaxPrice(result.maxPriceInr);
            setPriceError('');
          }
        })
        .catch((reason: unknown) => {
          if (active) {
            setMaxPrice(null);
            setPriceError(
              reason instanceof Error ? reason.message : 'INR budget range is unavailable.',
            );
          }
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [filters.country, filters.city, filters.propertyType, initialized]);

  useEffect(() => {
    if (!initialized) return;
    let active = true;
    void searchProperties({
      country: appliedFilters.country || undefined,
      city: appliedFilters.city || undefined,
      propertyType: appliedFilters.propertyType || undefined,
      maxPriceInr:
        /^\d+(?:\.\d{1,2})?$/.test(appliedFilters.maxPriceInr) &&
        Number(appliedFilters.maxPriceInr) > 0
          ? appliedFilters.maxPriceInr
          : undefined,
      minBedrooms: appliedFilters.minBedrooms ? Number(appliedFilters.minBedrooms) : undefined,
    })
      .then((items) => {
        if (active) {
          setData(items);
          setTypes([...new Set(items.map((item) => item.propertyType))].sort());
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setData([]);
          setError(reason instanceof Error ? reason.message : 'Properties could not be loaded.');
        }
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [
    appliedFilters.country,
    appliedFilters.city,
    appliedFilters.propertyType,
    appliedFilters.maxPriceInr,
    appliedFilters.minBedrooms,
    initialized,
  ]);

  useEffect(() => {
    const restore = () => {
      const restored = readFilters();
      setLoading(true);
      setError('');
      setFilters(restored);
      setAppliedFilters(restored);
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  const sorted = useMemo(() => {
    if (appliedFilters.sort === 'newest') return data;
    const ranked = data.map((property) => {
      const amount = lowerPrice(property);
      const value =
        amount && property.price
          ? rates && convertCurrencyAmount(amount, property.price.currency, currency, rates)
          : null;
      return { property, value };
    });
    return ranked
      .sort((a, b) => {
        if (a.value === null && b.value !== null) return 1;
        if (a.value !== null && b.value === null) return -1;
        if (a.value !== null && b.value !== null) {
          const left = BigInt(a.value.replace('.', ''));
          const right = BigInt(b.value.replace('.', ''));
          if (left !== right) return left < right ? -1 : 1;
        }
        return (
          b.property.createdAt.localeCompare(a.property.createdAt) ||
          a.property.id.localeCompare(b.property.id)
        );
      })
      .map((item) => item.property);
  }, [appliedFilters.sort, currency, data, rates]);

  function update(next: Filters, push = true) {
    setLoading(true);
    setError('');
    setFilterError('');
    setFilters(next);
    setAppliedFilters(next);
    const params = new URLSearchParams();
    for (const key of [
      'country',
      'city',
      'propertyType',
      'maxPriceInr',
      'minBedrooms',
      'sort',
    ] as const)
      if (next[key]) params.set(key, next[key]);
    const url = `${window.location.pathname}${params.size ? `?${params.toString()}` : ''}`;
    if (push) window.history.pushState(null, '', url);
    else window.history.replaceState(null, '', url);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const budget = filters.maxPriceInr.trim();
    if (budget && (!/^\d+(?:\.\d{1,2})?$/.test(budget) || Number(budget) <= 0)) {
      setFilterError('Enter a positive INR budget with up to two decimal places.');
      return;
    }
    const bedrooms = filters.minBedrooms.trim();
    if (bedrooms && (!/^\d+$/.test(bedrooms) || !Number.isSafeInteger(Number(bedrooms)))) {
      setFilterError('Enter a whole number of bedrooms.');
      return;
    }
    setFilterError('');
    setError('');
    update(filters);
  }

  useEffect(() => {
    if (!initialized) return;
    const params = new URLSearchParams();
    for (const key of [
      'country',
      'city',
      'propertyType',
      'maxPriceInr',
      'minBedrooms',
      'sort',
    ] as const)
      if (filters[key]) params.set(key, filters[key]);
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${params.size ? `?${params.toString()}` : ''}`,
    );
  }, [filters, initialized]);

  return (
    <main className="container discovery-page">
      <div className="page-heading">
        <p className="eyebrow">Property collection</p>
        <h1>Find a home that feels like yours.</h1>
        <p>Search available homes by location, type, budget and space.</p>
      </div>
      <div className="catalog-layout">
        <form className="catalog-filters" onSubmit={submit} aria-label="Property filters">
          <h2>Refine your search</h2>
          <label className="field">
            <span>Country</span>
            <select
              value={filters.country}
              onChange={(event) =>
                setFilters({ ...filters, country: event.target.value, city: '' })
              }
            >
              <option value="">Every country</option>
              {countries.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>City</span>
            <select
              value={filters.city}
              onChange={(event) => setFilters({ ...filters, city: event.target.value })}
            >
              <option value="">Every city</option>
              {cities.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Property type</span>
            <input
              list="property-types"
              value={filters.propertyType}
              onChange={(event) => setFilters({ ...filters, propertyType: event.target.value })}
              placeholder="Any type"
            />
            <datalist id="property-types">
              {types.map((value) => (
                <option key={value} value={value} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Maximum budget (INR)</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={filters.maxPriceInr}
              onChange={(event) => setFilters({ ...filters, maxPriceInr: event.target.value })}
              placeholder={maxPrice ? `Up to ₹${maxPrice}` : 'No limit'}
              aria-invalid={Boolean(filterError && filters.maxPriceInr)}
              aria-describedby={
                filterError && filters.maxPriceInr ? 'catalog-filter-error' : undefined
              }
            />
          </label>
          {priceError ? (
            <p className="field-hint" role="status">
              Budget ceiling unavailable: {priceError}
            </p>
          ) : (
            maxPrice && <p className="field-hint">Available range up to ₹{maxPrice}</p>
          )}
          <label className="field">
            <span>Minimum bedrooms</span>
            <input
              type="number"
              min="0"
              step="1"
              value={filters.minBedrooms}
              onChange={(event) => setFilters({ ...filters, minBedrooms: event.target.value })}
              placeholder="Any"
            />
          </label>
          {filterError && (
            <p className="field-hint" id="catalog-filter-error" role="alert">
              {filterError}
            </p>
          )}
          <label className="field">
            <span>Sort by</span>
            <select
              value={filters.sort}
              onChange={(event) => {
                const sort = event.target.value as Filters['sort'];
                setFilters({ ...filters, sort });
                setAppliedFilters((current) => ({ ...current, sort }));
              }}
            >
              <option value="newest">Newest</option>
              <option value="price">Price: low to high</option>
            </select>
          </label>
          {filters.sort === 'price' && !rates && (
            <p className="field-hint" role="status">
              Exchange rate unavailable. Prices remain in their listing currency.
            </p>
          )}
          <button className="button button-primary" type="submit">
            Apply filters
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => update(defaults)}
          >
            Clear filters
          </button>
        </form>
        <section className="catalog-results" aria-labelledby="catalog-results-title">
          <div className="section-heading">
            <div>
              <h2 id="catalog-results-title">Available properties</h2>
              <p>{loading ? 'Searching…' : `${sorted.length} homes`}</p>
            </div>
            <Link href="/agencies" className="text-link">
              Explore builders
            </Link>
          </div>
          {loading ? (
            <div className="property-grid" aria-label="Loading properties">
              {Array.from({ length: 6 }, (_, i) => (
                <div className="property-skeleton" key={i} />
              ))}
            </div>
          ) : error ? (
            <ErrorState title="Search could not be completed">{error}</ErrorState>
          ) : (
            <PropertyCards
              properties={sorted}
              emptyMessage="No homes match these filters. Try a broader search."
            />
          )}
        </section>
      </div>
    </main>
  );
}
