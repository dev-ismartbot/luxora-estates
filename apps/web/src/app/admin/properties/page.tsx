'use client';
import { MediaPreview } from '../../../components/listing-media-manager';
import Link from 'next/link';
import { formatListingPrice } from '../../../lib/price';

import { useCallback, useEffect, useState } from 'react';
import {
  AdminPendingRequestsSchema,
  OwnedPropertySchema,
  type OwnedProperty,
  type AdminPendingRequests,
} from '@luxora/contracts';
import { auth, useAuth } from '../../../components/auth-provider';
import { RoleGate } from '../../../components/role-gate';
import {
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  Skeleton,
  Textarea,
  useToast,
} from '../../../components/ui';

type Tab = 'active' | 'pending' | 'requests';
type Pending = AdminPendingRequests;
type ModerationAction = {
  key: string;
  path: string;
  method: 'PATCH' | 'DELETE';
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'primary' | 'secondary' | 'danger';
  supportsReason: boolean;
};

function ModerationPagination({
  page,
  total,
  hasMore,
  label,
  onPageChange,
}: {
  page: number;
  total?: number;
  hasMore: boolean;
  label: string;
  onPageChange: (page: number) => void;
}) {
  const pageSize = 25;
  const pageCount = total === undefined ? undefined : Math.ceil(total / pageSize);
  if (!hasMore && page <= 1) return null;

  return (
    <nav className="admin-moderation-pagination" aria-label={`${label} pages`}>
      <span className="admin-moderation-pagination-summary">
        {total === undefined
          ? `${label} · Page ${page}`
          : `Showing ${total ? (page - 1) * pageSize + 1 : 0}–${Math.min(page * pageSize, total)} of ${total} ${label.toLowerCase()}`}
      </span>
      <div className="admin-moderation-pagination-controls">
        <Button disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        {pageCount !== undefined && (
          <span aria-live="polite">
            Page {page} of {pageCount}
          </span>
        )}
        <Button disabled={!hasMore} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}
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
        {property.price
          ? formatListingPrice(property.price)
          : property.legacyPriceText || 'Price unavailable'}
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
  const [activeTotal, setActiveTotal] = useState(0);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [tab, setTab] = useState<Tab>('pending');
  const [active, setActive] = useState<OwnedProperty[]>([]);
  const [pending, setPending] = useState<OwnedProperty[]>([]);
  const [requests, setRequests] = useState<Pending>({ editRequests: [], deletionRequests: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [pendingAction, setPendingAction] = useState<ModerationAction | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState<OwnedProperty | null>(null);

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
                setActiveTotal(result.pagination.total);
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
                setPendingTotal(result.pagination.total);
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

  function requestAction(action: ModerationAction) {
    setActionReason('');
    setActionError('');
    setPendingAction(action);
  }

  async function act() {
    if (!pendingAction) return;
    const decisionReason = actionReason.trim();
    if (pendingAction.supportsReason && decisionReason.length > 0 && decisionReason.length < 3) {
      setActionError('Enter at least 3 characters, or leave the reason blank.');
      return;
    }
    setBusy(pendingAction.key);
    setError('');
    setActionError('');
    try {
      const response = await auth.request(pendingAction.path, {
        method: pendingAction.method,
        ...(pendingAction.supportsReason
          ? {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(decisionReason ? { reason: decisionReason } : {}),
            }
          : {}),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error?.message ?? 'The review action failed.');
      }
      toast('Review action completed.', 'success');
      setPendingAction(null);
      setActionReason('');
      await refresh();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'The review action failed.';
      setError(
        `${message} The queues have been refreshed; review the current state before retrying.`,
      );
      toast(message, 'error');
      setActionError(message);
      await refresh();
    } finally {
      setBusy('');
    }
  }

  const activeResults = active.filter((item) =>
    `${item.title} ${item.city} ${item.country}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <RoleGate role="admin" title="Listing moderation">
      <div className="admin-listings">
        <p>
          Review listing submissions, proposed changes, and removal requests. Every action rechecks
          the current listing state.
        </p>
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
                ? `Active (${activeTotal})`
                : name === 'pending'
                  ? `New listings (${pendingTotal})`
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
                <Input
                  label="Search active listings"
                  type="search"
                  placeholder="Title, city or country"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                />
                {activeResults.length === 0 ? (
                  <Card>
                    <p>No active listings match this search.</p>
                  </Card>
                ) : (
                  activeResults.map((property) => (
                    <Card className="review-card" key={property.id}>
                      <ListingSummary property={property} />
                      <div className="listing-actions">
                        <Link className="button button-secondary" href={`/property/${property.id}`}>
                          View property
                        </Link>
                        <Button onClick={() => setPreview(property)}>Preview</Button>
                        <Button
                          variant="danger"
                          loading={busy === `delete-${property.id}`}
                          onClick={() =>
                            requestAction({
                              key: `delete-${property.id}`,
                              path: `/properties/admin/direct-delete/${property.id}`,
                              method: 'DELETE',
                              title: `Remove “${property.title}”?`,
                              description:
                                'This will hide the property from public search and release its listing allowance.',
                              confirmLabel: 'Remove listing',
                              variant: 'danger',
                              supportsReason: false,
                            })
                          }
                        >
                          Remove active listing
                        </Button>
                      </div>
                    </Card>
                  ))
                )}
                <ModerationPagination
                  page={page}
                  total={total}
                  hasMore={page * 25 < total}
                  label="Active listings"
                  onPageChange={setPage}
                />
              </>
            )}
            {tab === 'pending' && (
              <>
                {pending.length === 0 ? (
                  <Card>
                    <p>No new listings are waiting for review.</p>
                  </Card>
                ) : (
                  pending.map((property) => (
                    <Card className="review-card" key={property.id}>
                      <ListingSummary property={property} />
                      <div className="listing-actions">
                        <Button onClick={() => setPreview(property)}>Preview</Button>
                        <Button
                          variant="primary"
                          loading={busy === `approve-${property.id}`}
                          onClick={() =>
                            requestAction({
                              key: `approve-${property.id}`,
                              path: `/properties/admin/approve/${property.id}`,
                              method: 'PATCH',
                              title: `Publish “${property.title}”?`,
                              description:
                                'The listing will become visible in public property search.',
                              confirmLabel: 'Approve and publish',
                              variant: 'primary',
                              supportsReason: true,
                            })
                          }
                        >
                          Approve and publish
                        </Button>
                        <Button
                          variant="danger"
                          loading={busy === `reject-${property.id}`}
                          onClick={() =>
                            requestAction({
                              key: `reject-${property.id}`,
                              path: `/properties/admin/reject/${property.id}`,
                              method: 'PATCH',
                              title: `Reject “${property.title}”?`,
                              description: 'The listing submission will be marked as rejected.',
                              confirmLabel: 'Reject listing',
                              variant: 'danger',
                              supportsReason: true,
                            })
                          }
                        >
                          Reject
                        </Button>
                      </div>
                    </Card>
                  ))
                )}
                <ModerationPagination
                  page={page}
                  total={total}
                  hasMore={page * 25 < total}
                  label="New listings"
                  onPageChange={setPage}
                />
              </>
            )}
            {tab === 'requests' && (
              <>
                <h2>Proposed edits</h2>
                {requests.editRequests.length === 0 && (
                  <Card>
                    <p>No edits are waiting for review.</p>
                  </Card>
                )}
                {requests.editRequests.map((request) => (
                  <Card className="review-card review-card-edit" key={request.requestId}>
                    <ListingSummary property={request.property} />
                    <Button onClick={() => setPreview(request.property)}>
                      Preview current listing
                    </Button>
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
                          requestAction({
                            key: `edit-approve-${request.requestId}`,
                            path: `/properties/admin/approve-edit/${request.requestId}`,
                            method: 'PATCH',
                            title: `Apply proposed changes to “${request.property.title}”?`,
                            description:
                              'The proposed edits will replace the current listing details.',
                            confirmLabel: 'Approve changes',
                            variant: 'primary',
                            supportsReason: true,
                          })
                        }
                      >
                        Approve changes
                      </Button>
                      <Button
                        variant="danger"
                        loading={busy === `edit-reject-${request.requestId}`}
                        onClick={() =>
                          requestAction({
                            key: `edit-reject-${request.requestId}`,
                            path: `/properties/admin/reject-edit/${request.requestId}`,
                            method: 'DELETE',
                            title: `Reject proposed changes for “${request.property.title}”?`,
                            description: 'The proposed version will be discarded.',
                            confirmLabel: 'Reject changes',
                            variant: 'danger',
                            supportsReason: true,
                          })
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
                      <Button onClick={() => setPreview(request.property)}>Preview listing</Button>
                      <Button
                        variant="danger"
                        loading={busy === `delete-approve-${request.property.id}`}
                        onClick={() =>
                          requestAction({
                            key: `delete-approve-${request.property.id}`,
                            path: `/properties/admin/approve-delete/${request.property.id}`,
                            method: 'DELETE',
                            title: `Approve removal of “${request.property.title}”?`,
                            description: 'The property will be removed from public listings.',
                            confirmLabel: 'Approve removal',
                            variant: 'danger',
                            supportsReason: true,
                          })
                        }
                      >
                        Approve removal
                      </Button>
                      <Button
                        variant="secondary"
                        loading={busy === `delete-reject-${request.property.id}`}
                        onClick={() =>
                          requestAction({
                            key: `delete-reject-${request.property.id}`,
                            path: `/properties/admin/reject-delete/${request.property.id}`,
                            method: 'PATCH',
                            title: `Keep “${request.property.title}” listed?`,
                            description:
                              'This rejects the removal request and restores the listing.',
                            confirmLabel: 'Restore listing',
                            variant: 'secondary',
                            supportsReason: true,
                          })
                        }
                      >
                        Restore listing
                      </Button>
                    </div>
                  </Card>
                ))}
                <ModerationPagination
                  page={page}
                  hasMore={Boolean(requests.hasMore)}
                  label="Review requests"
                  onPageChange={setPage}
                />
              </>
            )}
          </>
        )}
      </div>
      <Dialog
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title="Property preview"
        description="Review the saved listing and its media."
        className="property-preview-dialog"
      >
        {preview && (
          <>
            <div className="property-preview-gallery">
              {preview.media.map((media) => (
                <MediaPreview
                  key={media.id}
                  url={media.url}
                  kind={media.kind}
                  label={media.altText || preview.title}
                />
              ))}
            </div>
            <div className="property-preview-content">
              <ListingSummary property={preview} />
              {preview.features.length > 0 && (
                <div className="property-preview-description">
                  <h4>Features</h4>
                  <ul>
                    {preview.features.map((feature, index) => (
                      <li key={index}>{feature}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </>
        )}
      </Dialog>
      <Dialog
        open={pendingAction !== null}
        onClose={() => {
          setPendingAction(null);
          setActionError('');
        }}
        title={pendingAction?.title ?? 'Confirm moderation action'}
        description={pendingAction?.description}
        className="moderation-action-dialog"
      >
        {pendingAction && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void act();
            }}
          >
            {pendingAction.supportsReason ? (
              <Textarea
                label="Decision reason (optional)"
                hint="This note is saved with this decision. Leave blank if you do not need to record a reason."
                value={actionReason}
                maxLength={1000}
                error={actionError}
                onChange={(event) => {
                  setActionReason(event.target.value);
                  setActionError('');
                }}
              />
            ) : (
              <p className="muted moderation-audit-note">
                This action is recorded in the listing audit history.
              </p>
            )}
            {!pendingAction.supportsReason && actionError && (
              <p className="field-error" role="alert">
                {actionError}
              </p>
            )}
            <div className="dialog-actions">
              <Button
                variant="secondary"
                disabled={busy === pendingAction.key}
                onClick={() => setPendingAction(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={pendingAction.variant}
                loading={busy === pendingAction.key}
              >
                {pendingAction.confirmLabel}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </RoleGate>
  );
}
