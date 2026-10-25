'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  CityLocationsSchema,
  CountryLocationsSchema,
  type CityLocation,
  type CountryLocation,
} from '@luxora/contracts';
import { Input } from './ui/input';
import { apiBase } from '../lib/api-config';

export function CityPicker({
  value,
  country,
  cityId,
  onTextChange,
  onSelect,
  onCountrySelect,
  disabled,
  required,
  error,
  label = 'City',
  hideLabel = false,
}: {
  value: string;
  country?: string;
  cityId?: string;
  onTextChange: (value: string) => void;
  onSelect: (city: CityLocation) => void;
  onCountrySelect?: (country: CountryLocation) => void;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  label?: string;
  hideLabel?: boolean;
}) {
  const id = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const countrySelectRef = useRef(onCountrySelect);
  useEffect(() => {
    countrySelectRef.current = onCountrySelect;
  }, [onCountrySelect]);
  const supportsCountries = Boolean(onCountrySelect);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CityLocation[]>([]);
  const [countries, setCountries] = useState<CountryLocation[]>([]);
  const [active, setActive] = useState(-1);
  const [message, setMessage] = useState('');
  const [selectedLabel, setSelectedLabel] = useState<{ id: string; label: string } | null>(null);
  const showSuggestions =
    open && value.trim().length >= 2 && Boolean(items.length || countries.length || message);
  useEffect(() => {
    if (!open || value.trim().length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: value.trim() });
      if (country) params.set('country', country);
      const getData = async <T,>(url: string, schema: { parse: (value: unknown) => T }) => {
        const response = await fetch(url, { signal: abort.signal });
        if (!response.ok)
          throw new Error('Location suggestions are unavailable. Try again shortly.');
        return schema.parse((await response.json()).data);
      };
      const cityRequest = getData(`${apiBase}/locations/cities?${params}`, CityLocationsSchema);
      const countryRequest = supportsCountries
        ? getData(
            `${apiBase}/locations/countries?q=${encodeURIComponent(value.trim())}`,
            CountryLocationsSchema,
          )
        : Promise.resolve([] as CountryLocation[]);
      void Promise.all([cityRequest, countryRequest])
        .then(([result, countryResult]) => {
          if (abort.signal.aborted) return;
          setItems(result);
          setCountries(countryResult);
          setActive(-1);
          setMessage('');
        })
        .catch((reason: unknown) => {
          if (!abort.signal.aborted) {
            setItems([]);
            setCountries([]);
            setMessage(reason instanceof Error ? reason.message : 'Location lookup unavailable.');
          }
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [value, country, open, supportsCountries]);

  function choose(item: CityLocation) {
    onSelect(item);
    setSelectedLabel({
      id: item.id,
      label: [item.name, item.region, item.country].filter(Boolean).join(', '),
    });
    setOpen(false);
    setItems([]);
    setCountries([]);
  }

  function chooseCountry(item: CountryLocation) {
    countrySelectRef.current?.(item);
    setSelectedLabel(null);
    setOpen(false);
    setItems([]);
    setCountries([]);
  }

  return (
    <div
      className="city-picker field"
      ref={wrapper}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <label className={hideLabel ? 'sr-only' : undefined} htmlFor={id}>
        {label}
      </label>
      <Input
        id={id}
        value={value}
        disabled={disabled}
        required={required}
        autoComplete="off"
        placeholder="Search city or alternative name"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showSuggestions}
        aria-controls={`${id}-list`}
        aria-activedescendant={
          open && active >= 0 && active < countries.length
            ? `${id}-country-${active}`
            : open && active >= countries.length && items[active - countries.length]
              ? `${id}-option-${active - countries.length}`
              : undefined
        }
        aria-describedby={`${id}-hint`}
        aria-invalid={!!error}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          onTextChange(event.target.value);
          setItems([]);
          setCountries([]);
          setActive(-1);
          setMessage('Searching…');
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false);
            return;
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
            setActive((current) =>
              event.key === 'ArrowDown'
                ? Math.min(current + 1, countries.length + items.length - 1)
                : Math.max(current - 1, 0),
            );
          }
          if (event.key === 'Enter' && open && active >= 0) {
            event.preventDefault();
            if (active < countries.length) chooseCountry(countries[active]!);
            else if (items[active - countries.length]) choose(items[active - countries.length]!);
          }
        }}
      />
      {showSuggestions && (
        <div className="city-picker-results">
          <div id={`${id}-list`} role="listbox" aria-label="Matching cities">
            {countries.map((item, index) => (
              <button
                type="button"
                role="option"
                aria-selected={active === index}
                tabIndex={-1}
                id={`${id}-country-${index}`}
                className={active === index ? 'is-active' : ''}
                key={`country-${item.countryCode}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseCountry(item)}
              >
                <strong>{item.name}</strong>
                <span>Search all properties in this country</span>
              </button>
            ))}
            {items.map((item, index) => (
              <button
                type="button"
                role="option"
                aria-selected={active === countries.length + index}
                tabIndex={-1}
                id={`${id}-option-${index}`}
                key={item.id}
                className={active === countries.length + index ? 'is-active' : ''}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(item)}
              >
                <strong>{item.name}</strong>
                <span>{[item.region, item.country].filter(Boolean).join(', ')}</span>
              </button>
            ))}
          </div>
          {message && <p role="status">{message}</p>}
          <small>Location data: GeoNames</small>
        </div>
      )}
      <p id={`${id}-hint`} className={error ? 'field-error' : 'field-hint'}>
        {error ||
          (cityId
            ? selectedLabel?.id === cityId
              ? selectedLabel.label
              : 'City selected'
            : required
              ? 'Choose a city, region and country from the suggestions.'
              : 'Alternative and historic city names are supported.')}
      </p>
    </div>
  );
}
