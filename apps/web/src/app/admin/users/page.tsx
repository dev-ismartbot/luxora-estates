'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminUserSchema, type AdminUser } from '@luxora/contracts';
import { auth, useAuth } from '../../../components/auth-provider';
import { RoleGate } from '../../../components/role-gate';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  Skeleton,
  useToast,
} from '../../../components/ui';

async function parseBody<T>(response: Response, parse: (value: unknown) => T): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = body?.error?.code;
    const message =
      code === 'PENDING_PAYMENT'
        ? 'This account has a payment that must be resolved before deletion. The account was not changed.'
        : (body?.error?.message ?? 'The request could not be completed.');
    throw new Error(message);
  }
  return parse(body.data);
}

export default function AdminUsersPage() {
  const { session, ready } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!session || session.user.role !== 'admin') return;
    setLoading(true);
    setError('');
    try {
      const rows = await parseBody(await auth.request('/users'), (value) =>
        Array.isArray(value) ? value.map((item) => AdminUserSchema.parse(item)) : [],
      );
      setUsers(rows);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Accounts could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (ready && session?.user.role === 'admin') queueMicrotask(() => void refresh());
  }, [ready, session, refresh]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return users;
    return users.filter((user) => `${user.name} ${user.email}`.toLocaleLowerCase().includes(query));
  }, [users, search]);

  async function removeSelected() {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const response = await auth.request(`/users/${selected.id}`, { method: 'DELETE' });
      if (!response.ok) await parseBody(response, () => undefined);
      toast(
        'Account deleted. Its data remains retained until the retention policy is approved.',
        'success',
      );
      setSelected(null);
      await refresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'The account could not be deleted.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <RoleGate role="admin" title="Account management">
      <section className="admin-users" aria-labelledby="admin-users-title">
        <div>
          <h2 id="admin-users-title">Accounts</h2>
          <p className="muted">
            Search accounts by name or email. Deleted accounts remain visible for audit and
            retention.
          </p>
        </div>
        <Input
          label="Search accounts"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Name or email"
        />
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {loading ? (
          <Skeleton label="Loading accounts" />
        ) : filtered.length === 0 ? (
          <Card>
            <EmptyState title={search ? 'No matching accounts' : 'No accounts yet'}>
              Try another name or email search.
            </EmptyState>
          </Card>
        ) : (
          <div className="table-frame">
            <table className="data-table">
              <caption>Platform accounts</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Created</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => (
                  <tr key={user.id}>
                    <td data-label="Name">{user.name}</td>
                    <td data-label="Email">{user.email}</td>
                    <td data-label="Role">{user.role}</td>
                    <td data-label="Created">
                      <time dateTime={user.createdAt}>
                        {new Date(user.createdAt).toLocaleDateString()}
                      </time>
                    </td>
                    <td data-label="Status">
                      {user.deletedAt ? (
                        <Badge tone="neutral">Deleted</Badge>
                      ) : (
                        <Badge tone="success">Active</Badge>
                      )}
                    </td>
                    <td data-label="Action">
                      {user.deletedAt ? (
                        <span className="muted">Already deleted</span>
                      ) : (
                        <Button
                          variant="danger"
                          onClick={() => {
                            setError('');
                            setSelected(user);
                          }}
                        >
                          Delete
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Dialog
          open={selected !== null}
          onClose={() => !busy && setSelected(null)}
          title="Confirm account deletion"
          description={selected ? `Delete ${selected.name} (${selected.email})?` : undefined}
        >
          <p>
            This deactivates the account and revokes its refresh sessions. Existing records are
            retained; no permanent data cleanup occurs before the retention policy is approved. An
            unresolved payment prevents deletion.
          </p>
          {error && selected && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="listing-actions">
            <Button variant="danger" loading={busy} onClick={() => void removeSelected()}>
              Delete account
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => setSelected(null)}>
              Cancel
            </Button>
          </div>
        </Dialog>
      </section>
    </RoleGate>
  );
}
