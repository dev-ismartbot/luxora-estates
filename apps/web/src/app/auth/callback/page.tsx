import type { Metadata } from 'next';
import { OAuthCallback } from '../../../components/oauth-callback';
export const metadata: Metadata = {
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};
export default function CallbackPage() {
  return <OAuthCallback />;
}
