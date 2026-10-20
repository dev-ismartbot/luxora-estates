'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PublicBuilder } from '@luxora/contracts';
import type { PropertyCard } from '../lib/discovery';
import { builderListings, getBuilder } from '../lib/discovery';
import { PropertyCards } from './property-cards';
import { ErrorState } from './ui';

export function AgencyProfilePage({ id }: { id: string }) {
  const [builder, setBuilder] = useState<PublicBuilder | null>(null);
  const [properties, setProperties] = useState<PropertyCard[]>([]);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void Promise.all([getBuilder(id), builderListings(id)])
      .then(([profile, listings]) => {
        if (active) {
          setBuilder(profile);
          setProperties(listings);
          setError('');
          setLoadedId(id);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error ? reason.message : 'This builder profile is unavailable.',
          );
          setLoadedId(id);
        }
      });
    return () => {
      active = false;
    };
  }, [id]);
  if (loadedId !== id)
    return (
      <main className="container discovery-page">
        <p role="status">Loading builder profile…</p>
      </main>
    );
  if (error || !builder)
    return (
      <main className="container discovery-page">
        <ErrorState title="Builder profile unavailable">
          {error || 'This builder profile could not be found.'}
        </ErrorState>
        <Link href="/agencies" className="text-link">
          Return to builders
        </Link>
      </main>
    );
  return (
    <main className="container discovery-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/agencies">Builders</Link>
        <span aria-hidden="true">/</span>
        <span>{builder.company ?? builder.name}</span>
      </nav>
      <section className="agency-profile-card">
        <span className="builder-monogram builder-monogram-large" aria-hidden="true">
          {(builder.company ?? builder.name).slice(0, 1).toUpperCase()}
        </span>
        <div>
          <p className="eyebrow">Builder profile</p>
          <h1>{builder.company ?? builder.name}</h1>
          <p>{builder.bio || 'This builder has not added a profile description.'}</p>
          {builder.specializations.length > 0 && (
            <ul className="feature-list">
              {builder.specializations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {builder.phone && (
            <a className="text-link" href={`tel:${builder.phone}`}>
              {builder.phone}
            </a>
          )}
        </div>
      </section>
      <section className="discovery-section" aria-labelledby="agency-listings-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Approved collection</p>
            <h2 id="agency-listings-title">Available homes</h2>
          </div>
        </div>
        <PropertyCards
          properties={properties}
          emptyMessage="This builder has no approved homes available right now."
        />
      </section>
    </main>
  );
}
