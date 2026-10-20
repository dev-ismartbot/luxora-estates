import Link from 'next/link';
export function NotFoundContent() {
  return (
    <main className="container not-found-page">
      <p className="eyebrow">404 · Page not found</p>
      <h1 className="page-title">This address has no home here.</h1>
      <p className="muted">The page may have moved or the address may be incomplete.</p>
      <Link className="button button-primary" href="/">
        Return home
      </Link>
    </main>
  );
}
