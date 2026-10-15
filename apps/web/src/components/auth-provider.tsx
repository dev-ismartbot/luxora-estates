'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { createAuthClient } from '../lib/auth-client';
import { apiBase } from '../lib/api-config';
import { Button } from './ui';

export { apiBase };
export const auth = createAuthClient({
  baseUrl: apiBase,
  withSessionLock: async (work) =>
    navigator.locks ? await navigator.locks.request('luxora:session', work) : await work(),
  onUnauthorized: () => {
    if (window.location.pathname !== '/login') window.location.replace('/login');
  },
  onOwnerChange: () => {
    try {
      for (const key of Object.keys(sessionStorage))
        if (key.startsWith('luxora:chat:')) sessionStorage.removeItem(key);
    } catch {
      /* Storage restrictions must not prevent sign-in/out. */
    }
    window.dispatchEvent(new Event('luxora:auth-change'));
  },
});
const ReadyContext = createContext(false);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    const restoring =
      window.location.pathname === '/auth/callback' ? Promise.resolve(null) : auth.restore();
    restoring
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return <ReadyContext.Provider value={ready}>{children}</ReadyContext.Provider>;
}
export function useAuth() {
  const session = useSyncExternalStore(auth.subscribe, auth.getSnapshot, () => null);
  return { session, ready: useContext(ReadyContext) };
}
export function AccountBar({ onNavigate }: { onNavigate?: () => void }) {
  const { session, ready } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    setError('');
    try {
      await auth.logout();
      window.location.assign('/login');
    } catch {
      setError('Sign-out failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="account-bar">
      <nav aria-label="Account">
        {!ready ? (
          <span role="status">Checking session…</span>
        ) : session ? (
          <>
            <span>{session.user.name}</span>
            <Link href="/profile" onClick={onNavigate}>
              Profile
            </Link>
            {session.user.role === 'builder' && (
              <Link href="/sell" onClick={onNavigate}>
                Workspace
              </Link>
            )}
            {session.user.role === 'admin' && (
              <Link href="/admin" onClick={onNavigate}>
                Admin
              </Link>
            )}
            <Button variant="quiet" onClick={logout} loading={busy}>
              {busy ? 'Signing out…' : 'Sign out'}
            </Button>
          </>
        ) : (
          <>
            <Link href="/login" onClick={onNavigate}>
              Sign in
            </Link>
            <Link href="/signup" className="button button-secondary" onClick={onNavigate}>
              Create account
            </Link>
          </>
        )}
      </nav>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
