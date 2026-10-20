'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccountBar } from './auth-provider';
import { CurrencySelect } from './currency';
import { Button, Drawer } from './ui';
import { NewsletterForm } from './newsletter-form';
import { FloatingAdvisor } from './chat-advisor';

// Activate destinations when their numbered feature step supplies the page.
const publicItems = [
  { label: 'Home', href: '/', ready: true },
  { label: 'Properties', href: '/just-for-you', ready: true },
  { label: 'Agencies', href: '/agencies', ready: true },
  { label: 'Advisor', href: '/chat', ready: true },
];
type NavItem = { label: string; href: string; ready: boolean };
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
  const [menu, setMenu] = useState(false);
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
            <NavItems items={publicItems} />
          </nav>
          <div className="header-actions">
            <CurrencySelect />
            <div className="desktop-account">
              <AccountBar />
            </div>
            <Button
              className="mobile-menu-button"
              variant="quiet"
              onClick={() => setMenu(true)}
              aria-haspopup="dialog"
              aria-expanded={menu}
            >
              Menu <span aria-hidden="true">☰</span>
            </Button>
          </div>
        </div>
      </header>
      <Drawer open={menu} onClose={() => setMenu(false)} title="Explore Luxora">
        <nav className="mobile-nav" aria-label="Mobile main">
          <NavItems items={publicItems} onNavigate={() => setMenu(false)} />
        </nav>
        <AccountBar onNavigate={() => setMenu(false)} />
      </Drawer>
      <div id="main-content" tabIndex={-1} className="main-content">
        {children}
      </div>
      <footer className="site-footer container">
        <section className="footer-newsletter" aria-labelledby="footer-newsletter-title">
          <h2 id="footer-newsletter-title">Stay connected</h2>
          <NewsletterForm compact />
        </section>
        <div className="footer-top">
          <div>
            <Link href="/" className="footer-brand">
              LUXORA ESTATES
            </Link>
            <p>A considered place to live.</p>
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
        </div>
      </footer>
      <FloatingAdvisor />
    </>
  );
}
const accountItems: NavItem[] = [
  { label: 'Overview', href: '/profile', ready: true },
  { label: 'Submit a property', href: '/sell', ready: true },
  { label: 'Plans', href: '/subscription', ready: true },
];
const adminItems: NavItem[] = [
  { label: 'Overview', href: '/admin', ready: true },
  { label: 'Properties', href: '/admin/properties', ready: true },
  { label: 'Users', href: '/admin/users', ready: true },
  { label: 'Settings', href: '/admin/settings', ready: true },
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
  return (
    <div className="workspace container">
      <aside className="workspace-sidebar">
        <p className="eyebrow">{kind === 'admin' ? 'Administration' : 'Your account'}</p>
        <nav
          className="workspace-desktop-nav"
          aria-label={kind === 'admin' ? 'Administration' : 'Account workspace'}
        >
          <NavItems items={kind === 'admin' ? adminItems : accountItems} />
        </nav>
        <details className="workspace-mobile-nav">
          <summary>Workspace navigation</summary>
          <nav aria-label={kind === 'admin' ? 'Mobile administration' : 'Mobile account workspace'}>
            <NavItems items={kind === 'admin' ? adminItems : accountItems} />
          </nav>
        </details>
      </aside>
      <Content className="workspace-content">
        <p className="eyebrow">Luxora Estates</p>
        <Heading className="page-title">{title}</Heading>
        {children}
      </Content>
    </div>
  );
}
