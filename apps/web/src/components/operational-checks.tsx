'use client';
import { useEffect, useState } from 'react';
import { auth } from './auth-provider';
import { Button, Card } from './ui';
export function OperationalChecks() {
  const [checks, setChecks] = useState<Record<string, boolean | string> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  async function load() {
    setLoading(true);
    try {
      const response = await auth.request('/health/diagnostics');
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? 'Diagnostics unavailable.');
      setChecks(body.data);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Diagnostics unavailable.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    queueMicrotask(() => void load());
  }, []);
  return (
    <Card>
      <h2>Runtime configuration</h2>
      <p>
        These checks show configuration presence and database readiness. Provider credentials still
        need real integration checks.
      </p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {loading && !checks && <p role="status">Checking service configuration…</p>}
      <dl className="specification-grid">
        {checks &&
          Object.entries(checks).map(([key, value]) => (
            <div key={key}>
              <dt>{key.replace(/([A-Z])/g, ' $1')}</dt>
              <dd>
                {typeof value === 'boolean'
                  ? value
                    ? 'Configured / ready'
                    : 'Needs attention'
                  : value}
              </dd>
            </div>
          ))}
      </dl>
      <Button loading={loading} onClick={() => void load()}>
        Refresh checks
      </Button>
    </Card>
  );
}
