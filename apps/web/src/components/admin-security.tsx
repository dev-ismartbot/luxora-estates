'use client';
import { useEffect, useState } from 'react';
import { auth } from './auth-provider';
import { Button, Input, Card, ErrorState } from './ui';
export function AdminSecurity() {
  const [status, setStatus] = useState<{
    enabled: boolean;
    verified: boolean;
    configured: boolean;
    enrollmentAllowed: boolean;
    required: boolean;
  } | null>(null);
  const [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    void auth
      .request('/auth/mfa/status')
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error?.message);
        setStatus(body.data);
      })
      .catch(() => setError('Security settings could not be loaded.'));
  }, []);
  async function enroll() {
    setBusy(true);
    setError('');
    try {
      const response = await auth.request('/auth/mfa/enroll', { method: 'POST' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? 'Sign in again before enrolling.');
      setSecret(body.data.secret);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Enrollment failed.');
    } finally {
      setBusy(false);
    }
  }
  async function verify() {
    setBusy(true);
    setError('');
    try {
      const response = await auth.request('/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, enroll: !!secret }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? 'Check your code and device clock.');
      setSecret('');
      await auth.refresh();
      window.location.assign('/admin');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <p className="eyebrow">Administrator security</p>
      <h2>Two-step verification</h2>
      <p>Use an authenticator app to protect your administrator account.</p>
      {error && <ErrorState>{error}</ErrorState>}
      {!status ? (
        <p role="status">Loading security settings…</p>
      ) : !status.configured ? (
        <p>Authenticator setup is unavailable. Contact the deployment operator.</p>
      ) : status.verified ? (
        <p>Your current session is verified.</p>
      ) : (
        <>
          {!status.enabled && !secret && (
            <>
              <p>Sign in recently, then add a new time-based account in your authenticator.</p>
              <Button
                loading={busy}
                disabled={!status.enrollmentAllowed}
                onClick={() => void enroll()}
              >
                Set up authenticator
              </Button>
              {!status.enrollmentAllowed && (
                <a href="/login" className="text-link">
                  Sign in again to enroll
                </a>
              )}
            </>
          )}
          {secret && (
            <>
              <p>
                Enter this setup key into your authenticator with time-based codes. Keep it private
                and back up your authenticator securely.
              </p>
              <code style={{ overflowWrap: 'anywhere' }}>{secret}</code>
            </>
          )}
          {(status.enabled || secret) && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void verify();
              }}
            >
              <Input
                label="Authenticator code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
              <Button type="submit" variant="primary" loading={busy}>
                Verify code
              </Button>
            </form>
          )}
        </>
      )}
    </Card>
  );
}
