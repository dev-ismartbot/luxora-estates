'use client';
import { MediaPreview } from '../../../components/listing-media-manager';

import { useCallback, useEffect, useState } from 'react';
import {
  AdminPendingRequestsSchema,
  OwnedPropertySchema,
  type OwnedProperty,
  type AdminPendingRequests,
} from '@luxora/contracts';
import { auth, useAuth } from '../../../components/auth-provider';
import { RoleGate } from '../../../components/role-gate';
import { Badge, Button, Card, Skeleton, Textarea, useToast } from '../../../components/ui';

type Tab = 'active' | 'pending' | 'requests';
type Pending = AdminPendingRequests;
async function parseData<T>(response: Response, parse: (value: unknown) => T): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? 'The request could not be completed.');
  return parse(body.data);
}

function ListingSummary({ property }: { property: OwnedProperty }) {
  return (
    <div className="listing-summary">
      <p className="eyebrow">{property.propertyType} · For sale</p>
      <h3>{property.title}</h3>
      <p>
        {property.street}, {property.city}, {property.country} {property.zip}
      </p>
      <p>
        {property.bedrooms} bedrooms · {property.bathrooms} bathrooms · {property.media.length}{' '}
        media
      </p>
      <p>
        {property.price?.mode === 'fixed' || property.price?.mode === 'starting'
          ? `${property.price.mode === 'starting' ? 'From ' : ''}${property.price.amount} ${property.price.currency}`
          : property.price?.mode === 'range'
            ? `${property.price.minimum}–${property.price.maximum} ${property.price.currency}`
            : `Contact for price${property.price ? ` (${property.price.currency})` : ''}`}
      </p>
      <p className="muted">{property.description}</p>
      <Badge
        tone={
          property.status === 'available'
            ? 'success'
            : property.status === 'rejected'
              ? 'error'
              : 'pending'
        }
      >
        {property.status.replaceAll('_', ' ')}
      </Badge>
    </div>
  );
}

