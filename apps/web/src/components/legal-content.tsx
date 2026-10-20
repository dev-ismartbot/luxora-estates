import Link from 'next/link';
export function LegalContent() {
  return (
    <main className="container legal-page">
      <p className="eyebrow">Luxora Estates · Legal information</p>
      <h1 className="page-title">Terms and privacy</h1>
      <aside className="card legal-draft-notice" role="note">
        <strong>Draft for review — not approved for publication.</strong>
        <p>
          The project does not yet have approved legal copy, jurisdiction, operating-company contact
          details, or a data-retention schedule. This page records the sections that need those
          confirmed facts; it is not a substitute for the final terms or privacy notice.
        </p>
      </aside>
      <nav aria-label="Legal sections" className="legal-section-links">
        <a href="#terms">Terms of use</a>
        <a href="#privacy">Privacy information</a>
      </nav>
      <section id="terms" className="legal-section">
        <h2>Terms of use</h2>
        <p>
          Before launch, the service owner must publish the approved terms governing account use,
          property information, inquiries, the advisor, paid plans, payment disputes, and the
          applicable jurisdiction. No agreement is presented here as approved or binding.
        </p>
      </section>
      <section id="privacy" className="legal-section">
        <h2>Privacy information</h2>
        <p>
          The final notice must explain the data the service handles, its purposes and recipients,
          account and payment record retention, user rights, and how to contact the responsible
          operator. The retention periods and approved contact details remain unprovided.
        </p>
      </section>
      <p className="legal-footer-link">
        <Link href="/">Return to Luxora Estates</Link>
      </p>
    </main>
  );
}
