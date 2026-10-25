'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { NewsletterActionResponseSchema } from '@luxora/contracts';
import { apiBase } from '../lib/api-config';
import { Button } from './ui/button';

export function NewsletterAction({ kind }: { kind: 'confirm' | 'unsubscribe' }) {
  const search = useSearchParams();
  const token = search.get('token');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function act() {
    if (!token) {
      setError('This link is incomplete. Request a new subscription email.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(
        kind === 'confirm'
          ? `${apiBase}/newsletter/confirm`
          : `/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`,
        {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: kind === 'confirm' ? JSON.stringify({ token }) : '{}',
          cache: 'no-store',
          signal: AbortSignal.timeout(15_000),
        },
      );
      const body = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          body?.error?.message ?? 'This link could not be completed. It may have expired.',
        );
      const data = NewsletterActionResponseSchema.parse(body.data);
      setMessage(data.message);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'This request could not be completed.');
    } finally {
      setBusy(false);
    }
  }
  const confirming = kind === 'confirm';
  return (
    <main className="newsletter-action-page">
      <p className="eyebrow">LUXORA ESTATES</p>
      <h1>{confirming ? 'Stay thoughtfully informed.' : 'Email preferences'}</h1>
      <p>
        {confirming
          ? 'Confirm your email to receive occasional property and marketplace updates from Luxora.'
          : 'You can stop receiving Luxora property updates at any time.'}
      </p>
      {!message && (
        <Button onClick={() => void act()} disabled={busy || !token}>
          {busy ? 'Please wait…' : confirming ? 'Confirm subscription' : 'Unsubscribe'}
        </Button>
      )}
      {message && (
        <p className="field-hint" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <Link href="/">Return to Luxora</Link>
    </main>
  );
}
