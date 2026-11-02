'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { createAuthClient } from '../lib/auth-client';
import { apiBase } from '../lib/api-config';
import { Button } from './ui/button';
import { BuilderViewingRequestsPageSchema } from '@luxora/contracts';
import { Dialog } from './ui';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuItem,
} from './ui/dropdown-menu';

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
  onSignIn: (session) => {
    try {
      if (session.user.role === 'builder')
        sessionStorage.setItem('luxora:viewing-reminder', session.user.id);
    } catch {
      /* Storage may be unavailable. */
    }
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
  return (
    <ReadyContext.Provider value={ready}>
      {children}
      <ViewingReminder />
    </ReadyContext.Provider>
  );
}

function ViewingReminder() {
  const { session, ready } = useAuth();
  const [count, setCount] = useState(0);
  const [reminderOwner, setReminderOwner] = useState('');
  const userId = session?.user.id;
  const role = session?.user.role;
  useEffect(() => {
    if (!ready || !userId || role !== 'builder') return;
    try {
      if (sessionStorage.getItem('luxora:viewing-reminder') !== userId) return;
    } catch {
      return;
    }
    let active = true;
    void auth
      .request('/properties/my-viewing-requests?page=1&limit=1')
      .then(async (response) => {
        if (!response.ok) throw new Error('Unavailable');
        return BuilderViewingRequestsPageSchema.parse((await response.json()).data);
      })
      .then((result) => {
        if (!active || auth.getSnapshot()?.user.id !== userId) return;
        try {
          sessionStorage.removeItem('luxora:viewing-reminder');
        } catch {
          /* No persistent marker available. */
        }
        setReminderOwner(userId);
        setCount(result.counts.to_contact + result.counts.contacted);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [ready, userId, role]);
  return (
    <Dialog
      open={count > 0 && reminderOwner === userId && role === 'builder'}
      onClose={() => setCount(0)}
      title="Viewing requests need your attention"
      description={`You have ${count} unfinished viewing ${count === 1 ? 'request' : 'requests'}.`}
      className="viewing-reminder-dialog"
    >
      <p>
        Open your requests to review and follow up on viewing requests that are not yet finished.
      </p>
      <div className="viewing-reminder-actions">
        <Button variant="outline" onClick={() => setCount(0)}>
          Later
        </Button>
        <Link className="button button-primary" href="/requests" onClick={() => setCount(0)}>
          View requests
        </Link>
      </div>
    </Dialog>
  );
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="account-avatar-link"
                  aria-label="Open account menu"
                  title="Your account"
                >
                  <Avatar className="account-avatar">
                    <AvatarImage src={avatarUrl ?? undefined} alt="" />
                    <AvatarFallback>
                      {session.user.name.trim().slice(0, 1).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="account-dropdown"
                aria-label="Your account"
              >
                <DropdownMenuLabel className="account-dropdown-label">
                  <strong>{session.user.name}</strong>
                  <span>Signed in</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="dropdown-divider" />
                <DropdownMenuItem asChild>
                  <Link href="/profile" onClick={onNavigate}>
                    Profile
                  </Link>
                </DropdownMenuItem>
                {session.user.role === 'builder' && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/requests" onClick={onNavigate}>
                        Viewing requests
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}
                {session.user.role === 'admin' && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin" onClick={onNavigate}>
                      Admin dashboard
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator className="dropdown-divider" />
                <DropdownMenuItem
                  disabled={busy}
                  onSelect={(event) => {
                    event.preventDefault();
                    void logout();
                  }}
                >
                  {busy ? 'Signing out…' : 'Sign out'}
                </DropdownMenuItem>
                {error && (
                  <p className="field-error" role="alert">
                    {error}
                  </p>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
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
