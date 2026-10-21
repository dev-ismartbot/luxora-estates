'use client';

import { useEffect, useState } from 'react';
import {
  FreeLimitUpdateSchema,
  PlanSchema,
  PlanSettingsSchema,
  type Plan,
} from '@luxora/contracts';
import { auth, useAuth } from '../../../components/auth-provider';
import { RoleGate } from '../../../components/role-gate';
import { OperationalChecks } from '../../../components/operational-checks';
import { Button, Card, Input } from '../../../components/ui';

async function data(response: Response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? 'The request could not be completed.');
  return body.data as unknown;
}

export default function AdminSettingsPage() {
  const { session } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [freeLimit, setFreeLimit] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    price: '',
    currency: '',
    propertyLimit: '',
    durationDays: '',
    active: true,
  });
  const refresh = async () => {
    const [planData, settingData] = await Promise.all([
      auth.request('/subscription/admin/plans').then(data),
      auth.request('/subscription/admin/settings').then(data),
    ]);
    setPlans((planData as unknown[]).map((item) => PlanSchema.parse(item)));
    const settings = PlanSettingsSchema.parse(settingData);
    setFreeLimit(settings.freePropertyLimit === null ? '' : String(settings.freePropertyLimit));
  };
  useEffect(() => {
    if (session?.user.role !== 'admin') return;
    let current = true;
    void Promise.all([
      auth.request('/subscription/admin/plans'),
      auth.request('/subscription/admin/settings'),
    ])
      .then(async ([planResponse, settingsResponse]) => {
        const [planData, settingData] = await Promise.all([
          data(planResponse),
          data(settingsResponse),
        ]);
        if (!current) return;
        setPlans((planData as unknown[]).map((item) => PlanSchema.parse(item)));
        const settings = PlanSettingsSchema.parse(settingData);
        setFreeLimit(settings.freePropertyLimit === null ? '' : String(settings.freePropertyLimit));
      })
      .catch((e: unknown) => {
        if (current) setError(e instanceof Error ? e.message : 'Settings could not be loaded.');
      });
    return () => {
      current = false;
    };
  }, [session]);
  async function saveLimit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const value = Number(freeLimit);
      const body = FreeLimitUpdateSchema.parse({ key: 'FREE_PROPERTY_LIMIT', value });
      await data(
        await auth.request('/subscription/admin/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
      );
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The FREE allowance could not be saved.');
    } finally {
      setBusy(false);
    }
  }
  async function createPlan(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = {
        ...form,
        price: form.price,
        propertyLimit: Number(form.propertyLimit),
        durationDays: Number(form.durationDays),
      };
      await data(
        await auth.request('/subscription/admin/plans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
      );
      setForm({
        name: '',
        price: '',
        currency: '',
        propertyLimit: '',
        durationDays: '',
        active: true,
      });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The plan could not be saved.');
    } finally {
      setBusy(false);
    }
  }
  async function updatePlan(plan: Plan, patch: Partial<Plan>) {
    setBusy(true);
    setError('');
    try {
      await data(
        await auth.request(`/subscription/admin/plans/${plan.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        }),
      );
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The plan could not be updated.');
    } finally {
      setBusy(false);
    }
  }
  async function deletePlan(plan: Plan) {
    if (
      !window.confirm(
        `Deactivate “${plan.name}” and move its current subscribers to the configured FREE allowance?`,
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await data(await auth.request(`/subscription/admin/plans/${plan.id}`, { method: 'DELETE' }));
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The plan could not be removed.');
    } finally {
      setBusy(false);
    }
  }
  async function editPlan(plan: Plan) {
    const name = window.prompt('Plan name', plan.name);
    if (name === null) return;
    const price = window.prompt('Price in major currency units', plan.price);
    if (price === null) return;
    const propertyLimit = window.prompt('Property allowance', String(plan.propertyLimit));
    if (propertyLimit === null) return;
    const durationDays = window.prompt('Duration in days', String(plan.durationDays));
    if (durationDays === null) return;
    const currency = window.prompt('Currency (INR, USD, EUR, GBP, AED)', plan.currency);
    if (currency === null) return;
    await updatePlan(plan, {
      name,
      price,
      propertyLimit: Number(propertyLimit),
      durationDays: Number(durationDays),
      currency: currency as Plan['currency'],
    });
  }
  return (
    <RoleGate role="admin" title="Plan and allowance settings">
      <>
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        <Card>
          <h2>FREE listing allowance</h2>
          <p>
            Leave blank until the business allowance is decided. Listing submissions fail closed
            while it is unset.
          </p>
          <form onSubmit={saveLimit}>
            <Input
              label="FREE property limit"
              type="number"
              min="0"
              step="1"
              value={freeLimit}
              onChange={(e) => setFreeLimit(e.target.value)}
            />
            <Button type="submit" disabled={busy || freeLimit === ''}>
              Save allowance
            </Button>
          </form>
        </Card>
        <Card>
          <h2>Configured plans</h2>
          {plans.length ? (
            plans.map((plan) => (
              <section key={plan.id} className="admin-plan-row">
                <h3>{plan.name}</h3>
                <p>
                  {plan.price} {plan.currency} · {plan.propertyLimit} properties ·{' '}
                  {plan.durationDays} days · {plan.active ? 'Active' : 'Inactive'}
                </p>
                <Button variant="secondary" disabled={busy} onClick={() => void editPlan(plan)}>
                  Edit plan
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void updatePlan(plan, { active: !plan.active })}
                >
                  {plan.active ? 'Deactivate' : 'Activate'}
                </Button>
                <Button variant="quiet" disabled={busy} onClick={() => void deletePlan(plan)}>
                  Delete plan
                </Button>
              </section>
            ))
          ) : (
            <p>No plans are configured.</p>
          )}
        </Card>
        <Card>
          <h2>Add a plan</h2>
          <p>
            Actual prices, currency, duration and allowance are business settings; no defaults are
            prefilled.
          </p>
          <form onSubmit={createPlan} className="form-grid">
            <Input
              label="Plan name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              maxLength={120}
            />
            <Input
              label="Price (major currency units)"
              type="number"
              min="0"
              step="any"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              required
            />
            <label>
              Currency
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                required
              >
                <option value="" disabled>
                  Select currency
                </option>
                {['INR', 'USD', 'EUR', 'GBP', 'AED'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <Input
              label="Property allowance"
              type="number"
              min="0"
              step="1"
              value={form.propertyLimit}
              onChange={(e) => setForm({ ...form, propertyLimit: e.target.value })}
              required
            />
            <Input
              label="Duration (days)"
              type="number"
              min="1"
              step="1"
              value={form.durationDays}
              onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
              required
            />
            <Button type="submit" disabled={busy}>
              Add plan
            </Button>
          </form>
        </Card>
        <OperationalChecks />
      </>
    </RoleGate>
  );
}
