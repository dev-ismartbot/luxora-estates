'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getPropertyStats, listBuilders, searchProperties } from '../lib/discovery';
import { type PropertyCard } from '@luxora/contracts';
import { PropertyTypeSelect } from './property-type-select';
import { CityPicker } from './city-picker';
import { PropertyCards } from './property-cards';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Skeleton } from './ui/skeleton';
import { NewsletterForm } from './newsletter-form';

type Section<T> = { data: T; loading: boolean; error: string };
type HomeLocation = {
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
  expiresAt: number;
};
const locationKey = 'luxora:home-location:v1';
const emptySection = <T,>(data: T): Section<T> => ({ data, loading: true, error: '' });

async function cachedLocation(): Promise<HomeLocation | null> {
  try {
    const raw = localStorage.getItem(locationKey);
    if (raw) {
      const value = JSON.parse(raw) as HomeLocation;
      if (
        Number.isFinite(value.latitude) &&
        Number.isFinite(value.longitude) &&
        value.expiresAt > Date.now()
      )
        return value;
    }
  } catch {
    /* Location access is optional; browsing remains available. */
  }
  if (!('geolocation' in navigator)) return null;
  const position = await new Promise<GeolocationPosition | null>((resolve) => {
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
      enableHighAccuracy: false,
      timeout: 6000,
      maximumAge: 7 * 24 * 60 * 60 * 1000,
    });
  });
  if (!position) return null;
  const found: HomeLocation = {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const key = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
  if (key) {
    try {
      const url = new URL('https://api.geoapify.com/v1/geocode/reverse');
      url.searchParams.set('lat', String(found.latitude));
      url.searchParams.set('lon', String(found.longitude));
      url.searchParams.set('format', 'json');
      url.searchParams.set('apiKey', key);
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const body = (await response.json()) as {
        results?: Array<{ city?: string; town?: string; village?: string; country?: string }>;
      };
      const place = body.results?.[0];
      found.city = place?.city ?? place?.town ?? place?.village;
      found.country = place?.country;
    } catch {
      /* Coordinate search still works when reverse geocoding is unavailable. */
    }
  }
  try {
    localStorage.setItem(locationKey, JSON.stringify(found));
  } catch {
    /* Storage denial does not block discovery. */
  }
  return found;
}

