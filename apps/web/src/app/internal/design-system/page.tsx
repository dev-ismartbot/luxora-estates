import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DesignPreview } from '../../../components/design-preview';

export const metadata: Metadata = {
  title: 'Internal component review | Luxora Estates',
  robots: { index: false, follow: false },
};
export default function ComponentPreview() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <DesignPreview />;
}
