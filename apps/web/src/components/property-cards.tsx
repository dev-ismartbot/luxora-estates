import Link from 'next/link';
import type { PropertyCard } from '@luxora/contracts';
import { apiBase } from '../lib/api-config';
import type { DisplayPrice } from '../lib/price';
import { Price } from './currency';
import { FavoriteButton } from './favorites';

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
    <div className="property-grid">
      {properties.map((property) => {
        const price = displayPrice(property);
        return (
          <article className="property-card" key={property.id}>
            <FavoriteButton propertyId={property.id} />
            <Link href={`/property/${property.id}`} className="property-card-link">
              {property.coverMedia ? (
                <img
                  className="property-card-image"
                  src={mediaUrl(property.coverMedia.url)}
                  alt={`${property.title} property`}
                  loading="lazy"
                />
              ) : (
                <div className="property-card-image property-image-placeholder" aria-hidden="true">
                  <span>Luxora Estates</span>
                </div>
              )}
              <div className="property-card-body">
                <p className="eyebrow">{property.propertyType}</p>
                <h3>{property.title}</h3>
                <p className="property-card-location">
                  {property.city}, {property.country}
                </p>
                <p className="property-card-facts">
                  {property.bedrooms} bedrooms <span aria-hidden="true">·</span>{' '}
                  {property.bathrooms} bathrooms
                </p>
                <p className="property-card-price">
                  {price ? <Price price={price} /> : 'Price unavailable'}
                </p>
                {property.builder.company && (
                  <p className="property-card-builder">By {property.builder.company}</p>
                )}
              </div>
            </Link>
          </article>
        );
      })}
    </div>
  );
}
