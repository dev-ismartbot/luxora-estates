'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminDashboardSchema, type AdminDashboard } from '@luxora/contracts';
import { auth, useAuth } from '../../components/auth-provider';
import { RoleGate } from '../../components/role-gate';
import { Badge, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui';
import { Users, Building2, House, ArrowUpRight } from 'lucide-react';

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
function portfolioSummary(amount: string | null): string {
  if (amount === null) return 'Unavailable';
  const [whole = '0', fraction = ''] = amount.split('.');
  const minor = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (minor < 1_000_000_000n) return formatInr(amount);
  const hundredths = (minor + 5_000_000n) / 10_000_000n;
  return `INR ${(hundredths / 100n).toLocaleString('en-IN')}.${(hundredths % 100n).toString().padStart(2, '0')} crore`;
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
    <RoleGate role="admin" title="Dashboard overview">
      <section className="admin-dashboard" aria-label="Administration overview">
        <div className="admin-dashboard-heading">
          <p>A clear view of your accounts and property inventory.</p>
          <Link className="button button-primary" href="/admin/properties">
            Manage listings <ArrowUpRight size={16} aria-hidden="true" />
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
                <Metric
                  label="Active accounts"
                  value={data.totalUsers.toLocaleString('en-IN')}
                  icon={<Users size={18} />}
                />
                <Metric
                  label="Builder accounts"
                  value={data.totalBuilders.toLocaleString('en-IN')}
                  icon={<Building2 size={18} />}
                />
                <Metric
                  label="Active listings"
                  value={data.activeListings.toLocaleString('en-IN')}
                  icon={<House size={18} />}
                />
                <Card className="admin-metric admin-portfolio">
                  <span>Fixed-price portfolio value</span>
                  <strong title={formatInr(data.fixedPricePortfolio.amount)}>
                    {portfolioSummary(data.fixedPricePortfolio.amount)}
                  </strong>
                  <p className="admin-portfolio-exact">
                    {formatInr(data.fixedPricePortfolio.amount)} · total asking value, not revenue
                  </p>
                  <small>
                    {data.fixedPricePortfolio.listingCount} available fixed-price listings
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
                      <caption className="sr-only">
                        The six newest active account registrations
                      </caption>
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
                            <td data-label="Name">{user.name}</td>
                            <td data-label="Email">{user.email}</td>
                            <td data-label="Account type">
                              <Badge>{user.role}</Badge>
                            </td>
                            <td data-label="Registered">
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

function Metric({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <Card className="admin-metric">
      <span className="admin-metric-label">
        {label}
        <span aria-hidden="true">{icon}</span>
      </span>
      <strong>{value}</strong>
    </Card>
  );
}
