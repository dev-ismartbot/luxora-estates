'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  NewsletterAdminPageSchema,
  NewsletterCampaignInputSchema,
  NewsletterCampaignSchema,
  type NewsletterAdminPage,
  type NewsletterCampaign,
  type NewsletterCampaignInput,
} from '@luxora/contracts';
import { auth, useAuth } from '../../../components/auth-provider';
import { RoleGate } from '../../../components/role-gate';
import { Button, Card, Dialog, Input, Skeleton, Textarea } from '../../../components/ui';

async function parse<T>(response: Response, convert: (value: unknown) => T): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error?.message ?? 'Newsletter data could not be loaded.');
  return convert(body.data);
}

export default function AdminNewsletterPage() {
  const { session } = useAuth();
  const [data, setData] = useState<NewsletterAdminPage | null>(null);
  const [campaigns, setCampaigns] = useState<NewsletterCampaign[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingCampaign, setPendingCampaign] = useState<{
    input: NewsletterCampaignInput;
    total: number;
  } | null>(null);
  const campaignKey = useRef<{ fingerprint: string; key: string } | null>(null);

  const refresh = useCallback(async () => {
    if (session?.user.role !== 'admin') return;
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: '25',
        ...(search ? { search } : {}),
      });
      const [subscriberResponse, campaignResponse] = await Promise.all([
        auth.request(`/admin/newsletter/subscribers?${query}`),
        auth.request('/admin/newsletter/campaigns'),
      ]);
      const [subscriberData, campaignData] = await Promise.all([
        parse(subscriberResponse, (value) => NewsletterAdminPageSchema.parse(value)),
        parse(campaignResponse, (value) =>
          Array.isArray(value) ? value.map((item) => NewsletterCampaignSchema.parse(item)) : [],
        ),
      ]);
      setData(subscriberData);
      setCampaigns(campaignData);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Newsletter data could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [session, page, search]);

  useEffect(() => {
    queueMicrotask(() => void refresh());
  }, [refresh]);

  async function sendCampaign(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    const parsed = NewsletterCampaignInputSchema.safeParse({ subject, body });
    if (!parsed.success) {
      setError('Enter a subject (3–160 characters) and message (10–12,000 characters).');
      return;
    }
    const total = data?.counts.active ?? 0;
    if (total === 0) {
      setError('There are no confirmed subscribers to receive this campaign.');
      return;
    }
    if (total > 500) {
      setError(
        'This campaign is limited to 500 confirmed subscribers. Reduce the audience before sending.',
      );
      return;
    }
    setPendingCampaign({ input: parsed.data, total });
  }

  async function confirmCampaign(input: NewsletterCampaignInput) {
    if (busy) return;
    setPendingCampaign(null);
    setBusy(true);
    try {
      const fingerprint = JSON.stringify(input);
      if (campaignKey.current?.fingerprint !== fingerprint)
        campaignKey.current = { fingerprint, key: crypto.randomUUID() };
      const campaign = await parse(
        await auth.request('/admin/newsletter/campaigns', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': campaignKey.current.key,
          },
          body: JSON.stringify(input),
        }),
        (value) => NewsletterCampaignSchema.parse(value),
      );
      if (campaign.status === 'sent') {
        setNotice(
          `Campaign accepted by the email provider for ${campaign.sentCount} confirmed subscribers.`,
        );
        campaignKey.current = null;
        setSubject('');
        setBody('');
      } else if (campaign.status === 'sending') {
        setNotice(
          'This campaign is already being processed. Refresh the campaign list in a moment.',
        );
      } else {
        setNotice(
          `Campaign partially failed: ${campaign.sentCount} accepted, ${campaign.failedCount} not accepted. Review the Resend delivery log before retrying.`,
        );
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Campaign could not be sent.');
    } finally {
      setBusy(false);
    }
  }

  async function exportActive() {
    if (!data) return;
    setBusy(true);
    setError('');
    try {
      const all = [] as NewsletterAdminPage['items'];
      const totalPages = Math.ceil(data.counts.active / 100);
      for (let current = 1; current <= totalPages; current += 1) {
        const query = new URLSearchParams({ page: String(current), limit: '100' });
        const result = await parse(
          await auth.request(`/admin/newsletter/subscribers?${query}`),
          (value) => NewsletterAdminPageSchema.parse(value),
        );
        all.push(...result.items.filter((item) => item.status === 'active'));
      }
      const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
      const csv = [
        'email,confirmed_at',
        ...all.map((item) => `${quote(item.email)},${quote(item.confirmedAt ?? '')}`),
      ].join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'luxora-confirmed-subscribers.csv';
      anchor.click();
      URL.revokeObjectURL(url);
      setNotice(`Exported ${all.length} confirmed subscriber${all.length === 1 ? '' : 's'}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Subscriber export failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <RoleGate role="admin" title="Newsletter subscribers">
      <section className="admin-newsletter" aria-labelledby="newsletter-admin-title">
        <div className="admin-newsletter-heading">
          <div>
            <p className="eyebrow">AUDIENCE</p>
            <h2 id="newsletter-admin-title">Newsletter</h2>
            <p className="muted">
              Only people who confirmed their email receive campaigns. Unsubscribed addresses are
              always excluded.
            </p>
          </div>
          <Button onClick={() => void exportActive()} disabled={busy || !data?.counts.active}>
            Export confirmed CSV
          </Button>
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="field-hint" role="status">
            {notice}
          </p>
        )}
        {data && (
          <div className="newsletter-counts" aria-label="Subscriber totals">
            {(['active', 'pending', 'unsubscribed'] as const).map((status) => (
              <Card key={status}>
                <span>
                  {status === 'active'
                    ? 'Confirmed'
                    : status === 'pending'
                      ? 'Awaiting confirmation'
                      : 'Unsubscribed'}
                </span>
                <strong>{data.counts[status].toLocaleString()}</strong>
              </Card>
            ))}
          </div>
        )}
        <Card>
          <div className="admin-newsletter-section-heading">
            <div>
              <h3>Subscribers</h3>
              <p className="muted">
                Search by email; pending and unsubscribed contacts are never included in a campaign.
              </p>
            </div>
            <Input
              label="Search by email"
              type="search"
              placeholder="name@example.com"
              value={search}
              onChange={(event) => {
                setPage(1);
                setSearch(event.target.value);
              }}
            />
          </div>
          {loading ? (
            <Skeleton label="Loading subscribers" lines={4} />
          ) : data?.items.length ? (
            <div className="table-frame">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Joined</th>
                    <th>Confirmed</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td data-label="Email">{item.email}</td>
                      <td data-label="Status">
                        <span className={`newsletter-status newsletter-status-${item.status}`}>
                          {item.status === 'active'
                            ? 'Confirmed'
                            : item.status === 'pending'
                              ? 'Pending'
                              : 'Unsubscribed'}
                        </span>
                      </td>
                      <td data-label="Joined">{new Date(item.createdAt).toLocaleDateString()}</td>
                      <td data-label="Confirmed">
                        {item.confirmedAt ? new Date(item.confirmedAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No subscriber records match this search.</p>
          )}
          {data && (
            <div className="newsletter-pagination">
              <span>
                Page {data.pagination.page} of{' '}
                {Math.max(1, Math.ceil(data.pagination.total / data.pagination.limit))} ·{' '}
                {data.pagination.total} records
              </span>
              <div>
                <Button
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={page <= 1}
                >
                  Previous
                </Button>
                <Button
                  onClick={() => setPage((value) => value + 1)}
                  disabled={page * data.pagination.limit >= data.pagination.total}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
        <Card>
          <h3>Send an update</h3>
          <p className="muted">
            This sends immediately to the confirmed audience (maximum 500 recipients per campaign).
            Every email includes an unsubscribe link.
          </p>
          {(data?.counts.active ?? 0) > 500 && (
            <p className="field-error" role="status">
              There are more than 500 confirmed subscribers. Sending is disabled until the audience
              is reduced.
            </p>
          )}
          <form className="newsletter-campaign-form" onSubmit={sendCampaign}>
            <Input
              label="Email subject"
              hint="At least 3 characters. Maximum 160 characters."
              minLength={3}
              maxLength={160}
              required
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />
            <Textarea
              label="Message"
              hint="At least 10 characters. Maximum 12,000 characters."
              id="newsletter-campaign-body"
              minLength={10}
              maxLength={12000}
              required
              rows={8}
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
            <Button
              type="submit"
              disabled={busy || !data?.counts.active || (data?.counts.active ?? 0) > 500}
            >
              {busy
                ? 'Sending…'
                : `Send to ${data?.counts.active ?? 0} confirmed subscriber${data?.counts.active === 1 ? '' : 's'}`}
            </Button>
          </form>
        </Card>
        <Card>
          <h3>Recent campaigns</h3>
          {campaigns.length ? (
            <div className="table-frame">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Status</th>
                    <th>Delivered to provider</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((campaign) => (
                    <tr key={campaign.id}>
                      <td data-label="Subject">{campaign.subject}</td>
                      <td data-label="Status">{campaign.status}</td>
                      <td data-label="Sent">
                        {campaign.sentCount} / {campaign.recipientCount}
                        {campaign.failedCount ? ` · ${campaign.failedCount} failed` : ''}
                      </td>
                      <td data-label="Created">{new Date(campaign.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No campaigns sent yet.</p>
          )}
        </Card>
        <Dialog
          open={pendingCampaign !== null}
          onClose={() => setPendingCampaign(null)}
          title="Send this update?"
          description={`This email will be sent immediately to ${pendingCampaign?.total ?? 0} confirmed subscriber${pendingCampaign?.total === 1 ? '' : 's'}. You cannot recall it after sending.`}
          initialFocus="[data-cancel-campaign]"
        >
          <p>
            <strong>Subject:</strong> {pendingCampaign?.input.subject}
          </p>
          <div className="dialog-actions">
            <Button type="button" data-cancel-campaign onClick={() => setPendingCampaign(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={busy || !pendingCampaign}
              onClick={() => {
                if (pendingCampaign) void confirmCampaign(pendingCampaign.input);
              }}
            >
              Send update
            </Button>
          </div>
        </Dialog>
      </section>
    </RoleGate>
  );
}
