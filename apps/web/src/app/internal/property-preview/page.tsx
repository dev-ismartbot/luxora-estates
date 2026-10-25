import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import type { PropertyDetail } from '@luxora/contracts';
import { PropertyDetailPage } from '../../../components/property-detail-page';

export const metadata: Metadata = {
  title: 'Property detail design preview',
  robots: { index: false, follow: false },
};

const property: PropertyDetail = {
  id: '00000000-0000-4000-8000-000000000101',
  title: '[DESIGN EXAMPLE] Courtyard residence',
  description:
    'Fictional property used only to review the page design. The images are illustrative architectural artwork, not photographs of an available property. No listing or record is created.\n\nThis example demonstrates how a longer description, amenities and specifications are presented alongside the viewing contact panel.',
  propertyType: 'Villa',
  listingType: 'sale',
  street: 'Example location',
  city: 'Bengaluru',
  country: 'India',
  zip: '',
  latitude: null,
  longitude: null,
  bedrooms: 4,
  bathrooms: 3,
  features: ['Garden', 'Pool', 'Private terrace', 'Covered parking'],
  price: { mode: 'fixed', currency: 'INR', amount: '24500000' },
  legacyPriceText: null,
  media: [
    {
      id: '00000000-0000-4000-8000-000000000111',
      url: 'http://127.0.0.1:3000/luxora-editorial-hero.webp',
      kind: 'image',
      displayOrder: 0,
      altText: 'Illustrative architectural artwork',
      caption: 'Illustrative artwork for this fictional design preview.',
    },
    {
      id: '00000000-0000-4000-8000-000000000112',
      url: 'http://127.0.0.1:3000/design-fixture-missing-photo.webp',
      kind: 'image',
      displayOrder: 1,
      altText: 'Unavailable image example',
      caption: 'Image failure example.',
    },
  ],
  builder: {
    id: '00000000-0000-4000-8000-000000000121',
    name: 'Example builder',
    company: 'Example Estates',
    phone: null,
    photoUrl: null,
    bio: null,
    specializations: [],
    createdAt: '2026-01-01T00:00:00Z',
  },
  specifications: {
    areas: [{ amount: '2400', unit: 'sqft', basis: 'carpet' }],
    parkingSpaces: 2,
    furnishing: 'unfurnished',
    constructionStatus: 'ready',
    tenure: 'freehold',
    addressVisibility: 'approximate',
    verificationStatus: 'unverified',
  },
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-10-24T00:00:00Z',
};

export default function PropertyPreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <PropertyDetailPage id={property.id} preview={property} />;
}
