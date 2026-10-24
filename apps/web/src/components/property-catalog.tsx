'use client';

import Link from 'next/link';
import { Search, SlidersHorizontal, ArrowDownUp } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from './ui/dropdown-menu';
import { PropertyTypeSelect } from './property-type-select';
import { Input as ControlInput } from './ui/input';
import { NativeSelect } from './ui/native-select';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import {
  convertCurrencyAmount,
  propertyTypeOptions,
  type Currency,
  type PropertyCard,
} from '@luxora/contracts';
import { useExchangeRates } from './exchange-rate-provider';
import { getCities, getCountries, getMaxPrice, searchPropertyPage } from '../lib/discovery';
import { PropertyCards } from './property-cards';
import { PaginationControls } from './pagination-controls';
import { Button, Dialog, ErrorState } from './ui';

function subscribeMobile(callback: () => void) {
  const media = window.matchMedia('(max-width:760px)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}
type Filters = {
  country: string;
  city: string;
  propertyType: string;
  maxPriceInr: string;
  minBedrooms: string;
  sort: 'newest' | 'price_asc' | 'price_desc';
  budgetCurrency: Currency;
  areaBasis: string;
  minBathrooms: string;
  furnishing: string;
  constructionStatus: string;
  features: string;
  minAreaSqm: string;
  latitude: string;
  longitude: string;
  radiusKm: string;
  nearLocation: string;
};
const defaults: Filters = {
  country: '',
  city: '',
  propertyType: '',
  maxPriceInr: '',
  minBedrooms: '',
  sort: 'newest',
  budgetCurrency: 'INR',
  areaBasis: 'carpet',
  minBathrooms: '',
  furnishing: '',
  constructionStatus: '',
  features: '',
  minAreaSqm: '',
  latitude: '',
  longitude: '',
  radiusKm: '25',
  nearLocation: '',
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
    sort:
      params.get('sort') === 'price_desc'
        ? 'price_desc'
        : ['price', 'price_asc'].includes(params.get('sort') ?? '')
          ? 'price_asc'
          : 'newest',
    budgetCurrency: (['INR', 'USD', 'EUR', 'GBP', 'AED'].includes(
      params.get('budgetCurrency') ?? '',
    )
      ? params.get('budgetCurrency')
      : 'INR') as Currency,
    areaBasis: params.get('areaBasis') ?? 'carpet',
    minBathrooms: params.get('minBathrooms') ?? '',
    furnishing: params.get('furnishing') ?? '',
    constructionStatus: params.get('constructionStatus') ?? '',
    features: params.get('features') ?? '',
    minAreaSqm: params.get('minAreaSqm') ?? '',
    latitude: params.get('latitude') ?? '',
    longitude: params.get('longitude') ?? '',
    radiusKm: params.get('radiusKm') ?? '25',
    nearLocation: params.get('nearLocation') ?? '',
  };
}

function readPage() {
  const page = Number(new URLSearchParams(window.location.search).get('page') || '1');
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}
export function PropertyCatalog() {
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const [reload, setReload] = useState(0);
  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia('(max-width:760px)').matches,
    () => false,
  );
  const [locationBusy, setLocationBusy] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [citySearch, setCitySearch] = useState('');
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
  const { rates } = useExchangeRates();
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let active = true;
    const initial = readFilters();
    // Browser URL state is only available after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPage(readPage());
    setCitySearch(initial.city);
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
    queueMicrotask(() => {
      if (active) {
        setLoading(true);
        setError('');
      }
    });
    const budget = appliedFilters.maxPriceInr;
    const converted = budget
      ? appliedFilters.budgetCurrency === 'INR'
        ? budget
        : rates
          ? convertCurrencyAmount(budget, appliedFilters.budgetCurrency, 'INR', rates)
          : null
      : undefined;
    if (budget && converted === null) {
      queueMicrotask(() => {
        if (active) {
          setError('Currency conversion is unavailable. Choose INR or retry later.');
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }
    void searchPropertyPage({
      latitude: appliedFilters.latitude ? Number(appliedFilters.latitude) : undefined,
      longitude: appliedFilters.longitude ? Number(appliedFilters.longitude) : undefined,
      radiusKm:
        appliedFilters.latitude && appliedFilters.longitude
          ? Number(appliedFilters.radiusKm)
          : undefined,
      page,
      limit: 12,
      sort: appliedFilters.sort,
      minBathrooms: appliedFilters.minBathrooms ? Number(appliedFilters.minBathrooms) : undefined,
      furnishing: (appliedFilters.furnishing || undefined) as 'furnished' | undefined,
      constructionStatus: (appliedFilters.constructionStatus || undefined) as 'ready' | undefined,
      features: appliedFilters.features || undefined,
      minAreaSqm: appliedFilters.minAreaSqm ? Number(appliedFilters.minAreaSqm) : undefined,
      country: appliedFilters.country || undefined,
      city: appliedFilters.city || undefined,
      propertyType: appliedFilters.propertyType || undefined,
      areaBasis: appliedFilters.areaBasis as 'carpet',
      maxPriceInr:
        /^\d+(?:\.\d{1,2})?$/.test(appliedFilters.maxPriceInr) &&
        Number(appliedFilters.maxPriceInr) > 0
          ? (converted ?? undefined)
          : undefined,
      minBedrooms: appliedFilters.minBedrooms ? Number(appliedFilters.minBedrooms) : undefined,
    })
      .then((result) => {
        if (active) {
          setData(result.items);
          setTotal(result.total);
          setTypes(
            [
              ...new Set([
                ...propertyTypeOptions,
                ...result.items.map((item) => item.propertyType),
              ]),
            ].sort(),
          );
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
    page,
    appliedFilters.latitude,
    appliedFilters.longitude,
    appliedFilters.radiusKm,
    appliedFilters.sort,
    rates,
    appliedFilters.budgetCurrency,
    appliedFilters.areaBasis,
    appliedFilters.minBathrooms,
    appliedFilters.furnishing,
    appliedFilters.constructionStatus,
    appliedFilters.features,
    appliedFilters.minAreaSqm,
    reload,
  ]);

  useEffect(() => {
    const restore = () => {
      const restored = readFilters();
      setReload((value) => value + 1);
      setPage(readPage());
      setLoading(true);
      setError('');
      setCitySearch(restored.city);
      setFilters(restored);
      setAppliedFilters(restored);
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  const appliedLabels = [
    appliedFilters.country,
    appliedFilters.city,
    appliedFilters.propertyType,
    appliedFilters.maxPriceInr
      ? `Up to ${appliedFilters.budgetCurrency} ${Number(appliedFilters.maxPriceInr).toLocaleString()}`
      : '',
    appliedFilters.minBedrooms ? `${appliedFilters.minBedrooms}+ beds` : '',
    appliedFilters.minBathrooms ? `${appliedFilters.minBathrooms}+ baths` : '',
    appliedFilters.features,
    appliedFilters.furnishing.replaceAll('_', ' '),
    appliedFilters.constructionStatus.replaceAll('_', ' '),
    appliedFilters.minAreaSqm
      ? `${appliedFilters.minAreaSqm}+ m² (${appliedFilters.areaBasis.replaceAll('_', ' ')})`
      : '',
    appliedFilters.latitude ? `Within ${appliedFilters.radiusKm} km` : '',
  ].filter(Boolean);

  const sorted = data;

  function update(next: Filters, push = true) {
    setReload((value) => value + 1);
    setLoading(true);
    setError('');
    setFilterError('');
    setPage(1);
    setCitySearch(next.city);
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
      'budgetCurrency',
      'areaBasis',
      'minBathrooms',
      'furnishing',
      'constructionStatus',
      'features',
      'minAreaSqm',
      'latitude',
      'longitude',
      'radiusKm',
      'nearLocation',
    ] as const)
      if (next[key]) params.set(key, next[key]);
    const url = `${window.location.pathname}${params.size ? `?${params.toString()}` : ''}`;
    if (push) window.history.pushState(null, '', url);
    else window.history.replaceState(null, '', url);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      (filters.latitude && !filters.longitude) ||
      (!filters.latitude && filters.longitude) ||
      (filters.latitude &&
        (!Number.isFinite(Number(filters.latitude)) ||
          Math.abs(Number(filters.latitude)) > 90 ||
          !Number.isFinite(Number(filters.longitude)) ||
          Math.abs(Number(filters.longitude)) > 180 ||
          !(Number(filters.radiusKm) > 0)))
    ) {
      setFilterError('Choose a valid search location and positive distance.');
      return;
    }
    const budget = filters.maxPriceInr.trim();
    if (budget && (!/^\d+(?:\.\d{1,2})?$/.test(budget) || Number(budget) <= 0)) {
      setFilterError(
        `Enter a positive ${filters.budgetCurrency} budget with up to two decimal places.`,
      );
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
    setFiltersOpen(false);
  }

  function changePage(next: number) {
    setError('');
    setLoading(true);
    setPage(next);
    const url = new URL(window.location.href);
    if (next === 1) url.searchParams.delete('page');
    else url.searchParams.set('page', String(next));
    window.history.pushState(null, '', url.pathname + url.search);
    resultsHeading.current?.focus();
  }

  async function locate() {
    const key = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
    if (!key) {
      setFilterError(
        'Location lookup is unavailable. Search by country and city or use your current location.',
      );
      return;
    }
    setLocationBusy(true);
    try {
      const url = new URL('https://api.geoapify.com/v1/geocode/search');
      url.searchParams.set('text', filters.nearLocation);
      url.searchParams.set('apiKey', key);
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', '1');
      const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error('Location lookup failed.');
      const body = await response.json();
      const point = body.results?.[0];
      if (typeof point?.lat !== 'number' || typeof point?.lon !== 'number')
        throw new Error('No location matched. Try a city or landmark.');
      setFilters((current) => ({
        ...current,
        latitude: String(point.lat),
        longitude: String(point.lon),
      }));
      setFilterError('');
    } catch (reason) {
      setFilterError(reason instanceof Error ? reason.message : 'Location lookup unavailable.');
    } finally {
      setLocationBusy(false);
    }
  }
  const filterForm = (
    <form className="catalog-filters" onSubmit={submit} aria-label="Property filters">
      <h2>Refine your search</h2>

      <label className="field">
        <span>Country</span>
        <NativeSelect
          value={filters.country}
          onChange={(event) => setFilters({ ...filters, country: event.target.value, city: '' })}
        >
          <option value="">Every country</option>
          {filters.country && !countries.includes(filters.country) && (
            <option value={filters.country}>{filters.country}</option>
          )}
          {countries.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </NativeSelect>
      </label>
      <label className="field">
        <span>City</span>
        <NativeSelect
          value={filters.city}
          onChange={(event) => setFilters({ ...filters, city: event.target.value })}
        >
          <option value="">Every city</option>
          {filters.city && !cities.includes(filters.city) && (
            <option value={filters.city}>{filters.city}</option>
          )}
          {cities.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </NativeSelect>
      </label>
      <div className="field">
        <label htmlFor="catalog-property-type">Property type</label>
        <PropertyTypeSelect
          id="catalog-property-type"
          value={filters.propertyType}
          options={types}
          onValueChange={(propertyType) => setFilters((current) => ({ ...current, propertyType }))}
        />
      </div>
      <label className="field">
        <span>Budget currency</span>
        <NativeSelect
          value={filters.budgetCurrency}
          onChange={(event) =>
            setFilters({ ...filters, budgetCurrency: event.target.value as Currency })
          }
        >
          {['INR', 'USD', 'EUR', 'GBP', 'AED'].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </NativeSelect>
      </label>
      <label className="field">
        <span>Maximum budget ({filters.budgetCurrency})</span>
        <ControlInput
          type="number"
          min="0.01"
          step="0.01"
          value={filters.maxPriceInr}
          onChange={(event) => setFilters({ ...filters, maxPriceInr: event.target.value })}
          placeholder={
            filters.budgetCurrency === 'INR' && maxPrice ? `Up to ₹${maxPrice}` : 'No limit'
          }
          aria-invalid={Boolean(filterError && filters.maxPriceInr)}
          aria-describedby={filterError && filters.maxPriceInr ? 'catalog-filter-error' : undefined}
        />
      </label>
      <label className="field">
        <span>Minimum bedrooms</span>
        <ControlInput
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
      {priceError ? (
        <p className="field-hint" role="status">
          Budget ceiling unavailable: {priceError}
        </p>
      ) : (
        maxPrice && (
          <p className="field-hint">
            Available range up to INR {Number(maxPrice).toLocaleString()}
          </p>
        )
      )}
      <details className="catalog-location">
        <summary>Search around a location</summary>
        <div className="catalog-extra-fields">
          <label className="field">
            <span>City, area or landmark</span>
            <ControlInput
              value={filters.nearLocation}
              onChange={(event) =>
                setFilters({
                  ...filters,
                  nearLocation: event.target.value,
                  latitude: '',
                  longitude: '',
                })
              }
              placeholder="For example: Marina, Dubai"
            />
          </label>
          <Button
            loading={locationBusy}
            disabled={!filters.nearLocation.trim()}
            onClick={() => void locate()}
          >
            Find location
          </Button>
          <Button
            onClick={() => {
              if (!navigator.geolocation) {
                setFilterError('Location access is unavailable.');
                return;
              }
              navigator.geolocation.getCurrentPosition(
                (point) => {
                  setFilters((current) => ({
                    ...current,
                    latitude: String(point.coords.latitude),
                    longitude: String(point.coords.longitude),
                    nearLocation: 'Current location',
                  }));
                  setFilterError('');
                },
                () =>
                  setFilterError(
                    'Location access was declined or unavailable. Enter a city or landmark.',
                  ),
                { timeout: 12000, maximumAge: 60000 },
              );
            }}
          >
            Use my location
          </Button>
          {filters.latitude && filters.longitude && (
            <>
              <p className="field-hint">
                Search center: {Number(filters.latitude).toFixed(4)},{' '}
                {Number(filters.longitude).toFixed(4)}
              </p>
              <a
                className="text-link"
                href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(filters.latitude)}&mlon=${encodeURIComponent(filters.longitude)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Review center on map
              </a>
              <label className="field">
                <span>Distance (km)</span>
                <ControlInput
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={filters.radiusKm}
                  onChange={(event) => setFilters({ ...filters, radiusKm: event.target.value })}
                />
              </label>
              <Button
                onClick={() =>
                  setFilters({ ...filters, latitude: '', longitude: '', nearLocation: '' })
                }
              >
                Clear location
              </Button>
            </>
          )}
        </div>
      </details>
      <details className="catalog-advanced">
        <summary>More filters</summary>
        <div className="catalog-extra-fields">
          <label className="field">
            <span>Minimum bathrooms</span>
            <ControlInput
              type="number"
              min="0"
              step="1"
              value={filters.minBathrooms}
              onChange={(event) => setFilters({ ...filters, minBathrooms: event.target.value })}
            />
          </label>
          <label className="field">
            <span>Area basis</span>
            <NativeSelect
              value={filters.areaBasis}
              onChange={(event) => setFilters({ ...filters, areaBasis: event.target.value })}
            >
              {['carpet', 'built_up', 'saleable', 'plot'].map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll('_', ' ')}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="field">
            <span>Minimum area (m²)</span>
            <ControlInput
              type="number"
              min="0.01"
              step="0.01"
              value={filters.minAreaSqm}
              onChange={(event) => setFilters({ ...filters, minAreaSqm: event.target.value })}
            />
          </label>
          <label className="field">
            <span>Furnishing</span>
            <NativeSelect
              value={filters.furnishing}
              onChange={(event) => setFilters({ ...filters, furnishing: event.target.value })}
            >
              <option value="">Any</option>
              {['unfurnished', 'part_furnished', 'furnished'].map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll('_', ' ')}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="field">
            <span>Construction</span>
            <NativeSelect
              value={filters.constructionStatus}
              onChange={(event) =>
                setFilters({ ...filters, constructionStatus: event.target.value })
              }
            >
              <option value="">Any</option>
              {['planned', 'under_construction', 'ready'].map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll('_', ' ')}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="field">
            <span>Required amenities</span>
            <ControlInput
              placeholder="Pool, Gym"
              value={filters.features}
              onChange={(event) => setFilters({ ...filters, features: event.target.value })}
            />
            <small>Separate amenities with commas.</small>
          </label>
        </div>
      </details>
      <div className="catalog-filter-actions">
        <Button variant="primary" type="submit">
          Apply filters
        </Button>
        <Button
          onClick={() => {
            update(defaults);
            setFiltersOpen(false);
          }}
        >
          Clear filters
        </Button>
      </div>
    </form>
  );
  return (
    <main className="container discovery-page property-catalog-page">
      <div className="page-heading">
        <p className="eyebrow">Property collection</p>
        <h1>Find a property that fits your plans.</h1>
        <p>Explore available properties by location, type, budget and space.</p>
      </div>
      <div className="catalog-layout">
        <div className="catalog-toolbar">
          <form
            className="catalog-quick-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              update({
                ...appliedFilters,
                city: citySearch.trim(),
                latitude: '',
                longitude: '',
                nearLocation: '',
              });
            }}
          >
            <label className="sr-only" htmlFor="catalog-city-search">
              Search by city
            </label>
            <Search size={18} aria-hidden="true" />
            <ControlInput
              id="catalog-city-search"
              type="search"
              value={citySearch}
              onChange={(event) => setCitySearch(event.target.value)}
              placeholder="Search by city"
            />
            <Button type="submit" variant="primary">
              Search
            </Button>
          </form>
          <Button
            className="catalog-filter-trigger"
            onClick={() => {
              setFilters(appliedFilters);
              setFilterError('');
              setFiltersOpen(true);
            }}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Filter
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                className="catalog-sort-trigger"
                aria-label={`Sort properties: ${appliedFilters.sort === 'newest' ? 'Newest' : appliedFilters.sort === 'price_asc' ? 'Price low to high' : 'Price high to low'}`}
              >
                <ArrowDownUp size={16} aria-hidden="true" />
                Sort
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" aria-label="Sort properties">
              <DropdownMenuRadioGroup
                value={appliedFilters.sort}
                onValueChange={(sort) =>
                  update({ ...appliedFilters, sort: sort as Filters['sort'] })
                }
              >
                <DropdownMenuRadioItem value="newest">Newest first</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="price_asc">Price: low to high</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="price_desc">Price: high to low</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <Dialog
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title="Filter properties"
          drawer={mobile}
          className="catalog-filter-dialog"
        >
          {filterForm}
        </Dialog>

        <section className="catalog-results" aria-labelledby="catalog-results-title">
          <div className="section-heading">
            <div>
              <h2 id="catalog-results-title" ref={resultsHeading} tabIndex={-1}>
                Available properties
              </h2>
              <p role="status">
                {loading
                  ? 'Searching…'
                  : error
                    ? 'Search unavailable'
                    : `${total} ${total === 1 ? 'listing' : 'listings'} · Page ${page}`}
              </p>
            </div>
            <Link href="/agencies" className="text-link">
              Explore builders
            </Link>
          </div>
          {appliedLabels.length > 0 && (
            <div className="catalog-applied" aria-label="Applied filters">
              {appliedLabels.map((label, index) => (
                <span key={index}>{label}</span>
              ))}
            </div>
          )}
          {loading ? (
            <div className="listing-card-grid" aria-label="Loading properties">
              {Array.from({ length: 6 }, (_, i) => (
                <div className="property-skeleton" key={i} />
              ))}
            </div>
          ) : error ? (
            <ErrorState title="Search could not be completed">
              {error}
              <Button onClick={() => setReload((value) => value + 1)}>Retry search</Button>
            </ErrorState>
          ) : (
            <PropertyCards
              properties={sorted}
              emptyMessage="No properties match these filters. Try a broader search."
            />
          )}
          {!loading && !error && (
            <PaginationControls
              page={page}
              limit={12}
              total={total}
              label="properties"
              onPageChange={changePage}
            />
          )}
        </section>
      </div>
    </main>
  );
}