export default function AdminPropertiesPage() {
  const { session, ready } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [tab, setTab] = useState<Tab>('pending');
  const [active, setActive] = useState<OwnedProperty[]>([]);
  const [pending, setPending] = useState<OwnedProperty[]>([]);
  const [requests, setRequests] = useState<Pending>({ editRequests: [], deletionRequests: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');

  const refresh = useCallback(async () => {
    if (!session || session.user.role !== 'admin') return;
    setError('');
    setLoading(true);
    try {
      const [activeItems, pendingItems, requestItems] = await Promise.all([
        auth
          .request(
            `/properties/management-page?status=available&page=${page}&limit=25&q=${encodeURIComponent(search)}`,
          )
          .then((response) =>
            parseData(response, (value) =>
              (() => {
                const result = value as { items: unknown[]; pagination: { total: number } };
                if (tab === 'active') setTotal(result.pagination.total);
                return result.items.map((item) => OwnedPropertySchema.parse(item));
              })(),
            ),
          ),
        auth
          .request(`/properties/management-page?status=pending&page=${page}&limit=25`)
          .then((response) =>
            parseData(response, (value) =>
              (() => {
                const result = value as { items: unknown[]; pagination: { total: number } };
                if (tab === 'pending') setTotal(result.pagination.total);
                return result.items.map((item) => OwnedPropertySchema.parse(item));
              })(),
            ),
          ),
        auth
          .request(`/properties/admin/pending-requests?page=${page}&limit=25`)
          .then((response) =>
            parseData(response, (value) => AdminPendingRequestsSchema.parse(value)),
          ),
      ]);
      setActive(activeItems);
      setPending(pendingItems);
      setRequests(requestItems);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Moderation queues could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [session, page, search, tab]);

  useEffect(() => {
    if (ready && session?.user.role === 'admin') queueMicrotask(() => void refresh());
  }, [ready, session, refresh]);

  async function act(key: string, path: string, method: string) {
    setBusy(key);
    setError('');
    try {
      const response = await auth.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reason.trim() ? { reason: reason.trim() } : {}),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error?.message ?? 'The review action failed.');
      }
      toast('Review action completed.', 'success');
      await refresh();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'The review action failed.';
      setError(
        `${message} The queues have been refreshed; review the current state before retrying.`,
      );
      toast(message, 'error');
      await refresh();
    } finally {
      setBusy('');
    }
  }

  const activeResults = active.filter((item) =>
    `${item.title} ${item.city} ${item.country}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <RoleGate role="admin">
      <div className="admin-listings">
        <p>
          Review listing submissions, proposed changes, and removal requests. Every action rechecks
          the current listing state.
        </p>
        <Textarea
          label="Review decision reason"
          hint="Record the evidence or explanation for your next decision."
          value={reason}
          maxLength={1000}
          onChange={(event) => setReason(event.target.value)}
        />
        {tab === 'requests' && (
          <nav className="pagination" aria-label="Review request pages">
            <Button disabled={page === 1} onClick={() => setPage((value) => value - 1)}>
              Previous
            </Button>
            <span>Page {page}</span>
            <Button disabled={!requests.hasMore} onClick={() => setPage((value) => value + 1)}>
              Next
            </Button>
          </nav>
        )}
        {tab !== 'requests' && (
          <nav className="pagination" aria-label="Moderation pages">
            <Button disabled={page === 1} onClick={() => setPage((value) => value - 1)}>
              Previous
            </Button>
            <span>
              Page {page} · {total} listings
            </span>
            <Button disabled={page * 25 >= total} onClick={() => setPage((value) => value + 1)}>
              Next
            </Button>
          </nav>
        )}
        <div className="admin-tabs" role="group" aria-label="Listing review queues">
          {(['active', 'pending', 'requests'] as const).map((name) => (
            <Button
              key={name}
              aria-pressed={tab === name}
              variant={tab === name ? 'primary' : 'secondary'}
              onClick={() => {
                setPage(1);
                setTab(name);
              }}
            >
              {name === 'active'
                ? `Active (${active.length})`
                : name === 'pending'
                  ? `New listings (${pending.length})`
                  : `Requests (${requests.editRequests.length + requests.deletionRequests.length})`}
            </Button>
          ))}
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {loading ? (
          <Skeleton label="Loading moderation queues" />
        ) : (
          <>
            {tab === 'active' && (
              <>
                <label className="field">
                  <span>Search active listings</span>
                  <input value={search} onChange={(event) => setSearch(event.target.value)} />
                </label>
                {activeResults.length === 0 ? (
                  <Card>
                    <p>No active listings match this search.</p>
                  </Card>
                ) : (
                  activeResults.map((property) => (
                    <Card className="review-card" key={property.id}>
                      <ListingSummary property={property} />
                      <Button
                        variant="danger"
                        loading={busy === `delete-${property.id}`}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Remove “${property.title}” from active listings? This hides it and releases its allowance.`,
                            )
                          )
                            void act(
                              `delete-${property.id}`,
                              `/properties/admin/direct-delete/${property.id}`,
                              'DELETE',
                            );
                        }}
                      >
                        Remove active listing
                      </Button>
                    </Card>
                  ))
                )}
              </>
            )}
            {tab === 'pending' &&
              (pending.length === 0 ? (
                <Card>
                  <p>No new listings are waiting for review.</p>
                </Card>
              ) : (
                pending.map((property) => (
                  <Card className="review-card" key={property.id}>
                    <ListingSummary property={property} />
                    <div className="listing-actions">
                      <Button
                        variant="primary"
                        loading={busy === `approve-${property.id}`}
                        onClick={() =>
                          void act(
                            `approve-${property.id}`,
                            `/properties/admin/approve/${property.id}`,
                            'PATCH',
                          )
                        }
                      >
                        Approve and publish
                      </Button>
                      <Button
                        variant="danger"
                        loading={busy === `reject-${property.id}`}
                        onClick={() =>
                          void act(
                            `reject-${property.id}`,
                            `/properties/admin/reject/${property.id}`,
                            'PATCH',
                          )
                        }
                      >
                        Reject
                      </Button>
                    </div>
                  </Card>
                ))
              ))}
            {tab === 'requests' && (
              <>
                <h2>Proposed edits</h2>
                {requests.editRequests.length === 0 && (
                  <Card>
                    <p>No edits are waiting for review.</p>
                  </Card>
                )}
                {requests.editRequests.map((request) => (
                  <Card className="review-card" key={request.requestId}>
                    <ListingSummary property={request.property} />
                    <h4>Proposed version</h4>
                    <div className="table-frame">
                      <table className="data-table">
                        <caption>Exact proposed changes</caption>
                        <thead>
                          <tr>
                            <th>Field</th>
                            <th>Current approved value</th>
                            <th>Proposed value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(request.proposedState)
                            .filter(([key]) => !['mediaPreview'].includes(key))
                            .map(([key, value]) => {
                              const price = request.property.price;
                              const values: Record<string, unknown> = {
                                priceMode: price?.mode ?? null,
                                priceCurrency: price?.currency ?? null,
                                priceAmount: price && 'amount' in price ? price.amount : null,
                                priceMinimum: price && 'minimum' in price ? price.minimum : null,
                                priceMaximum: price && 'maximum' in price ? price.maximum : null,
                                mediaIds: request.property.media.map((item) => item.id),
                              };
                              const before =
                                key in values
                                  ? values[key]
                                  : (request.property as unknown as Record<string, unknown>)[key];
                              const text = (item: unknown) =>
                                typeof item === 'object'
                                  ? JSON.stringify(item, null, 2)
                                  : String(item ?? '—');
                              if (text(before) === text(value)) return null;
                              return (
                                <tr key={key}>
                                  <th scope="row">{key.replace(/([A-Z])/g, ' $1')}</th>
                                  <td style={{ whiteSpace: 'pre-wrap' }}>
                                    {text(
                                      key === 'mediaIds'
                                        ? request.property.media.map((item) => item.id)
                                        : before,
                                    )}
                                  </td>
                                  <td style={{ whiteSpace: 'pre-wrap' }}>{text(value)}</td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                    <h3>Proposed media</h3>
                    <div className="media-queue">
                      {(Array.isArray(request.proposedState.mediaPreview)
                        ? request.proposedState.mediaPreview
                        : []
                      ).map((item: unknown) => {
                        const media = item as {
                          id: string;
                          url: string;
                          kind: string;
                          altText?: string;
                        };
                        return (
                          <div className="media-queue-item" key={media.id}>
                            <MediaPreview
                              url={media.url}
                              kind={media.kind}
                              label={media.altText ?? 'Proposed property media'}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="listing-actions">
                      <Button
                        variant="primary"
                        loading={busy === `edit-approve-${request.requestId}`}
                        onClick={() =>
                          void act(
                            `edit-approve-${request.requestId}`,
                            `/properties/admin/approve-edit/${request.requestId}`,
                            'PATCH',
                          )
                        }
                      >
                        Approve changes
                      </Button>
                      <Button
                        variant="danger"
                        loading={busy === `edit-reject-${request.requestId}`}
                        onClick={() =>
                          void act(
                            `edit-reject-${request.requestId}`,
                            `/properties/admin/reject-edit/${request.requestId}`,
                            'DELETE',
                          )
                        }
                      >
                        Reject changes
                      </Button>
                    </div>
                  </Card>
                ))}
                <h2>Removal requests</h2>
                {requests.deletionRequests.length === 0 && (
                  <Card>
                    <p>No removal requests are waiting for review.</p>
                  </Card>
                )}
                {requests.deletionRequests.map((request) => (
                  <Card className="review-card" key={request.requestId}>
                    <ListingSummary property={request.property} />
                    <p>Builder reason: {request.reason || 'No reason provided.'}</p>
                    <div className="listing-actions">
                      <Button
                        variant="danger"
                        loading={busy === `delete-approve-${request.property.id}`}
                        onClick={() =>
                          void act(
                            `delete-approve-${request.property.id}`,
                            `/properties/admin/approve-delete/${request.property.id}`,
                            'DELETE',
                          )
                        }
                      >
                        Approve removal
                      </Button>
                      <Button
                        variant="secondary"
                        loading={busy === `delete-reject-${request.property.id}`}
                        onClick={() =>
                          void act(
                            `delete-reject-${request.property.id}`,
                            `/properties/admin/reject-delete/${request.property.id}`,
                            'PATCH',
                          )
                        }
                      >
                        Restore listing
                      </Button>
                    </div>
                  </Card>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </RoleGate>
  );
}
