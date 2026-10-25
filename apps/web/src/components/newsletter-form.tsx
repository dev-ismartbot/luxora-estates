'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { submissionKey, submitPublicForm } from '../lib/public-forms';

export function NewsletterForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const key = useRef<{ fingerprint: string; key: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess(false);
    const input = { email };
    key.current = submissionKey(key.current, input);
    setPending(true);
    try {
      await submitPublicForm('newsletter/subscriptions', input, key.current.key);
      setSuccess(true);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Your subscription could not be saved. Try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className={compact ? 'newsletter-form newsletter-form-compact' : 'newsletter-form'}
      onSubmit={submit}
    >
      <div className="newsletter-field">
        <Label htmlFor={compact ? 'footer-email' : 'home-email'}>Email address</Label>
        <Input
          id={compact ? 'footer-email' : 'home-email'}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={pending}
        />
      </div>
      <Button className="button button-primary" type="submit" disabled={pending}>
        {pending ? 'Subscribing…' : 'Subscribe'}
      </Button>
      <p className="newsletter-privacy">
        Confirm by email to receive occasional property updates.{' '}
        <Link href="/privacy">Privacy policy</Link>
      </p>
      {error && (
        <p className="field-error newsletter-message" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="field-hint newsletter-message" role="status">
          If this address needs confirmation, check your inbox for a Luxora email. The link expires
          in 24 hours.
        </p>
      )}
    </form>
  );
}
