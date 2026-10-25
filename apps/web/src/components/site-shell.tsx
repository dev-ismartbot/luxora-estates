'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ProfileSchema } from '@luxora/contracts';
import { AccountBar, apiBase, auth, useAuth } from './auth-provider';
import { CurrencySelect } from './currency';
import { Button } from './ui/button';
import { Menu as MenuIcon } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './ui/sheet';
import { NewsletterForm } from './newsletter-form';
import { FloatingAdvisor } from './chat-advisor';

// Activate destinations when their numbered feature step supplies the page.
const publicItems = [
  { label: 'Home', href: '/', ready: true },
  { label: 'Properties', href: '/just-for-you', ready: true },
  { label: 'Agencies', href: '/agencies', ready: true },
  { label: 'Advisor', href: '/chat', ready: true },
];
const headerItems = publicItems.filter((item) =>
  ['/', '/just-for-you', '/agencies'].includes(item.href),
);
const submitPropertyItem = {
  label: 'Submit a property',
  href: '/sell',
  ready: true,
  action: true,
};
type NavItem = { label: string; href: string; ready: boolean; action?: boolean };
const subscribeHydration = () => () => undefined;
const getClientHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;
function NavItems({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  return (
    <>
      {items.map((item) =>
        item.ready ? (
          <Link
            key={item.href}
            href={item.href}
            className={item.action ? 'header-submit-link' : undefined}
            aria-current={hydrated && pathname === item.href ? 'page' : undefined}
            onClick={onNavigate}
          >
            {item.label}
          </Link>
        ) : (
          <span key={item.href} aria-disabled="true" title="Available in a later project step">
            {item.label}
            <span className="sr-only"> — coming later</span>
          </span>
        ),
      )}
    </>
  );
}
export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const [avatar, setAvatar] = useState<{ ownerId: string; url: string | null } | null>(null);
  const { session, ready } = useAuth();
  const accountFlow = [
    '/login',
    '/signup',
    '/auth/callback',
    '/forgot-password',
    '/reset-password',
    '/request-verification',
    '/verify-email',
  ].some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const administration =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    (pathname === '/profile' && ['admin', 'builder'].includes(session?.user.role ?? '')) ||
    (session?.user.role === 'builder' &&
      ['/inventory', '/subscription', '/sell', '/requests'].some((route) => pathname === route)) ||
    (session?.user.role === 'builder' && pathname.startsWith('/edit-property/'));
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1100px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setMenu(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);
  const avatarUrl = session && avatar?.ownerId === session.user.id ? avatar.url : null;
  const canSubmitProperty = ready && session?.user.role === 'builder';
  const desktopItems = canSubmitProperty ? [...headerItems, submitPropertyItem] : headerItems;
  const mobileItems = canSubmitProperty ? [...publicItems, submitPropertyItem] : publicItems;

  useEffect(() => {
    if (!ready || !session) return;
    let active = true;
    void auth
      .request('/users/profile')
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error('Profile photo could not be loaded.');
        const profile = ProfileSchema.parse(body.data);
        return profile.id === session.user.id && profile.photoUrl
          ? new URL(profile.photoUrl, `${apiBase}/`).toString()
          : null;
      })
      .then((url) => active && setAvatar({ ownerId: session.user.id, url }))
      .catch(() => active && setAvatar({ ownerId: session.user.id, url: null }));
    return () => {
      active = false;
    };
  }, [ready, session]);
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link href="/" className="wordmark" aria-label="Luxora Estates home">
            <span className="brand-symbol" aria-hidden="true">
              L
            </span>
            <span>
              LUXORA<span className="brand-subtitle">ESTATES</span>
            </span>
          </Link>
          <nav className="desktop-nav" aria-label="Main">
            <NavItems items={desktopItems} />
          </nav>
          <div className="header-actions">
            <div className="header-currency">
              <CurrencySelect menu />
            </div>
            <div className="desktop-account">
              <AccountBar compact avatarUrl={avatarUrl} />
            </div>
            <Sheet open={menu} onOpenChange={setMenu}>
              <SheetTrigger asChild>
                <Button className="mobile-menu-button" variant="ghost" aria-label="Open menu">
                  <MenuIcon aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent className="luxora-mobile-sheet" side="right">
                <SheetHeader>
                  <SheetTitle>Explore Luxora</SheetTitle>
                  <SheetDescription className="sr-only">
                    Main navigation and account links
                  </SheetDescription>
                </SheetHeader>
                <nav className="mobile-nav" aria-label="Mobile main">
                  <NavItems items={mobileItems} onNavigate={() => setMenu(false)} />
                </nav>
                <div className="mobile-currency">
                  <span>Display currency</span>
                  <CurrencySelect menu />
                </div>
                <AccountBar onNavigate={() => setMenu(false)} />
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
      <div id="main-content" tabIndex={-1} className="main-content">
        {children}
      </div>
      {!administration && !accountFlow && (
        <footer className="site-footer container">
          {pathname !== '/' && (
            <section className="footer-newsletter" aria-labelledby="footer-newsletter-title">
              <h2 id="footer-newsletter-title">Stay connected</h2>
              <p>Register your interest in future marketplace updates.</p>
              <NewsletterForm compact />
            </section>
          )}
          <div className="footer-top">
            <div>
              <Link href="/" className="footer-brand">
                LUXORA ESTATES
              </Link>
              <p>Exceptional properties. Thoughtfully found.</p>
            </div>
            <nav aria-label="Footer">
              <NavItems items={publicItems} />
            </nav>
          </div>
          <div className="footer-bottom">
            <span>Architecture. Space. Possibility.</span>
            <div className="footer-legal">
              <Link href="/terms">Terms</Link>
              <Link href="/privacy">Privacy</Link>
            </div>
            <span>© {new Date().getFullYear()} Luxora Estates</span>
            <span>
              Location data:{' '}
              <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">
                GeoNames
              </a>{' '}
              ·{' '}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                CC BY 4.0
              </a>
            </span>
          </div>
        </footer>
      )}
      {accountFlow && (
        <footer className="account-flow-footer container">
          <span>© {new Date().getFullYear()} Luxora Estates</span>
          <nav aria-label="Account legal links">
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
          </nav>
        </footer>
      )}
      {!administration && !accountFlow && <FloatingAdvisor />}
    </>
  );
}
const accountItems: NavItem[] = [
  { label: 'Overview', href: '/profile', ready: true },
  { label: 'Submit a property', href: '/sell', ready: true },
  { label: 'Organizations & inventory', href: '/inventory', ready: true },
  { label: 'Viewing requests', href: '/requests', ready: true },
  { label: 'Plans', href: '/subscription', ready: true },
];
const adminItems: NavItem[] = [
  { label: 'Overview', href: '/admin', ready: true },
  { label: 'Properties', href: '/admin/properties', ready: true },
  { label: 'Users', href: '/admin/users', ready: true },
  { label: 'Newsletter', href: '/admin/newsletter', ready: true },
  { label: 'Settings', href: '/admin/settings', ready: true },
  { label: 'Security', href: '/admin/security', ready: true },
  { label: 'My profile', href: '/profile', ready: true },
];
export function WorkspaceShell({
  kind,
  title,
  children,
  embedded = false,
}: {
  kind: 'account' | 'admin';
  title: string;
  children: ReactNode;
  embedded?: boolean;
}) {
  const Content = embedded ? 'section' : 'main';
  const Heading = embedded ? 'h3' : 'h1';
  const { session } = useAuth();
  const workspaceItems =
    kind === 'admin'
      ? adminItems
      : accountItems.filter(
          (item) =>
            !['/sell', '/inventory', '/requests'].includes(item.href) ||
            session?.user.role === 'builder',
        );
  return (
    <div
      className={`workspace container${kind === 'admin' ? ' administration-workspace' : session?.user.role === 'builder' ? ' builder-workspace' : ''}`}
    >
      <aside className="workspace-sidebar">
        <p className="eyebrow">{kind === 'admin' ? 'Administration' : 'Your account'}</p>
        <nav
          className="workspace-desktop-nav"
          aria-label={kind === 'admin' ? 'Administration' : 'Account workspace'}
        >
          <NavItems items={workspaceItems} />
        </nav>
        <details className="workspace-mobile-nav">
          <summary>Workspace navigation</summary>
          <nav aria-label={kind === 'admin' ? 'Mobile administration' : 'Mobile account workspace'}>
            <NavItems items={workspaceItems} />
          </nav>
        </details>
      </aside>
      <Content className="workspace-content">
        <p className="eyebrow">{kind === 'admin' ? 'Administration' : 'Luxora Estates'}</p>
        <Heading className="page-title">{title}</Heading>
        {children}
      </Content>
    </div>
  );
}
