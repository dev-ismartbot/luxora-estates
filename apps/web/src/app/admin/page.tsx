'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminDashboardSchema, type AdminDashboard } from '@luxora/contracts';
import { auth, useAuth } from '../../components/auth-provider';
import { RoleGate } from '../../components/role-gate';
import { Badge, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui';

async function readDashboard(response: Response): Promise<AdminDashboard> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(body.error?.message ?? 'Dashboard metrics could not be loaded.');
  return AdminDashboardSchema.parse(body.data);
}

function formatInr(amount: string | null): string {
  if (amount === null) return 'Unavailable';
  const [whole = '0', fraction = '00'] = amount.split('.');
  return `INR ${BigInt(whole).toLocaleString('en-IN')}.${fraction}`;
}

export default function AdminPage() {
  const { session, ready } = useAuth();
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!session || session.user.role !== 'admin') return;
    setLoading(true);
    setError('');
    try {
      setData(await readDashboard(await auth.request('/properties/admin/stats')));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Dashboard metrics could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (ready && session?.user.role === 'admin') queueMicrotask(() => void refresh());
  }, [ready, session, refresh]);

  return (
    <RoleGate role="admin">
      <section className="admin-dashboard" aria-label="Administration overview">
        <div className="admin-dashboard-heading">
          <p>Current platform totals and recent account registrations.</p>
          <Link className="button button-secondary" href="/admin/users">
            Manage accounts
          </Link>
        </div>
        {error && (
          <ErrorState title="Dashboard unavailable" onRetry={() => void refresh()}>
            {error}
          </ErrorState>
        )}
        {loading ? (
          <Skeleton label="Loading administration metrics" lines={4} />
        ) : (
          data && (
            <>
              <div className="admin-metrics">
                <Metric label="Active accounts" value={data.totalUsers.toLocaleString('en-IN')} />
                <Metric
                  label="Builder accounts"
                  value={data.totalBuilders.toLocaleString('en-IN')}
                />
                <Metric
                  label="Active listings"
                  value={data.activeListings.toLocaleString('en-IN')}
                />
                <Card className="admin-metric">
                  <span>Fixed-price portfolio value</span>
                  <strong>{formatInr(data.fixedPricePortfolio.amount)}</strong>
                  <small>
                    {data.fixedPricePortfolio.listingCount} available fixed-price listing(s)
                    {data.fixedPricePortfolio.unconvertedListingCount > 0
                      ? ` · ${data.fixedPricePortfolio.unconvertedListingCount} need a current INR rate`
                      : ''}
                  </small>
                </Card>
              </div>
              <Card className="admin-recent">
                <div className="admin-section-heading">
                  <div>
                    <p className="eyebrow">New accounts</p>
                    <h2>Recent registrations</h2>
                  </div>
                  <Link href="/admin/users">View all accounts</Link>
                </div>
                {data.recentRegistrations.length === 0 ? (
                  <EmptyState title="No registrations yet">
                    New account registrations will appear here.
                  </EmptyState>
                ) : (
                  <div className="table-frame">
                    <table className="data-table">
                      <caption>The six newest active account registrations</caption>
                      <thead>
                        <tr>
                          <th scope="col">Name</th>
                          <th scope="col">Email</th>
                          <th scope="col">Account type</th>
                          <th scope="col">Registered</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recentRegistrations.map((user) => (
                          <tr key={user.id}>
                            <td>{user.name}</td>
                            <td>{user.email}</td>
                            <td>
                              <Badge>{user.role}</Badge>
                            </td>
                            <td>
                              <time dateTime={user.createdAt}>
                                {new Date(user.createdAt).toLocaleDateString()}
                              </time>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )
        )}
      </section>
    </RoleGate>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card className="admin-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </Card>
  );
}
