'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { PropertyCard, PropertyDetail } from '../lib/discovery';
import { getProperty, searchProperties } from '../lib/discovery';
import { apiBase } from '../lib/api-config';
import { Price } from './currency';
import { displayPrice, PropertyCards } from './property-cards';
import { Dialog, Button, ErrorState } from './ui';
import { FavoriteButton } from './favorites';
import { PropertyImage } from './property-image';
import { EnquiryDialog } from './enquiry-dialog';
import { PublicBuilderAvatar } from './public-builder-avatar';
import {
  ArrowLeft,
  ArrowUpRight,
  Bath,
  BedDouble,
  House,
  Check,
  ChevronLeft,
  ChevronRight,
  ImageOff,
  MapPin,
  Printer,
  Ruler,
  Share2,
} from 'lucide-react';

function resolveMedia(url: string) {
  try {
    return new URL(url, apiBase).toString();
  } catch {
    return url;
  }
}

export function PropertyDetailPage({ id, preview }: { id: string; preview?: PropertyDetail }) {
  const [property, setProperty] = useState<PropertyDetail | null>(preview ?? null);
  const [similar, setSimilar] = useState<PropertyCard[]>([]);
  const [activeMedia, setActiveMedia] = useState(0);
  const [loadedId, setLoadedId] = useState<string | null>(preview ? id : null);
  const [reload, setReload] = useState(0);
  const [relatedStatus, setRelatedStatus] = useState<'loading' | 'ready' | 'error'>(
    preview ? 'ready' : 'loading',
  );
  const [error, setError] = useState('');
  const [shareMessage, setShareMessage] = useState('');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryRequested, setEnquiryRequested] = useState(false);
  const galleryTrigger = useRef<HTMLButtonElement>(null);
  const enquiryTrigger = useRef<HTMLButtonElement>(null);
  const contactCard = useRef<HTMLDivElement>(null);
  const galleryStage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const card = contactCard.current;
    const stage = galleryStage.current;
    if (!card || !stage) return;
    const syncHeight = () => {
      stage.style.setProperty('--contact-card-height', `${card.getBoundingClientRect().height}px`);
    };
    syncHeight();
    const observer = new ResizeObserver(syncHeight);
    observer.observe(card);
    return () => {
      observer.disconnect();
      stage.style.removeProperty('--contact-card-height');
    };
  }, [property?.id, loadedId, error]);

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
    if (preview) return;
    let active = true;
    void getProperty(id)
      .then(async (detail) => {
        if (!active) return;
        setProperty(detail);
        setSimilar([]);
        setRelatedStatus('loading');
        setShareMessage('');
        setGalleryOpen(false);
        setEnquiryOpen(false);
        setActiveMedia(0);
        setError('');
        setLoadedId(id);
        try {
          const related = await searchProperties({ propertyType: detail.propertyType });
          if (active) {
            setSimilar(related.filter((item) => item.id !== detail.id).slice(0, 3));
            setRelatedStatus('ready');
          }
        } catch {
          if (active) {
            setSimilar([]);
            setRelatedStatus('error');
          }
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
  }, [id, preview, reload]);

  if (loadedId !== id)
    return (
      <main className="container discovery-page estate-detail">
        <p role="status">Loading property…</p>
        <div className="estate-detail-skeleton" />
      </main>
    );
  if (error || !property)
    return (
      <main className="container discovery-page estate-detail">
        <ErrorState title="Property unavailable">
          {error || 'This property is no longer available.'}
          <Button
            onClick={() => {
              setLoadedId(null);
              setReload((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </ErrorState>
        <Link href="/just-for-you" className="text-link">
          Return to properties
        </Link>
      </main>
    );

  const active = property.media[activeMedia];
  const price = displayPrice(property);
  const builderName = property.builder.company?.trim() || property.builder.name;
  const approximate = property.specifications?.addressVisibility === 'approximate';
  const address = approximate
    ? `${property.city}, ${property.country} · Approximate location`
    : [property.street, property.city, property.country, property.zip].filter(Boolean).join(', ');
  const area = property.specifications?.areas[0];
  const labels: Record<string, string> = {
    floor: 'Floor',
    totalFloors: 'Total floors',
    parkingSpaces: 'Parking spaces',
    furnishing: 'Furnishing',
    tenure: 'Tenure',
    constructionStatus: 'Construction status',
    possessionDate: 'Possession date',
    yearBuilt: 'Year built',
  };
  const specs = [
    ...(property.specifications?.areas ?? []).map((item) => ({
      label: `${item.basis.replaceAll('_', ' ')} area`,
      value: `${item.amount} ${item.unit}`,
    })),
    ...Object.entries(property.specifications ?? {})
      .filter(([key, value]) => key in labels && value !== undefined)
      .map(([key, value]) => ({ label: labels[key]!, value: String(value).replaceAll('_', ' ') })),
  ];
  function moveMedia(direction: number) {
    if (property && property.media.length > 1)
      setActiveMedia(
        (value) => (value + direction + property.media.length) % property.media.length,
      );
  }
  return (
    <main className="container discovery-page estate-detail">
      <nav className="estate-detail-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/just-for-you">
          <ArrowLeft size={15} aria-hidden="true" /> All properties
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">
          {property.city}, {property.country}
        </span>
      </nav>
      <header className="estate-detail-header">
        <div>
          <p className="estate-detail-kicker">
            {property.propertyType} ·{' '}
            {property.listingType === 'sale' ? 'For sale' : property.listingType}
          </p>
          <h1>{property.title}</h1>
          <p className="estate-detail-address">
            <MapPin size={17} aria-hidden="true" />
            {address}
          </p>
        </div>
        <div className="estate-detail-tools" aria-label="Property actions">
          <FavoriteButton propertyId={property.id} compact />
          <Button onClick={() => void shareProperty(property.title)}>
            <Share2 size={16} aria-hidden="true" />
            Share
          </Button>
          <Button onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            Print
          </Button>
        </div>
      </header>
      {shareMessage && (
        <p className="field-hint" role="status">
          {shareMessage}
        </p>
      )}
      <div className="estate-detail-layout">
        <section className="estate-detail-gallery" aria-label="Property gallery">
          <div
            ref={galleryStage}
            className="estate-detail-stage"
            role="group"
            aria-label="Property media"
            onKeyDown={(event) => {
              if (event.target instanceof HTMLVideoElement) return;
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                moveMedia(event.key === 'ArrowRight' ? 1 : -1);
              }
            }}
          >
            {active ? (
              active.kind === 'video' ? (
                <video
                  key={active.id}
                  className="estate-detail-image"
                  src={resolveMedia(active.url)}
                  controls
                  preload="metadata"
                  aria-label={`Video tour of ${property.title}`}
                />
              ) : (
                <PropertyImage
                  key={active.id}
                  className="estate-detail-image"
                  src={resolveMedia(active.url)}
                  alt={active.altText || `${property.title} — image ${activeMedia + 1}`}
                  loading="eager"
                />
              )
            ) : (
              <div className="estate-detail-image estate-detail-no-photo">
                <ImageOff size={36} strokeWidth={1.25} aria-hidden="true" />
                <span>No photos provided</span>
              </div>
            )}
            {active?.kind === 'image' && (
              <button
                type="button"
                ref={galleryTrigger}
                className="estate-detail-photo-open"
                aria-label="Open full-size photo"
                title="Open full-size photo"
                onClick={() => setGalleryOpen(true)}
              />
            )}
            {property.media.length > 1 && (
              <>
                <Button
                  className="estate-detail-arrow estate-detail-arrow-previous"
                  aria-label="Previous property image or video"
                  onClick={() => moveMedia(-1)}
                >
                  <ChevronLeft size={22} aria-hidden="true" />
                </Button>
                <Button
                  className="estate-detail-arrow estate-detail-arrow-next"
                  aria-label="Next property image or video"
                  onClick={() => moveMedia(1)}
                >
                  <ChevronRight size={22} aria-hidden="true" />
                </Button>
              </>
            )}
            {active?.caption && <p className="estate-detail-image-caption">{active.caption}</p>}
            {active && (
              <span className="sr-only" role="status">
                {activeMedia + 1} of {property.media.length}
              </span>
            )}
          </div>
        </section>
        <aside className="estate-detail-sidebar" aria-label="Price and property contact">
          <div ref={contactCard} className="estate-detail-contact-card">
            <p className="estate-detail-kicker">Asking price</p>
            <p className="estate-detail-price">
              {price ? <Price price={price} approximate /> : 'Price unavailable'}
            </p>
            <p className="estate-detail-note">
              {property.specifications?.verificationStatus === 'verified'
                ? 'Verified listing'
                : 'Owner supplied · Not independently verified'}
              <br />
              Updated{' '}
              {new Date(property.updatedAt).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                timeZone: 'UTC',
              })}
            </p>
            <Link href={`/agencies/${property.builder.id}`} className="estate-detail-builder">
              <PublicBuilderAvatar builder={property.builder} />
              <span>
                <small>Listed by</small>
                <strong>{builderName}</strong>
                <span>
                  View profile <ArrowUpRight size={14} aria-hidden="true" />
                </span>
              </span>
            </Link>
            <Button
              ref={enquiryTrigger}
              variant={enquiryRequested ? 'secondary' : 'primary'}
              disabled={enquiryRequested}
              onClick={() => setEnquiryOpen(true)}
            >
              {enquiryRequested ? (
                <>
                  <Check size={16} aria-hidden="true" /> Requested
                </>
              ) : (
                'Request a viewing'
              )}
            </Button>
            {property.builder.phone && (
              <Button onClick={() => contactOnWhatsApp(property.builder.phone!, property.title)}>
                Contact on WhatsApp
              </Button>
            )}
            <p className="estate-detail-note">
              Send your preferred date. The listing contact will need to confirm availability.
            </p>
            {property.specifications?.sourceUrl && (
              <a
                className="text-link"
                href={property.specifications.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                View listing source <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            )}
          </div>
        </aside>
        <div className="estate-detail-content">
          <dl className="estate-detail-facts">
            <div>
              <BedDouble size={21} aria-hidden="true" />
              <dt>Bedrooms</dt>
              <dd>{property.bedrooms}</dd>
            </div>
            <div>
              <Bath size={21} aria-hidden="true" />
              <dt>Bathrooms</dt>
              <dd>{property.bathrooms}</dd>
            </div>
            {area ? (
              <div>
                <Ruler size={21} aria-hidden="true" />
                <dt>{area.basis.replaceAll('_', ' ')} area</dt>
                <dd>
                  {area.amount} <small>{area.unit}</small>
                </dd>
              </div>
            ) : (
              <div>
                <House size={21} aria-hidden="true" />
                <dt>Property type</dt>
                <dd>{property.propertyType}</dd>
              </div>
            )}
          </dl>
          <section className="estate-detail-section">
            <h2>About this property</h2>
            <p className="estate-detail-description">{property.description}</p>
          </section>
          <section className="estate-detail-section">
            <h2>Features & amenities</h2>
            {property.features.length ? (
              <ul className="estate-detail-amenities">
                {property.features.map((feature) => (
                  <li key={feature}>
                    <Check size={16} aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Feature details have not been provided.</p>
            )}
          </section>
          {specs.length > 0 && (
            <section className="estate-detail-section">
              <h2>Property specifications</h2>
              <dl className="estate-detail-specifications">
                {specs.map((item, index) => (
                  <div key={`${item.label}-${index}`}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="estate-detail-note">
                Information supplied by the listing owner. Confirm measurements and legal details
                before purchase.
              </p>
            </section>
          )}
          <section className="estate-detail-section">
            <h2>Location</h2>
            <p className="estate-detail-address">
              <MapPin size={18} aria-hidden="true" />
              {address}
            </p>
            {approximate && (
              <p className="estate-detail-note">The owner can share the exact address.</p>
            )}
            {property.latitude !== null && property.longitude !== null && (
              <a
                href={`https://www.openstreetmap.org/?mlat=${property.latitude}&mlon=${property.longitude}#map=14/${property.latitude}/${property.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link"
              >
                View on map <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            )}
          </section>
        </div>
      </div>
      <Dialog
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        title={property.title}
        className="gallery-lightbox estate-detail-lightbox"
        initialFocus="[data-gallery-content]"
        restoreFocus={() => galleryTrigger.current?.focus()}
      >
        <div
          data-gallery-content
          tabIndex={0}
          role="group"
          aria-label="Property gallery. Use left and right arrow keys to browse."
          onKeyDown={(event) => {
            if (event.target instanceof HTMLVideoElement) return;
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault();
              moveMedia(event.key === 'ArrowRight' ? 1 : -1);
            }
          }}
        >
          {active &&
            (active.kind === 'video' ? (
              <video
                key={active.id}
                src={resolveMedia(active.url)}
                controls
                aria-label={active.altText || 'Property video'}
              />
            ) : (
              <PropertyImage
                className="lightbox-image"
                src={resolveMedia(active.url)}
                alt={active.altText || property.title}
              />
            ))}
          {active?.caption && <p>{active.caption}</p>}
          <div className="pagination" aria-label="Gallery navigation">
            <Button disabled={property.media.length < 2} onClick={() => moveMedia(-1)}>
              Previous
            </Button>
            <span role="status">
              {activeMedia + 1} of {property.media.length}
            </span>
            <Button disabled={property.media.length < 2} onClick={() => moveMedia(1)}>
              Next
            </Button>
          </div>
        </div>
      </Dialog>
      <EnquiryDialog
        key={property.id}
        property={property}
        open={enquiryOpen}
        onClose={() => setEnquiryOpen(false)}
        onSuccess={() => setEnquiryRequested(true)}
        restoreFocus={() => enquiryTrigger.current?.focus()}
      />
      <section className="estate-detail-related" aria-labelledby="similar-title">
        <p className="estate-detail-kicker">More to explore</p>
        <h2 id="similar-title">Similar properties</h2>
        {relatedStatus === 'loading' ? (
          <p role="status">Loading similar properties…</p>
        ) : relatedStatus === 'error' ? (
          <p className="muted">Similar properties could not be loaded right now.</p>
        ) : (
          <PropertyCards
            properties={similar}
            emptyMessage="There are no other approved properties of this type yet."
          />
        )}
      </section>
    </main>
  );
}
