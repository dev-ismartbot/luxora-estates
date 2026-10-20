'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { listBuilders } from '../lib/discovery';
import type { PublicBuilder } from '@luxora/contracts';
import { ErrorState } from './ui';

export function AgencyDirectory() {
  const [builders, setBuilders] = useState<PublicBuilder[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void listBuilders()
      .then((items) => active && setBuilders(items))
      .catch(
        (reason: unknown) =>
          active &&
          setError(
            reason instanceof Error ? reason.message : 'Builder profiles could not be loaded.',
          ),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return builders.filter((builder) =>
      `${builder.company ?? ''} ${builder.name}`.toLocaleLowerCase().includes(normalized),
    );
  }, [builders, query]);
  return (
    <main className="container discovery-page">
      <div className="page-heading">
        <p className="eyebrow">People and places</p>
        <h1>Builders who shape a home.</h1>
        <p>Explore builder profiles and the homes they have brought to market.</p>
      </div>
      <label className="field agency-search">
        <span>Search builders by name</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search companies or people"
        />
      </label>
      {loading ? (
        <p role="status">Loading builder profiles…</p>
      ) : error ? (
        <ErrorState title="Builder profiles unavailable">{error}</ErrorState>
      ) : filtered.length === 0 ? (
        <p className="empty-state">
          {builders.length
            ? 'No builder profiles match your search.'
            : 'No builder profiles are available yet.'}
        </p>
      ) : (
        <div className="builder-grid agency-grid">
          {filtered.map((builder) => (
            <Link href={`/agencies/${builder.id}`} className="builder-card" key={builder.id}>
              <span className="builder-monogram" aria-hidden="true">
                {(builder.company ?? builder.name).slice(0, 1).toUpperCase()}
              </span>
              <span>
                <strong>{builder.company ?? builder.name}</strong>
                <small>{builder.specializations.join(' · ') || 'Property builder'}</small>
                {builder.bio && <small>{builder.bio}</small>}
              </span>
              <span aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
