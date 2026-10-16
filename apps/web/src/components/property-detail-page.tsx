'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PropertyCard, PropertyDetail } from '../lib/discovery';
import { getProperty, searchProperties } from '../lib/discovery';
import { apiBase } from '../lib/api-config';
import { Price } from './currency';
import { displayPrice, PropertyCards } from './property-cards';
import { ErrorState } from './ui';

function resolveMedia(url: string) {
  try {
    return new URL(url, apiBase).toString();
  } catch {
    return url;
  }
}

export function PropertyDetailPage({ id }: { id: string }) {
  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [similar, setSimilar] = useState<PropertyCard[]>([]);
  const [activeMedia, setActiveMedia] = useState(0);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void getProperty(id)
      .then(async (detail) => {
        if (!active) return;
        setProperty(detail);
        setActiveMedia(0);
        setError('');
        setLoadedId(id);
        try {
          const related = await searchProperties({ propertyType: detail.propertyType });
          if (active) setSimilar(related.filter((item) => item.id !== detail.id).slice(0, 3));
        } catch {
          if (active) setSimilar([]);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'This property is unavailable.');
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
        <p role="status">Loading property…</p>
        <div className="detail-skeleton" />
      </main>
    );
  if (error || !property)
    return (
      <main className="container discovery-page">
        <ErrorState title="Property unavailable">
          {error || 'This property is no longer available.'}
        </ErrorState>
        <Link href="/just-for-you" className="text-link">
          Return to properties
        </Link>
      </main>
    );

  const active = property.media[activeMedia];
  const price = displayPrice(property);
  return (
    <main className="container discovery-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/just-for-you">Properties</Link>
        <span aria-hidden="true">/</span>
        <span>
          {property.city}, {property.country}
        </span>
      </nav>
      <section className="property-detail-layout">
        <div className="property-gallery">
          {active ? (
            active.kind === 'video' ? (
              <video
                key={active.id}
                className="property-gallery-main"
                src={resolveMedia(active.url)}
                controls
                preload="metadata"
                aria-label={`Video tour of ${property.title}`}
              />
            ) : (
              <img
                key={active.id}
                className="property-gallery-main"
                src={resolveMedia(active.url)}
                alt={`${property.title} — image ${activeMedia + 1}`}
              />
            )
          ) : (
            <div className="property-gallery-main property-image-placeholder">Luxora Estates</div>
          )}
          {property.media.length > 1 && (
            <div className="gallery-thumbnails" aria-label="Property media">
              {property.media.map((media, index) => (
                <button
                  type="button"
                  key={media.id}
                  className={
                    index === activeMedia ? 'gallery-thumbnail is-active' : 'gallery-thumbnail'
                  }
                  aria-pressed={index === activeMedia}
                  aria-label={`Show ${media.kind} ${index + 1}`}
                  onClick={() => setActiveMedia(index)}
                >
                  {media.kind === 'video' ? (
                    <span aria-hidden="true">▶</span>
                  ) : (
                    <img src={resolveMedia(media.url)} alt="" loading="lazy" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="property-detail-copy">
          <p className="eyebrow">
            {property.propertyType} · {property.listingType}
          </p>
          <h1>{property.title}</h1>
          <p className="property-detail-location">
            {property.street}, {property.city}, {property.country} {property.zip}
          </p>
          <p className="property-detail-price">
            {price ? <Price price={price} /> : 'Price unavailable'}
          </p>
          <div className="property-facts">
            <div>
              <strong>{property.bedrooms}</strong>
              <span>Bedrooms</span>
            </div>
            <div>
              <strong>{property.bathrooms}</strong>
              <span>Bathrooms</span>
            </div>
            <div>
              <strong>{property.propertyType}</strong>
              <span>Home type</span>
            </div>
          </div>
          <section>
            <h2>About this home</h2>
            <p className="property-description">{property.description}</p>
          </section>
          <section>
            <h2>Features and amenities</h2>
            {property.features.length ? (
              <ul className="feature-list">
                {property.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            ) : (
              <p>Feature details have not been provided.</p>
            )}
          </section>
          <Link href={`/agencies/${property.builder.id}`} className="builder-profile-link">
            <span className="builder-monogram" aria-hidden="true">
              {(property.builder.company ?? property.builder.name).slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{property.builder.company ?? property.builder.name}</strong>
              <small>View builder profile</small>
            </span>
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
      <section className="discovery-section" aria-labelledby="similar-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">More to explore</p>
            <h2 id="similar-title">Similar homes</h2>
          </div>
        </div>
        <PropertyCards
          properties={similar}
          emptyMessage="There are no other approved homes of this type yet."
        />
      </section>
    </main>
  );
}
