import type { Metadata } from 'next';
import { LegalContent } from '../../components/legal-content';

export const metadata: Metadata = {
  title: 'Privacy information',
  description: 'Draft privacy information awaiting approved legal and operator details.',
};

export default function PrivacyPage() {
  return <LegalContent />;
}
