'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PropertyCard, PropertyDetail } from '../lib/discovery';
import { getProperty, searchProperties } from '../lib/discovery';
import { apiBase } from '../lib/api-config';
import { Price } from './currency';
import { displayPrice, PropertyCards } from './property-cards';
import { Dialog, Button, ErrorState } from './ui';
import { FavoriteButton } from './favorites';
import { EnquiryDialog } from './enquiry-dialog';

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
  const [shareMessage, setShareMessage] = useState('');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  async function shareProperty(title: string) {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    try {
      if (navigator.share) {
        await navigator.share({
          title,
          text: `Explore ${title} on Luxora Estates`,
          url: url.toString(),
        });
        setShareMessage('');
        return;
      }
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
    }
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url.toString());
      else {
        const input = document.createElement('textarea');
        input.value = url.toString();
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.append(input);
        input.select();
        const copied = document.execCommand('copy');
        input.remove();
        if (!copied) throw new Error('Copy unavailable');
      }
      setShareMessage('Property link copied.');
    } catch {
      setShareMessage(
        'Sharing is unavailable in this browser. Copy the property URL from the address bar.',
      );
    }
  }

  function contactOnWhatsApp(phone: string, title: string) {
    const propertyUrl = new URL(window.location.href);
    propertyUrl.search = '';
    propertyUrl.hash = '';
    const message = `I am interested in ${title}: ${propertyUrl.toString()}`;
    const url = `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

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
                alt={active.altText || `${property.title} — image ${activeMedia + 1}`}
              />
            )
          ) : (
            <div className="property-gallery-main property-image-placeholder">Luxora Estates</div>
          )}
          {active && <Button onClick={() => setGalleryOpen(true)}>View full gallery</Button>}
          {active?.caption && <p>{active.caption}</p>}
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
          <p className="field-hint">
            Updated {new Date(property.updatedAt).toLocaleDateString()} ·{' '}
            {property.specifications?.verificationStatus === 'verified'
              ? 'Verified listing'
              : 'Owner supplied · Not independently verified'}
          </p>
          {property.specifications?.sourceUrl && (
            <a
              className="text-link"
              href={property.specifications.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              View source ↗
            </a>
          )}
          <p className="property-detail-location">
            {property.street}, {property.city}, {property.country} {property.zip}
          </p>
          <p className="property-detail-price">
            {price ? <Price price={price} /> : 'Price unavailable'}
          </p>
          <div className="property-detail-actions" aria-label="Property actions">
            <FavoriteButton propertyId={property.id} />
            <button
              type="button"
              className="button button-primary"
              onClick={() => setEnquiryOpen(true)}
            >
              Request a viewing
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => void shareProperty(property.title)}
            >
              Share
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => window.print()}
            >
              Print Brief
            </button>
            {property.builder.phone ? (
              <button
                type="button"
                className="button button-primary"
                onClick={() => contactOnWhatsApp(property.builder.phone!, property.title)}
              >
                Contact on WhatsApp
              </button>
            ) : (
              <span className="muted">WhatsApp contact unavailable</span>
            )}
          </div>
          {shareMessage && (
            <p role="status" className="field-hint">
              {shareMessage}
            </p>
          )}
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
      <Dialog
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        title={property.title}
        className="gallery-lightbox"
      >
        <div
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight')
              setActiveMedia((value) => (value + 1) % property.media.length);
            if (event.key === 'ArrowLeft')
              setActiveMedia(
                (value) => (value - 1 + property.media.length) % property.media.length,
              );
          }}
        >
          {active &&
            (active.kind === 'video' ? (
              <video
                src={resolveMedia(active.url)}
                controls
                aria-label={active.altText || 'Property video'}
              />
            ) : (
              <img src={resolveMedia(active.url)} alt={active.altText || property.title} />
            ))}
          <p>{active?.caption}</p>
          <div className="pagination">
            <Button
              onClick={() =>
                setActiveMedia(
                  (value) => (value - 1 + property.media.length) % property.media.length,
                )
              }
            >
              Previous
            </Button>
            <span>
              {activeMedia + 1} / {property.media.length}
            </span>
            <Button onClick={() => setActiveMedia((value) => (value + 1) % property.media.length)}>
              Next
            </Button>
          </div>
        </div>
      </Dialog>
      {property.specifications && (
        <section className="discovery-section">
          <h2>Property specifications</h2>
          <dl className="specification-grid">
            {property.specifications.areas.map((area, index) => (
              <div key={index}>
                <dt>{area.basis.replaceAll('_', ' ')} area</dt>
                <dd>
                  {area.amount} {area.unit}
                </dd>
              </div>
            ))}
            {Object.entries(property.specifications)
              .filter(
                ([key, value]) =>
                  ![
                    'areas',
                    'sourceUrl',
                    'sourceReference',
                    'verifiedAt',
                    'verificationStatus',
                    'addressVisibility',
                  ].includes(key) && value !== undefined,
              )
              .map(([key, value]) => (
                <div key={key}>
                  <dt>{key.replace(/([A-Z])/g, ' $1')}</dt>
                  <dd>{String(value).replaceAll('_', ' ')}</dd>
                </div>
              ))}
          </dl>
          <p className="field-hint">
            Information supplied by the listing owner. Confirm measurements and legal details before
            purchase.
          </p>
        </section>
      )}
      {property.latitude !== null && property.longitude !== null && (
        <section className="discovery-section">
          <h2>Location</h2>
          <p>
            {property.specifications?.addressVisibility === 'approximate'
              ? 'Approximate area. The owner can share the exact address.'
              : property.street}
          </p>
          <a
            href={`https://www.openstreetmap.org/?mlat=${property.latitude}&mlon=${property.longitude}#map=14/${property.latitude}/${property.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-link"
          >
            View on map →
          </a>
        </section>
      )}
      <EnquiryDialog property={property} open={enquiryOpen} onClose={() => setEnquiryOpen(false)} />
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
