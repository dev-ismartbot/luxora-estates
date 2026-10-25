'use client';

import Link from 'next/link';
import { Heart } from 'lucide-react';
import { Button } from './ui/button';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { PropertyCardSchema } from '@luxora/contracts';
import type { PropertyCard } from '../lib/discovery';
import { optimisticFavoriteChange } from '../lib/favorites-state';
import { auth, useAuth } from './auth-provider';

type FavoriteItem = {
  propertyId: string;
  createdAt: string;
  property: PropertyCard | null;
  unavailable: boolean;
};
type FavoriteContextValue = {
  items: FavoriteItem[];
  ready: boolean;
  error: string;
  refresh: () => Promise<void>;
  toggle: (propertyId: string) => Promise<void>;
};
const Context = createContext<FavoriteContextValue | null>(null);

async function readFavorites(): Promise<FavoriteItem[]> {
  const response = await auth.request('/favorites');
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? 'Saved listings could not be loaded.');
  if (!Array.isArray(body.data)) throw new Error('Unexpected saved listings response.');
  return body.data.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('Unexpected saved listing.');
    const value = item as Record<string, unknown>;
    if (typeof value.propertyId !== 'string' || typeof value.createdAt !== 'string')
      throw new Error('Unexpected saved listing.');
    const unavailable = value.unavailable === true;
    const property = unavailable ? null : PropertyCardSchema.parse(value.property);
    return { propertyId: value.propertyId, createdAt: value.createdAt, property, unavailable };
  });
}

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { session, ready: authReady } = useAuth();
  const [items, setItems] = useState<FavoriteItem[]>([]);
  const [loadedOwnerId, setLoadedOwnerId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const ready = authReady && (!session || loadedOwnerId === session.user.id);

  async function refresh() {
    if (!session) {
      setItems([]);
      setLoadedOwnerId(null);
      return;
    }
    try {
      setItems(await readFavorites());
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Saved listings could not be loaded.');
      throw reason;
    } finally {
      setLoadedOwnerId(session.user.id);
    }
  }

  useEffect(() => {
    if (!authReady) return;
    void Promise.resolve()
      .then(() => refresh())
      .catch(() => undefined);
    // The auth client publishes session changes; user id is the owner boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, session?.user.id]);

  async function toggle(propertyId: string) {
    if (!session) {
      window.location.assign(`/login?returnTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    const previous = items;
    const exists = previous.some((item) => item.propertyId === propertyId);
    setError('');
    try {
      await optimisticFavoriteChange({
        previous,
        optimistic: exists
          ? previous.filter((item) => item.propertyId !== propertyId)
          : [
              ...previous,
              {
                propertyId,
                createdAt: new Date().toISOString(),
                property: null,
                unavailable: false,
              },
            ],
        setItems,
        commit: async () => {
          const response = await auth.request(`/favorites/${propertyId}`, {
            method: exists ? 'DELETE' : 'POST',
          });
          if (!response.ok) {
            const body = await response.json().catch(() => ({}));
            throw new Error(body.error?.message ?? 'Saved listing could not be updated.');
          }
        },
        refresh,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Saved listing could not be updated.');
      throw reason;
    }
  }

  return (
    <Context.Provider value={{ items, ready, error, refresh, toggle }}>{children}</Context.Provider>
  );
}

export function useFavorites() {
  const value = useContext(Context);
  if (!value) throw new Error('FavoritesProvider is missing.');
  return value;
}

export function FavoriteButton({
  propertyId,
  compact = false,
}: {
  propertyId: string;
  compact?: boolean;
}) {
  const pathname = usePathname();
  const { session } = useAuth();
  const { items, toggle } = useFavorites();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saved = items.some((item) => item.propertyId === propertyId);

  function save() {
    setBusy(true);
    setError('');
    void toggle(propertyId)
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : 'Could not update saved listings.'),
      )
      .finally(() => setBusy(false));
  }

  if (compact) {
    return (
      <span className="listing-card-save-wrap">
        {session ? (
          <Button
            variant="outline"
            size="icon"
            className="listing-card-save"
            type="button"
            aria-pressed={saved}
            aria-label={saved ? 'Remove from saved listings' : 'Save listing'}
            title={saved ? 'Remove from saved listings' : 'Save listing'}
            disabled={busy}
            onClick={save}
          >
            <Heart aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
          </Button>
        ) : (
          <Button variant="outline" size="icon" className="listing-card-save" asChild>
            <Link
              href={`/login?returnTo=${encodeURIComponent(pathname)}`}
              aria-label="Sign in to save listing"
              title="Sign in to save listing"
            >
              <Heart aria-hidden="true" />
            </Link>
          </Button>
        )}
        {error && (
          <span role="alert" className="listing-card-save-error">
            {error}
          </span>
        )}
      </span>
    );
  }

  if (!session)
    return (
      <Link
        className="favorite-control"
        href={`/login?returnTo=${encodeURIComponent(pathname)}`}
        aria-label="Sign in to save this property"
      >
        ♡ <span>Save</span>
      </Link>
    );
  return (
    <span className="favorite-control-wrap">
      <button
        className="favorite-control"
        type="button"
        aria-pressed={saved}
        aria-label={saved ? 'Remove from saved listings' : 'Save this property'}
        disabled={busy}
        onClick={save}
      >
        {saved ? '♥' : '♡'} <span>{saved ? 'Saved' : 'Save'}</span>
      </button>
      {error && (
        <span role="alert" className="favorite-error">
          {error}
        </span>
      )}
    </span>
  );
}
