import Link from 'next/link';
import type { PropertyCard } from '@luxora/contracts';
import { apiBase } from '../lib/api-config';
import type { DisplayPrice } from '../lib/price';
import { Price } from './currency';
import { FavoriteButton } from './favorites';
import { PropertyImage } from './property-image';
import { ArrowUpRight, Bath, BedDouble, ImageOff, MapPin, Play } from 'lucide-react';

export function displayPrice(
  card: Pick<PropertyCard, 'price' | 'legacyPriceText'>,
): DisplayPrice | null {
  if (!card.price)
    return card.legacyPriceText ? { kind: 'legacy', text: card.legacyPriceText } : null;
  switch (card.price.mode) {
    case 'fixed':
    case 'starting':
      return { kind: card.price.mode, currency: card.price.currency, amount: card.price.amount };
    case 'range':
      return {
        kind: 'range',
        currency: card.price.currency,
        minimum: card.price.minimum,
        maximum: card.price.maximum,
      };
    case 'contact':
      return { kind: 'contact', currency: card.price.currency };
  }
}

function mediaUrl(path: string) {
  try {
    return new URL(path, apiBase).toString();
  } catch {
    return path;
  }
}

export function PropertyCards({
  properties,
  emptyMessage = 'No properties match this search yet.',
}: {
  properties: PropertyCard[];
  emptyMessage?: string;
}) {
  if (properties.length === 0) return <p className="empty-state">{emptyMessage}</p>;
  return (
    <div className="listing-card-grid">
      {properties.map((property) => {
        const price = displayPrice(property);
        return (
          <article className="listing-card" key={property.id}>
            <FavoriteButton propertyId={property.id} compact />
            <Link href={`/property/${property.id}`} className="listing-card-link">
              <div className="listing-card-media">
                {property.coverMedia?.kind === 'video' ? (
                  <div className="listing-card-image listing-card-placeholder">
                    <Play size={28} strokeWidth={1.25} aria-hidden="true" />
                    <span>Video tour available</span>
                  </div>
                ) : property.coverMedia ? (
                  <PropertyImage
                    className="listing-card-image"
                    src={mediaUrl(property.coverMedia.url)}
                    alt={property.coverMedia.altText || `${property.title} property`}
                    loading="lazy"
                  />
                ) : (
                  <div className="listing-card-image listing-card-placeholder">
                    <ImageOff size={28} strokeWidth={1.25} aria-hidden="true" />
                    <span>No photo available</span>
                  </div>
                )}
                <span className="listing-card-type">{property.propertyType}</span>
              </div>
              <div className="listing-card-body">
                <p className="listing-card-price">
                  {price ? <Price price={price} approximate /> : 'Price unavailable'}
                </p>
                <h3>{property.title}</h3>
                <p className="listing-card-location">
                  <MapPin size={15} aria-hidden="true" />
                  <span>
                    {property.city}, {property.country}
                  </span>
                </p>
                <div className="listing-card-facts">
                  <span>
                    <BedDouble size={17} aria-hidden="true" />
                    {property.bedrooms} {property.bedrooms === 1 ? 'bed' : 'beds'}
                  </span>
                  <span>
                    <Bath size={17} aria-hidden="true" />
                    {property.bathrooms} {property.bathrooms === 1 ? 'bath' : 'baths'}
                  </span>
                </div>
                <div className="listing-card-footer">
                  <span className="listing-card-builder">
                    Listed by {property.builder.company?.trim() || property.builder.name}
                  </span>
                  <span className="listing-card-view">
                    View property <ArrowUpRight size={16} aria-hidden="true" />
                  </span>
                </div>
              </div>
            </Link>
          </article>
        );
      })}
    </div>
  );
}
