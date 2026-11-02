'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { auth } from './auth-provider';
import { AuthRequestError, roleDestination } from '../lib/auth-client';
import type { AuthSession } from '@luxora/contracts';

let completion: Promise<AuthSession> | null = null;
function complete() {
  if (!completion) {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const code = fragment.get('code');
    window.history.replaceState(null, '', '/auth/callback');
    completion =
      fragment.get('error') === 'oauth_cancelled'
        ? Promise.reject(new Error('You cancelled Google sign-in. You can try again.'))
        : code && /^[A-Za-z0-9_-]{43}$/.test(code) && !fragment.has('error')
          ? auth.exchange(code)
          : Promise.reject(
              new Error(
                'Don’t have an account yet? Create one first, then use Google to sign in. If you already have an account, try signing in again.',
              ),
            );
  }
  return completion;
}
export function OAuthCallback() {
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    complete()
      .then((session) => {
        if (active) window.location.replace(roleDestination(session.user.role));
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof AuthRequestError && reason.status >= 500
              ? 'We can’t sign you in right now. Please wait a few minutes and try again.'
              : reason instanceof AuthRequestError
                ? 'Your Google sign-in expired or could not be completed. Please go back and try again.'
                : reason instanceof TypeError
                  ? 'We couldn’t connect. Check your internet connection and try again.'
                  : reason instanceof Error
                    ? reason.message
                    : 'We couldn’t sign you in with Google. Please try again.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <main className="auth-panel oauth-result">
      <p className="auth-eyebrow">Luxora Estates</p>
      <h1>{error ? 'Let’s try that again.' : 'Signing you in…'}</h1>
      {error ? (
        <div className="oauth-result-content" role="alert">
          <p>{error}</p>
          <div className="oauth-result-actions">
            <Link className="button button-primary" href="/login">
              Back to sign in
            </Link>
            <Link className="oauth-result-secondary" href="/signup">
              Create an account
            </Link>
          </div>
        </div>
      ) : (
        <p role="status">Please wait a moment.</p>
      )}
    </main>
  );
}
