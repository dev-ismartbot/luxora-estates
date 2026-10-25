import { Suspense } from 'react';
import { NewsletterAction } from '../../../components/newsletter-action';

export default function NewsletterUnsubscribePage() {
  return (
    <Suspense
      fallback={
        <main className="newsletter-action-page" role="status">
          Loading your email preference…
        </main>
      }
    >
      <NewsletterAction kind="unsubscribe" />
    </Suspense>
  );
}
