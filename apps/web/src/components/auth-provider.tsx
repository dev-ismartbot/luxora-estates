'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { createAuthClient } from '../lib/auth-client';
import { apiBase } from '../lib/api-config';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';

export { apiBase };
export const authBase =
  process.env.NEXT_PUBLIC_AUTH_TRANSPORT === 'same-origin' ||
  (typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname))
    ? '/api/auth'
    : `${apiBase}/auth`;
export const auth = createAuthClient({
  baseUrl: apiBase,
  authBaseUrl: authBase,
  withSessionLock: async (work) =>
    navigator.locks ? await navigator.locks.request('luxora:session', work) : await work(),
  onUnauthorized: () => {
    if (window.location.pathname !== '/login') window.location.replace('/login');
  },
  onOwnerChange: () => {
    // ChatProvider resolves the restored owner before loading history and clears the prior owner's cache.
    // Clearing all history here would also erase a valid same-account history on every page reload.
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
export function AccountBar({
  onNavigate,
  compact = false,
  avatarUrl,
}: {
  onNavigate?: () => void;
  compact?: boolean;
  avatarUrl?: string | null;
}) {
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
    <div className={`account-bar${compact ? ' account-bar-compact' : ''}`}>
      <nav aria-label="Account">
        {!ready ? (
          compact ? (
            <span className="account-checking" role="status" aria-label="Checking account" />
          ) : (
            <span role="status">Checking session…</span>
          )
        ) : session ? (
          compact ? (
            <Link
              className="account-avatar-link"
              href={session.user.role === 'admin' ? '/admin' : '/profile'}
              onClick={onNavigate}
              aria-label={session.user.role === 'admin' ? 'Open admin dashboard' : 'Open profile'}
              title={session.user.role === 'admin' ? 'Admin dashboard' : 'Profile'}
            >
              <Avatar className="account-avatar">
                <AvatarImage src={avatarUrl ?? undefined} alt="" />
                <AvatarFallback>
                  {session.user.name.trim().slice(0, 1).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </Link>
          ) : (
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
              <Button variant="ghost" onClick={logout} disabled={busy}>
                {busy ? 'Signing out…' : 'Sign out'}
              </Button>
            </>
          )
        ) : compact ? (
          <Link href="/login" onClick={onNavigate}>
            Sign in
          </Link>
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
