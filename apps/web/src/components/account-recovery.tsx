'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { authBase } from './auth-provider';
import { Button, Input } from './ui';
export function AccountRecovery({
  mode,
}: {
  mode: 'forgot' | 'reset' | 'request-verification' | 'verify';
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const values = new FormData(event.currentTarget);
    try {
      const csrfResponse = await fetch(`${authBase}/csrf`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const csrf = await csrfResponse.json();
      if (!csrfResponse.ok) throw new Error('Account service is unavailable.');
      const token = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
      const path =
        mode === 'forgot'
          ? 'password/forgot'
          : mode === 'reset'
            ? 'password/reset'
            : mode === 'verify'
              ? 'email/verify'
              : 'email/request';
      const input =
        mode === 'forgot' || mode === 'request-verification'
          ? { email: values.get('email') }
          : mode === 'reset'
            ? { token, password: values.get('password') }
            : { token };
      const response = await fetch(`${authBase}/${path}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf.data.csrfToken },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(20000),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          body.error?.message ?? 'The link is invalid or expired. Request a new one.',
        );
      if (mode === 'reset' || mode === 'verify') {
        window.history.replaceState(null, '', window.location.pathname);
        setMessage(
          mode === 'reset' ? 'Password updated. Sign in again on your devices.' : 'Email verified.',
        );
      } else
        setMessage(
          'If this address is eligible, an email will arrive shortly. Check your inbox and spam folder.',
        );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="container auth-panel">
      <p className="eyebrow">Account security</p>
      <h1>
        {mode === 'forgot'
          ? 'Reset your password'
          : mode === 'reset'
            ? 'Choose a new password'
            : 'Verify your email'}
      </h1>
      <p className="muted">
        {mode === 'forgot'
          ? 'Enter your account email to request a reset link.'
          : mode === 'reset'
            ? 'Choose a secure password for your account.'
            : mode === 'request-verification'
              ? 'Request a new verification link for your account email.'
              : 'Confirm your email using the link sent to your inbox.'}
      </p>
      <form onSubmit={(event) => void submit(event)} aria-busy={busy}>
        {(mode === 'forgot' || mode === 'request-verification') && (
          <Input label="Email address" type="email" name="email" autoComplete="email" required />
        )}
        {mode === 'reset' && (
          <Input
            label="New password"
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={1024}
            pattern="(?=.*[A-Z])(?=.*[0-9]).*"
            hint="At least 8 characters, including an uppercase letter and a number."
            required
          />
        )}
        {message && <p role="status">{message}</p>}
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        {(mode === 'reset' || mode === 'verify') && error && (
          <Link
            className="text-link"
            href={mode === 'reset' ? '/forgot-password' : '/request-verification'}
          >
            Request a new link
          </Link>
        )}
        <Button
          type="submit"
          variant="primary"
          loading={busy}
          disabled={!!message && (mode === 'reset' || mode === 'verify')}
        >
          {mode === 'reset' ? 'Update password' : mode === 'verify' ? 'Verify email' : 'Send email'}
        </Button>
      </form>
      <Link href="/login" className="text-link">
        Return to sign in
      </Link>
    </main>
  );
}
