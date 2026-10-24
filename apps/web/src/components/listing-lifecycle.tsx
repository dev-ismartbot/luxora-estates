'use client';
import { useState } from 'react';
import type { OwnedProperty } from '@luxora/contracts';
import { auth } from './auth-provider';
import { Button, Dialog, Select, Textarea } from './ui';
export function ListingLifecycle({
  property,
  onChanged,
}: {
  property: OwnedProperty;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [history, setHistory] = useState<
    { id: string; action: string; reason: string | null; createdAt: string }[]
  >([]);
  const transitions: Record<string, string[]> = {
    available: ['under_offer', 'sold', 'withdrawn', 'expired'],
    under_offer: ['available', 'sold', 'withdrawn'],
    withdrawn: ['available'],
    expired: ['available'],
  };
  async function show() {
    setOpen(true);
    setError('');
    setStatus('');
    setReason('');
    setHistory([]);
    setHistoryLoading(true);
    try {
      const response = await auth.request(`/properties/${property.id}/history`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? 'History unavailable.');
      setHistory(body.data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'History unavailable.');
    } finally {
      setHistoryLoading(false);
    }
  }
  async function save() {
    setBusy(true);
    setError('');
    try {
      const response = await auth.request(`/properties/${property.id}/lifecycle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason, expectedUpdatedAt: property.updatedAt }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? 'Update failed.');
      setOpen(false);
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button onClick={() => void show()}>Status & history</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Listing status & history"
        description={property.title}
        className="builder-lifecycle-dialog"
      >
        {!!transitions[property.status]?.length &&
          !property.pendingEdit &&
          !property.pendingDeletion && (
            <>
              <Select
                label="New status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">Choose status</option>
                {transitions[property.status]!.map((value) => (
                  <option key={value} value={value}>
                    {value === 'available' && ['withdrawn', 'expired'].includes(property.status)
                      ? 'Request republication'
                      : value.replaceAll('_', ' ')}
                  </option>
                ))}
              </Select>
              <Textarea
                label="Reason"
                value={reason}
                minLength={3}
                maxLength={1000}
                onChange={(event) => setReason(event.target.value)}
              />
              <Button
                loading={busy}
                disabled={!status || reason.trim().length < 3}
                onClick={() => void save()}
              >
                Update status
              </Button>
            </>
          )}
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        <h3>History</h3>
        {historyLoading ? (
          <p role="status">Loading history…</p>
        ) : history.length ? (
          <ol>
            {history.map((item) => (
              <li key={item.id}>
                <strong>{item.action.replaceAll('.', ' ')}</strong>
                <p>{item.reason}</p>
                <small>{new Date(item.createdAt).toLocaleString()}</small>
              </li>
            ))}
          </ol>
        ) : (
          <p>{error ? 'History could not be loaded.' : 'No recorded changes yet.'}</p>
        )}
      </Dialog>
    </>
  );
}
