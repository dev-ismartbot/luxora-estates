'use client';
import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { AccountRole } from '@luxora/contracts';
import { roleDestination } from '../lib/auth-client';
import { useAuth } from './auth-provider';
import { WorkspaceShell } from './site-shell';
import { Card } from './ui';

export function RoleGate({
  role,
  roles,
  title,
  children,
}: {
  role?: AccountRole;
  roles?: AccountRole[];
  title?: string;
  children?: ReactNode;
}) {
  const { session, ready } = useAuth();
  const router = useRouter();
  const allowedRoles = roles ?? (role ? [role] : []);
  const allowedRolesKey = allowedRoles.join('|');
  const activeRole = role ?? allowedRoles[0] ?? 'individual';
  const allowed = !!session && allowedRoles.includes(session.user.role);
  useEffect(() => {
    if (ready && !session) router.replace('/login');
    else if (ready && session && !allowedRolesKey.split('|').includes(session.user.role))
      router.replace(roleDestination(session.user.role));
  }, [ready, session, allowedRolesKey, router]);
  if (!ready || !session || !allowed)
    return (
      <main className="auth-panel" role="status">
        Checking account access…
      </main>
    );
  return (
    <WorkspaceShell
      kind={activeRole === 'admin' ? 'admin' : 'account'}
      title={title ?? (activeRole === 'admin' ? 'Admin workspace' : 'Builder workspace')}
    >
      {children ?? (
        <Card>
          <p>Welcome, {session.user.name}.</p>
          <p className="muted">
            Your workspace is ready. Management tools will appear as their project steps are
            completed.
          </p>
        </Card>
      )}
    </WorkspaceShell>
  );
}
