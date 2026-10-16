import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { AuthProvider } from '../components/auth-provider';
import { SiteShell } from '../components/site-shell';
import { ToastProvider } from '../components/ui';
import { ExchangeRateProvider } from '../components/exchange-rate-provider';
import { FavoritesProvider } from '../components/favorites';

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
  title: 'Luxora Estates',
  description: 'A considered place to find your next home.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${space.variable}`}>
      <body>
        <AuthProvider>
          <ExchangeRateProvider>
            <FavoritesProvider>
              <ToastProvider>
                <SiteShell>{children}</SiteShell>
              </ToastProvider>
            </FavoritesProvider>
          </ExchangeRateProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
