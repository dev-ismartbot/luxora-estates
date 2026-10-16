'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Button, Input } from './ui';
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
      <Input
        label="Email address"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={pending}
      />
      <Button variant="primary" type="submit" loading={pending}>
        Subscribe
      </Button>
      {error && (
        <p className="field-error newsletter-message" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="field-hint newsletter-message" role="status">
          Thank you. Your subscription is recorded.
        </p>
      )}
    </form>
  );
}
