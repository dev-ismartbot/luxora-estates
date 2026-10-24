import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './chat.css';
import './ui-consistency.css';
import { AuthProvider } from '../components/auth-provider';
import { SiteShell } from '../components/site-shell';
import { ToastProvider } from '../components/ui';
import { ExchangeRateProvider } from '../components/exchange-rate-provider';
import { FavoritesProvider } from '../components/favorites';
import { ChatProvider } from '../components/chat-provider';

const geist = localFont({
  src: '../fonts/Geist.ttf',
  variable: '--font-geist',
  weight: '400 600',
  display: 'swap',
});
const space = localFont({
  src: '../fonts/SpaceGrotesk.ttf',
  variable: '--font-space',
  weight: '500 600',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Luxora Estates', template: '%s | Luxora Estates' },
  description: 'Discover exceptional properties for your next chapter.',
  keywords: ['luxury properties', 'property listings', 'real estate', 'property advisor'],
  openGraph: {
    type: 'website',
    siteName: 'Luxora Estates',
    title: 'Luxora Estates',
    description: 'Discover exceptional properties for your next chapter.',
  },
  twitter: {
    card: 'summary',
    title: 'Luxora Estates',
    description: 'Discover exceptional properties for your next chapter.',
  },
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${space.variable}`}>
      <body>
        <AuthProvider>
          <ExchangeRateProvider>
            <FavoritesProvider>
              <ToastProvider>
                <ChatProvider>
                  <SiteShell>{children}</SiteShell>
                </ChatProvider>
              </ToastProvider>
            </FavoritesProvider>
          </ExchangeRateProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
