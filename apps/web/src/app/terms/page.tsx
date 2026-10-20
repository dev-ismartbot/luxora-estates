import type { Metadata } from 'next';
import { LegalContent } from '../../components/legal-content';

export const metadata: Metadata = {
  title: 'Terms and privacy',
  description: 'Draft terms and privacy sections awaiting approved legal and operator details.',
};

export default function TermsPage() {
  return <LegalContent />;
}
