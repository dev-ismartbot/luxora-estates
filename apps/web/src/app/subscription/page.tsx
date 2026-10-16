'use client';

import { useEffect, useState } from 'react';
import { PlanSchema, type Plan } from '@luxora/contracts';
import { auth, useAuth } from '../../components/auth-provider';
import { WorkspaceShell } from '../../components/site-shell';
import { Card } from '../../components/ui';

export default function SubscriptionPage() {
  const { session } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void auth
      .request('/subscription/plans')
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error?.message ?? 'Plans could not be loaded.');
        return (body.data as unknown[]).map((item) => PlanSchema.parse(item));
      })
      .then((items) => {
        if (active) setPlans(items);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(reason instanceof Error ? reason.message : 'Plans could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <WorkspaceShell kind="account" title="Plans">
      {session && (
        <Card>
          <h2>Your listing access</h2>
          <p>
            See your current allowance and expiry in <a href="/profile">your profile</a>.
          </p>
        </Card>
      )}
      <p>
        Plans show only configured active terms. Checkout will be available after payment
        verification is implemented.
      </p>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      {plans.length === 0 && !error && (
        <Card>
          <p>No active plans are configured.</p>
        </Card>
      )}
      <div className="card-grid">
        {plans.map((plan) => (
          <Card key={plan.id}>
            <h2>{plan.name}</h2>
            <p>
              {plan.price} {plan.currency}
            </p>
            <p>
              {plan.propertyLimit} property slots for {plan.durationDays} days
            </p>
            <p>Plan information only. Purchases are not enabled yet.</p>
          </Card>
        ))}
      </div>
    </WorkspaceShell>
  );
}
