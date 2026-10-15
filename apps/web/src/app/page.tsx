import Link from 'next/link';
import { StaticHero } from '../components/static-hero';

export default function Home() {
  return (
    <main>
      <section className="hero container">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-line" />A new perspective
          </p>
          <h1>
            Space for
            <br />a considered
            <br />
            <span>way of life.</span>
          </h1>
          <p className="hero-description">
            Exceptional homes begin with a different perspective. Discover a place that feels
            entirely your own.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/signup">
              Create an account <span aria-hidden="true">↗</span>
            </Link>
            <Link className="text-link" href="/login">
              Sign in <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
        <StaticHero />
      </section>
      <section className="brand-note container" aria-labelledby="brand-note-title">
        <p className="eyebrow">THE LUXORA PERSPECTIVE</p>
        <h2 id="brand-note-title">
          Good architecture.
          <br />A better sense of home.
        </h2>
        <p>
          Spaces shaped by light, proportion and the way you live. A considered approach to finding
          your next address.
        </p>
      </section>
    </main>
  );
}
