'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  BuilderViewingRequestsPageSchema,
  type BuilderViewingRequestsPage,
} from '@luxora/contracts';
import { auth } from './auth-provider';
import { Button, Card, EmptyState, ErrorState, Skeleton } from './ui';
import { NativeSelect } from './ui/native-select';

const pageSize = 20;
type RequestStatus = 'to_contact' | 'contacted' | 'finished';
const statusLabels: Record<RequestStatus, string> = {
  to_contact: 'To contact',
  contacted: 'Contacted',
  finished: 'Finished',
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function requestType(type: string) {
  if (type === 'video_tour') return 'Video tour';
  if (type === 'site_visit') return 'Site visit';
  return 'Property viewing';
}

export function ViewingRequests() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<RequestStatus | 'all'>('all');
  const [data, setData] = useState<BuilderViewingRequestsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [savingId, setSavingId] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    void auth
      .request(
        `/properties/my-viewing-requests?page=${page}&limit=${pageSize}${status === 'all' ? '' : `&status=${status}`}`,
      )
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error?.message ?? 'Requests could not be loaded.');
        return BuilderViewingRequestsPageSchema.parse(body.data);
      })
      .then((result) => active && setData(result))
      .catch((reason: unknown) => {
        if (active)
          setError(reason instanceof Error ? reason.message : 'Requests could not be loaded.');
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [page, reload, status]);

  async function updateStatus(
    requestId: string,
    source: 'enquiry' | 'appointment',
    next: RequestStatus,
  ) {
    const key = `${source}:${requestId}`;
    setSavingId(key);
    setActionError('');
    try {
      const response = await auth.request(
        `/properties/my-viewing-requests/${source}/${requestId}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: next }),
        },
      );
      const body = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(body.error?.message ?? 'Request status could not be updated.');
      setLoading(true);
      setReload((value) => value + 1);
    } catch (reason) {
      setActionError(
        reason instanceof Error ? reason.message : 'Request status could not be updated.',
      );
    } finally {
      setSavingId('');
    }
  }

  return (
    <section className="viewing-requests-page" aria-labelledby="viewing-requests-intro">
      <div className="section-heading">
        <div>
          <h2 id="viewing-requests-intro">Requests from people interested in your listings</h2>
          <p className="muted">
            Check preferred dates and contact details, then reach out to confirm availability.
            Requests are not confirmed appointments, and Luxora does not send a separate alert.
          </p>
        </div>
        <Link className="button button-secondary" href="/profile">
          Back to profile
        </Link>
      </div>

      {loading && <Skeleton label="Loading viewing requests" />}
      {!loading && error && (
        <ErrorState
          title="Viewing requests unavailable"
          onRetry={() => {
            setError('');
            setLoading(true);
            setReload((value) => value + 1);
          }}
        >
          {error}
        </ErrorState>
      )}
      {!loading &&
        !error &&
        data &&
        data.counts.to_contact + data.counts.contacted + data.counts.finished === 0 && (
          <EmptyState title="No viewing requests yet">
            When someone requests a viewing or tour for one of your listings, it will appear here.
          </EmptyState>
        )}

      {!loading &&
        !error &&
        data &&
        data.counts.to_contact + data.counts.contacted + data.counts.finished > 0 && (
          <>
            <div className="viewing-request-filters" aria-label="Filter requests by status">
              {(['all', 'to_contact', 'contacted', 'finished'] as const).map((filter) => {
                const count =
                  filter === 'all'
                    ? data.counts.to_contact + data.counts.contacted + data.counts.finished
                    : data.counts[filter];
                const label = filter === 'all' ? 'All' : statusLabels[filter];
                return (
                  <Button
                    key={filter}
                    type="button"
                    variant={status === filter ? 'primary' : 'secondary'}
                    aria-pressed={status === filter}
                    disabled={status === filter}
                    onClick={() => {
                      setLoading(true);
                      setError('');
                      setPage(1);
                      setStatus(filter);
                    }}
                  >
                    {label} <span>{count}</span>
                  </Button>
                );
              })}
            </div>
            <p className="viewing-requests-count" aria-live="polite">
              Showing {data.items.length} of {data.pagination.total}{' '}
              {data.pagination.total === 1 ? 'request' : 'requests'}
            </p>
            {actionError && (
              <p className="viewing-request-action-error" role="alert">
                {actionError}
              </p>
            )}
            {data.items.length === 0 ? (
              <EmptyState
                title={
                  status === 'all'
                    ? 'No requests on this page'
                    : `No ${statusLabels[status].toLowerCase()} requests`
                }
              >
                {status === 'all'
                  ? 'Try the previous page to see earlier requests.'
                  : 'Choose another status above to see requests in that stage.'}
              </EmptyState>
            ) : (
              <div className="viewing-requests-list">
                {data.items.map((request) => (
                  <Card className="viewing-request-card" key={`${request.type}:${request.id}`}>
                    <div className="viewing-request-heading">
                      <div>
                        <p className="eyebrow">{requestType(request.type)}</p>
                        <h3>
                          <Link href={`/property/${request.propertyId}`}>
                            {request.propertyTitle}
                          </Link>
                        </h3>
                        <p className="muted">
                          {request.city}, {request.country}
                        </p>
                      </div>
                      <p className="viewing-request-date">
                        Preferred date <strong>{formatDate(request.preferredDate)}</strong>
                        {request.preferredTime && (
                          <span> · Preferred time {request.preferredTime.slice(0, 5)}</span>
                        )}
                      </p>
                    </div>
                    <dl className="viewing-request-contact">
                      <div>
                        <dt>Interested person</dt>
                        <dd>{request.requesterName}</dd>
                      </div>
                      <div>
                        <dt>Phone</dt>
                        <dd>
                          <a href={`tel:${request.requesterPhone}`}>{request.requesterPhone}</a>
                        </dd>
                      </div>
                      {request.requesterEmail && (
                        <div>
                          <dt>Email</dt>
                          <dd>
                            <a href={`mailto:${request.requesterEmail}`}>
                              {request.requesterEmail}
                            </a>
                          </dd>
                        </div>
                      )}
                    </dl>
                    {request.message && (
                      <p className="viewing-request-message">{request.message}</p>
                    )}
                    <p className="viewing-request-received muted">
                      Received{' '}
                      {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
                        new Date(request.createdAt),
                      )}
                    </p>
                    <div className="viewing-request-status-row">
                      <span className={`viewing-request-status-badge is-${request.status}`}>
                        {statusLabels[request.status]}
                      </span>
                      <label className="viewing-request-status-control">
                        <span>Update status</span>
                        <NativeSelect
                          aria-label={`Update request status for ${request.requesterName}`}
                          value={request.status}
                          disabled={savingId === `${request.source}:${request.id}`}
                          onChange={(event) => {
                            const next = event.target.value as RequestStatus;
                            void updateStatus(request.id, request.source, next);
                          }}
                        >
                          <option value="to_contact">To contact</option>
                          <option value="contacted">Contacted</option>
                          <option value="finished">Finished</option>
                        </NativeSelect>
                      </label>
                    </div>
                  </Card>
                ))}
              </div>
            )}
            {data.pagination.total > pageSize && (
              <nav className="results-pagination" aria-label="Viewing request pages">
                <div className="results-pagination-actions">
                  <Button
                    disabled={page <= 1}
                    onClick={() => {
                      setLoading(true);
                      setPage((value) => value - 1);
                    }}
                  >
                    Previous
                  </Button>
                  <span>
                    Page {page} of {Math.ceil(data.pagination.total / pageSize)}
                  </span>
                  <Button
                    disabled={page * pageSize >= data.pagination.total}
                    onClick={() => {
                      setLoading(true);
                      setPage((value) => value + 1);
                    }}
                  >
                    Next
                  </Button>
                </div>
              </nav>
            )}
          </>
        )}
    </section>
  );
}
