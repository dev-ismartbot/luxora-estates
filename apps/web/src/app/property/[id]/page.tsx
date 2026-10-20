import type { Metadata } from 'next';
import { PropertyDetailSchema } from '@luxora/contracts';
import { apiBase } from '../../../lib/api-config';
import { PropertyDetailPage } from '../../../components/property-detail-page';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const response = await fetch(`${apiBase}/properties/${encodeURIComponent(id)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) return { title: 'Property details' };
    const body: unknown = await response.json();
    const data = body && typeof body === 'object' && 'data' in body ? body.data : undefined;
    const property = PropertyDetailSchema.parse(data);
    const description = property.description.slice(0, 160);
    return {
      title: property.title,
      description,
      openGraph: { type: 'article', title: property.title, description },
    };
  } catch {
    return { title: 'Property details' };
  }
}

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PropertyDetailPage id={id} />;
}
