'use client';

import { useEffect, useState } from 'react';
import {
  FreeLimitUpdateSchema,
  PlanSchema,
  PlanCreateSchema,
  PlanSettingsSchema,
  type Plan,
} from '@luxora/contracts';
import { auth, useAuth } from '../../../components/auth-provider';
import { RoleGate } from '../../../components/role-gate';
import { Button, Card, Input, Select, Dialog, Skeleton } from '../../../components/ui';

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
  const [editing, setEditing] = useState<Plan | null>(null);
  const [deleting, setDeleting] = useState<Plan | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [loading, setLoading] = useState(true);
  const [editError, setEditError] = useState('');
  const [success, setSuccess] = useState('');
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
      })
      .finally(() => current && setLoading(false));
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
      const result = PlanCreateSchema.safeParse({
        ...form,
        price: form.price,
        propertyLimit: Number(form.propertyLimit),
        durationDays: Number(form.durationDays),
      });
      if (!result.success)
        throw new Error(
          'Check all fields. Use a valid price, whole-number allowance and duration of 1 to 36,500 days.',
        );
      const body = result.data;
      await data(
        await auth.request('/subscription/admin/plans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
      );
      setSuccess('Plan created.');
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
    setBusy(true);
    setDeleteError('');
    try {
      await data(await auth.request(`/subscription/admin/plans/${plan.id}`, { method: 'DELETE' }));
      setDeleting(null);
      await refresh();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'The plan could not be removed.');
    } finally {
      setBusy(false);
    }
  }
  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setEditError('');
    try {
      const result = PlanCreateSchema.safeParse({
        ...form,
        propertyLimit: Number(form.propertyLimit),
        durationDays: Number(form.durationDays),
      });
      if (!result.success)
        throw new Error(
          'Check all fields. Use a valid price, whole-number allowance and duration of 1 to 36,500 days.',
        );
      await data(
        await auth.request(`/subscription/admin/plans/${editing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(result.data),
        }),
      );
      setEditing(null);
      resetForm();
      setSuccess('Plan updated.');
      await refresh();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : 'The plan could not be updated.');
    } finally {
      setBusy(false);
    }
  }
  function resetForm() {
    setForm({
      name: '',
      price: '',
      currency: '',
      propertyLimit: '',
      durationDays: '',
      active: true,
    });
  }
  function closeEditor() {
    if (!busy) {
      setEditing(null);
      resetForm();
    }
  }
  const planFields = (
    <fieldset className="plan-fields" disabled={busy}>
      <legend className="sr-only">Plan details</legend>{' '}
      <Input
        label="Plan name"
        className="plan-name-input"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        required
        maxLength={120}
      />
      <Input
        label="Price"
        hint="Amount in the selected currency."
        type="number"
        min="0"
        step="any"
        value={form.price}
        onChange={(e) => setForm({ ...form, price: e.target.value })}
        required
      />
      <Select
        label="Currency"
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
      </Select>
      <Input
        label="Listing allowance"
        hint="Maximum listings included in this plan."
        type="number"
        min="0"
        step="1"
        value={form.propertyLimit}
        onChange={(e) => setForm({ ...form, propertyLimit: e.target.value })}
        required
      />
      <Input
        label="Duration (days)"
        hint="How long the plan remains valid."
        max="36500"
        type="number"
        min="1"
        step="1"
        value={form.durationDays}
        onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
        required
      />
    </fieldset>
  );
  return (
    <RoleGate role="admin" title="Plan and allowance settings">
      {loading ? (
        <Skeleton label="Loading plans and listing allowance" />
      ) : (
        <>
          {success && (
            <p role="status" className="plan-success">
              {success}
            </p>
          )}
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
          <Card className="admin-plans-card">
            <div className="admin-plans-heading">
              <div>
                <p className="admin-plans-kicker">SUBSCRIPTION MANAGEMENT</p>
                <h2>Configured plans</h2>
                <p>Review the terms and availability of your listing plans.</p>
              </div>
              <span>
                {plans.length} {plans.length === 1 ? 'plan' : 'plans'}
              </span>
            </div>
            {plans.length ? (
              plans.map((plan) => (
                <section key={plan.id} className="admin-plan-row">
                  <div className="admin-plan-top">
                    <div>
                      <span className="admin-plan-label">PLAN NAME</span>
                      <h3>{plan.name}</h3>
                    </div>
                    <span
                      className={`admin-plan-status ${plan.active ? 'is-active' : 'is-inactive'}`}
                    >
                      <span aria-hidden="true" />
                      {plan.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <dl className="admin-plan-metrics">
                    <div>
                      <dt>PRICE</dt>
                      <dd>
                        {plan.price} <span>{plan.currency}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>LISTING ALLOWANCE</dt>
                      <dd>
                        {plan.propertyLimit}{' '}
                        <span>{plan.propertyLimit === 1 ? 'property' : 'properties'}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>DURATION</dt>
                      <dd>
                        {plan.durationDays} <span>{plan.durationDays === 1 ? 'day' : 'days'}</span>
                      </dd>
                    </div>
                  </dl>
                  <div className="admin-plan-actions">
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => {
                        setEditError('');
                        setEditing(plan);
                        setForm({
                          name: plan.name,
                          price: plan.price,
                          currency: plan.currency,
                          propertyLimit: String(plan.propertyLimit),
                          durationDays: String(plan.durationDays),
                          active: plan.active,
                        });
                      }}
                    >
                      Edit plan
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void updatePlan(plan, { active: !plan.active })}
                    >
                      {plan.active ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button
                      variant="danger"
                      disabled={busy}
                      onClick={() => {
                        setDeleteError('');
                        setDeleting(plan);
                      }}
                    >
                      Delete plan
                    </Button>
                  </div>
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
            {!editing && (
              <form onSubmit={createPlan} className="plan-form">
                {planFields}
                <div className="plan-form-actions">
                  <p>The plan becomes available when created.</p>
                  <Button variant="primary" type="submit" loading={busy}>
                    Create plan
                  </Button>
                </div>
              </form>
            )}
            {editing && <p>Close the plan editor to create a new plan.</p>}
          </Card>
          <Dialog
            open={Boolean(editing)}
            onClose={closeEditor}
            title="Edit plan"
            description="Review the pricing, listing allowance and duration before saving."
            className="plan-edit-dialog"
            initialFocus="input"
          >
            <form onSubmit={saveEdit} className="plan-form">
              {editError && (
                <p role="alert" className="field-error">
                  {editError}
                </p>
              )}
              {planFields}
              <div className="plan-form-actions">
                <Button disabled={busy} onClick={closeEditor}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" loading={busy}>
                  Save changes
                </Button>
              </div>
            </form>
          </Dialog>
          <Dialog
            open={deleting !== null}
            onClose={() => !busy && setDeleting(null)}
            title="Remove listing plan?"
            description={
              deleting
                ? `Remove “${deleting.name}” and move its current subscribers to the configured free allowance.`
                : undefined
            }
          >
            <p>Review the impact on current subscribers before continuing.</p>
            {deleteError && (
              <p className="field-error" role="alert">
                {deleteError}
              </p>
            )}
            <div className="dialog-actions">
              <Button disabled={busy} onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={busy}
                onClick={() => deleting && void deletePlan(deleting)}
              >
                Remove plan
              </Button>
            </div>
          </Dialog>
        </>
      )}
    </RoleGate>
  );
}
