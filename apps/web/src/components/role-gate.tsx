'use client';
import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { AccountRole } from '@luxora/contracts';
import { roleDestination } from '../lib/auth-client';
import { useAuth } from './auth-provider';
import { WorkspaceShell } from './site-shell';
import { Card } from './ui';

export function RoleGate({ role, children }: { role: AccountRole; children?: ReactNode }) {
  const { session, ready } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (ready && !session) router.replace('/login');
    else if (ready && session && session.user.role !== role)
      router.replace(roleDestination(session.user.role));
  }, [ready, session, role, router]);
  if (!ready || !session || session.user.role !== role)
    return (
      <main className="auth-panel" role="status">
        Checking account access…
      </main>
    );
  return (
    <WorkspaceShell
      kind={role === 'admin' ? 'admin' : 'account'}
      title={role === 'builder' ? 'Builder workspace' : 'Admin workspace'}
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
