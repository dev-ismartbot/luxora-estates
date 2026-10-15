'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { auth } from './auth-provider';
import { roleDestination } from '../lib/auth-client';
import type { AuthSession } from '@luxora/contracts';

let completion: Promise<AuthSession> | null = null;
function complete() {
  if (!completion) {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const code = fragment.get('code');
    window.history.replaceState(null, '', '/auth/callback');
    completion =
      code && /^[A-Za-z0-9_-]{43}$/.test(code) && !fragment.has('error')
        ? auth.exchange(code)
        : Promise.reject(new Error('Sign-in could not be completed. Please try again.'));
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
      .catch(() => {
        if (active) {
          setError('Sign-in could not be completed. Please try again.');
          window.location.replace('/login?error=oauth_failed');
        }
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <main className="auth-panel">
      <h1>Completing sign-in</h1>
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <Link href="/login">Return to sign in</Link>
        </div>
      ) : (
        <p role="status">Authenticating your account…</p>
      )}
    </main>
  );
}