export function HomeDiscovery() {
  const router = useRouter();
  const searchEdited = useRef(false);
  const [listingScope, setListingScope] = useState<'nearby' | 'city' | 'global'>('global');
  const [listings, setListings] = useState<Section<PropertyCard[]>>(emptySection([]));
  const [builders, setBuilders] = useState<Section<Awaited<ReturnType<typeof listBuilders>>>>(
    emptySection([]),
  );
  const [stats, setStats] = useState<Section<Awaited<ReturnType<typeof getPropertyStats>> | null>>(
    emptySection(null),
  );
  const [location, setLocation] = useState<HomeLocation | null>(null);
  const [city, setCity] = useState('');
  const [cityId, setCityId] = useState('');
  const [country, setCountry] = useState('');
  const [propertyType, setPropertyType] = useState('');

  useEffect(() => {
    let active = true;
    void cachedLocation()
      .then((value) => {
        if (active) {
          setLocation(value);
          if (!searchEdited.current) {
            setCity(value?.city ?? '');
            setCountry(value?.country ?? '');
          }
        }
        return value;
      })
      .then(async (value) => {
        let result: PropertyCard[] = [];
        let error = '';
        let scope: 'nearby' | 'city' | 'global' = 'global';
        if (value) {
          try {
            result = await searchProperties({
              latitude: value.latitude,
              longitude: value.longitude,
              radiusKm: 250,
            });
            if (result.length) scope = 'nearby';
          } catch {
            /* Try the reverse-geocoded city and then general results. */
          }
        }
        if (result.length === 0 && value?.city) {
          try {
            result = await searchProperties({ city: value.city, country: value.country });
            if (result.length) scope = 'city';
          } catch {
            /* General search below supplies its own error state. */
          }
        }
        if (result.length === 0) {
          try {
            result = await searchProperties();
          } catch {
            error = 'We could not load properties right now. Please try again shortly.';
          }
        }
        if (active) {
          setListings({ data: result.slice(0, 6), loading: false, error });
          setListingScope(scope);
        }
      })
      .catch(() => {
        if (active)
          setListings({
            data: [],
            loading: false,
            error: 'We could not load properties right now. Please try again shortly.',
          });
      });
    void listBuilders()
      .then((data) => active && setBuilders({ data, loading: false, error: '' }))
      .catch(
        () =>
          active &&
          setBuilders({
            data: [],
            loading: false,
            error: 'We could not load builders right now. Please try again shortly.',
          }),
      );
    void getPropertyStats()
      .then((data) => active && setStats({ data, loading: false, error: '' }))
      .catch(
        () =>
          active &&
          setStats({
            data: null,
            loading: false,
            error: 'Marketplace statistics are unavailable.',
          }),
      );
    return () => {
      active = false;
    };
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (city.trim()) params.set('city', city.trim());
    if (cityId) params.set('cityId', cityId);
    if (country.trim()) params.set('country', country.trim());
    if (propertyType.trim()) params.set('propertyType', propertyType.trim());
    router.push(`/just-for-you${params.size ? `?${params.toString()}` : ''}`);
  }

  return (
    <main className="home-page">
      <section className="hero editorial-hero" aria-label="Discover exceptional properties">
        <div className="hero-inner container">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-line" />
              Exceptional places, thoughtfully found
            </p>
            <h1>
              A world of
              <br />
              exceptional properties.
            </h1>
            <p className="hero-description">
              Explore remarkable spaces and discover a place that feels entirely your own.
            </p>
            <form className="home-search" onSubmit={submitSearch} aria-label="Search properties">
              <div className="home-search-field">
                <CityPicker
                  value={city}
                  cityId={cityId}
                  country={country || undefined}
                  onTextChange={(value) => {
                    searchEdited.current = true;
                    setCity(value);
                    setCityId('');
                  }}
                  onSelect={(value) => {
                    searchEdited.current = true;
                    setCity(value.name);
                    setCityId(value.id);
                    setCountry(value.country);
                  }}
                />
              </div>
              <div className="home-search-field">
                <Label htmlFor="home-country">Country</Label>
                <Input
                  id="home-country"
                  value={country}
                  onChange={(event) => {
                    searchEdited.current = true;
                    setCountry(event.target.value);
                    setCityId('');
                  }}
                  placeholder="Any country"
                />
              </div>
              <div className="home-search-field">
                <Label htmlFor="home-type">Property type</Label>
                <PropertyTypeSelect
                  id="home-type"
                  value={propertyType}
                  onValueChange={setPropertyType}
                />
              </div>
              <Button className="button button-primary" type="submit">
                Search properties <span aria-hidden="true">→</span>
              </Button>
            </form>
            <div className="hero-actions">
              <Link className="text-link" href="/just-for-you">
                Explore all properties <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <p className="hero-art-note">Illustrative architectural image · Not a listed property</p>
        </div>
      </section>

      <section className="discovery-section container" aria-labelledby="featured-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Selected properties</p>
            <h2 id="featured-title">Remarkable properties. Exceptional possibilities.</h2>
          </div>
          <Link href="/just-for-you" className="text-link">
            Explore all properties <span aria-hidden="true">→</span>
          </Link>
        </div>
        {listings.loading ? (
          <div className="listing-card-grid">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton className="property-skeleton" key={i} aria-hidden="true" />
            ))}
          </div>
        ) : listings.error ? (
          <Alert>
            <AlertTitle>Properties are unavailable</AlertTitle>
            <AlertDescription>{listings.error}</AlertDescription>
          </Alert>
        ) : (
          <PropertyCards
            properties={listings.data}
            emptyMessage="No approved properties are available yet."
          />
        )}
        {location?.city && (
          <p className="location-note">
            {listingScope === 'nearby'
              ? `Properties within 250 km of ${location.city}.`
              : listingScope === 'city'
                ? `Properties in ${location.city}.`
                : `No nearby matches in ${location.city}. Showing properties across our marketplace.`}
          </p>
        )}
      </section>

      <section className="brand-note container" aria-labelledby="brand-note-title">
        <p className="eyebrow">THE LUXORA PERSPECTIVE</p>
        <h2 id="brand-note-title">
          Good architecture.
          <br />
          Space for what comes next.
        </h2>
        <p>
          Spaces shaped by light, proportion and the way you live. A considered approach to finding
          your next address.
        </p>
      </section>

      <section className="discovery-section container" aria-labelledby="builders-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">The people behind the places</p>
            <h2 id="builders-title">Meet our builders</h2>
          </div>
          <Link href="/agencies" className="text-link">
            Browse builders <span aria-hidden="true">→</span>
          </Link>
        </div>
        {builders.loading ? (
          <p role="status">Loading builders…</p>
        ) : builders.error ? (
          <Alert>
            <AlertTitle>Builders are unavailable</AlertTitle>
            <AlertDescription>{builders.error}</AlertDescription>
          </Alert>
        ) : builders.data.length === 0 ? (
          <p className="empty-state">No builder profiles are available yet.</p>
        ) : (
          <div className="builder-grid">
            {builders.data.slice(0, 3).map((builder) => (
              <Link className="builder-card" href={`/agencies/${builder.id}`} key={builder.id}>
                <span className="builder-monogram" aria-hidden="true">
                  {(builder.company ?? builder.name).slice(0, 1).toUpperCase()}
                </span>
                <span>
                  <strong>{builder.company ?? builder.name}</strong>
                  <small>{builder.specializations.join(' · ') || 'Property builder'}</small>
                </span>
                <span aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="home-statistics container" aria-label="Marketplace statistics">
        {stats.loading ? (
          <p role="status">Loading marketplace overview…</p>
        ) : stats.error ? (
          <p role="status">Marketplace overview is temporarily unavailable.</p>
        ) : (
          stats.data && (
            <>
              <div>
                <strong>{stats.data.availableListings}</strong>
                <span>Available properties</span>
              </div>
              <div>
                <strong>{stats.data.builderAccounts}</strong>
                <span>Builder profiles</span>
              </div>
              <div>
                <strong>{stats.data.countries}</strong>
                <span>Countries</span>
              </div>
            </>
          )
        )}
      </section>
      <section className="newsletter-section container" aria-labelledby="newsletter-title">
        <div>
          <p className="eyebrow">A note from Luxora</p>
          <h2 id="newsletter-title">A more considered property search.</h2>
          <p>Register your interest in future marketplace updates.</p>
        </div>
        <NewsletterForm />
      </section>
    </main>
  );
}
