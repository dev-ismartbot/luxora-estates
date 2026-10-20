'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { PlanSchema, ProfileSchema, type Plan } from '@luxora/contracts';
import { auth, useAuth } from '../../components/auth-provider';
import { WorkspaceShell } from '../../components/site-shell';
import { Button, Card } from '../../components/ui';

type PaymentOrder = {
  orderId: string;
  providerOrderId: string;
  keyId: string;
  amountMinor: number;
  currency: string;
  plan: { id: string; name: string; propertyLimit: number; durationDays: number };
};
type UnresolvedOrder = {
  orderId: string;
  providerOrderId: string | null;
  status: string;
  plan: Record<string, unknown>;
};
type CheckoutResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type CheckoutOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (result: CheckoutResult) => void;
  modal: { ondismiss: () => void };
};
declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => { open(): void };
  }
}

async function loadCheckout() {
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout]');
    const script = existing ?? document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Secure checkout could not be loaded. Try again.'));
    if (!existing) document.body.append(script);
  });
  if (!window.Razorpay) throw new Error('Secure checkout is unavailable. Try again.');
}

async function readData<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? 'The request could not be completed.');
  return body.data as T;
}

export default function SubscriptionPage() {
  const { session } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentPlanId, setCurrentPlanId] = useState<string | null>(null);
  const [unresolved, setUnresolved] = useState<UnresolvedOrder[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const idempotencyKey = useRef<string | null>(null);

  const loadUnresolved = useCallback(async (): Promise<UnresolvedOrder[]> => {
    if (!session) return [];
    const response = await auth.request('/subscription/orders/unresolved');
    return readData<UnresolvedOrder[]>(response);
  }, [session]);

  useEffect(() => {
    let active = true;
    void auth
      .request('/subscription/plans')
      .then(readData<unknown[]>)
      .then((items) => items.map((item) => PlanSchema.parse(item)))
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

  useEffect(() => {
    let active = true;
    if (session) {
      void auth
        .request('/users/profile')
        .then(readData<unknown>)
        .then((value) => ProfileSchema.parse(value))
        .then((profile) => {
          if (active) setCurrentPlanId(profile.entitlement.planId);
        })
        .catch(() => {
          if (active) setCurrentPlanId(null);
        });
    }
    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    let active = true;
    void loadUnresolved()
      .then((items) => {
        if (active) setUnresolved(items);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error ? reason.message : 'Pending checkout could not be loaded.',
          );
      });
    return () => {
      active = false;
    };
  }, [loadUnresolved]);

  async function verify(orderId: string, callback?: CheckoutResult) {
    const response = await auth.request('/subscription/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        callback
          ? {
              orderId,
              razorpayOrderId: callback.razorpay_order_id,
              razorpayPaymentId: callback.razorpay_payment_id,
              razorpaySignature: callback.razorpay_signature,
            }
          : { orderId },
      ),
    });
    const result = await readData<{ status: 'pending' | 'applied' }>(response);
    if (result.status === 'applied') {
      setMessage('Payment verified and your plan is active.');
      setUnresolved(await loadUnresolved());
      window.location.assign('/sell');
    } else {
      setMessage('Payment is still being confirmed. You can check again below.');
      setUnresolved(await loadUnresolved());
    }
  }

  async function purchase(plan: Plan) {
    if (!session) {
      window.location.assign('/login');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await loadCheckout();
      idempotencyKey.current ??= window.crypto.randomUUID();
      const response = await auth.request('/subscription/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey.current,
        },
        body: JSON.stringify({ planId: plan.id }),
      });
      const order = await readData<PaymentOrder>(response);
      idempotencyKey.current = null;
      setUnresolved((current) => [
        ...current.filter((item) => item.orderId !== order.orderId),
        {
          orderId: order.orderId,
          providerOrderId: order.providerOrderId,
          status: 'pending',
          plan: order.plan,
        },
      ]);
      const Razorpay = window.Razorpay;
      if (!Razorpay) throw new Error('Secure checkout is unavailable. Try again.');
      new Razorpay({
        key: order.keyId,
        amount: order.amountMinor,
        currency: order.currency,
        name: 'Luxora Estates',
        description: order.plan.name,
        order_id: order.providerOrderId,
        handler: (result) => {
          void verify(order.orderId, result)
            .catch((reason: unknown) => {
              setError(
                reason instanceof Error ? reason.message : 'Payment verification could not finish.',
              );
              void loadUnresolved().then(setUnresolved);
            })
            .finally(() => setBusy(false));
        },
        modal: { ondismiss: () => setBusy(false) },
      }).open();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Checkout could not be started.');
      setBusy(false);
      void loadUnresolved().then(setUnresolved);
    }
  }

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
        Choose a configured plan. Your access changes only after the payment provider confirms
        capture.
      </p>
      {!session && (
        <p>
          <a href="/login">Sign in</a> to purchase a plan.
        </p>
      )}
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {unresolved.length > 0 && (
        <Card>
          <h2>Payment confirmation pending</h2>
          <p>We will not start another checkout until the pending payment is reconciled.</p>
          {unresolved.map((order) => (
            <p key={order.orderId}>
              {String(order.plan.name ?? 'Plan')} ·{' '}
              {order.status === 'unknown'
                ? `Provider outcome needs operator reconciliation (reference ${order.orderId}). `
                : `${order.status} `}
              {order.providerOrderId && (
                <Button
                  variant="secondary"
                  loading={busy}
                  onClick={() => {
                    setBusy(true);
                    setError('');
                    void verify(order.orderId)
                      .catch((reason: unknown) =>
                        setError(
                          reason instanceof Error
                            ? reason.message
                            : 'Payment status could not be checked.',
                        ),
                      )
                      .finally(() => setBusy(false));
                  }}
                >
                  Check payment status
                </Button>
              )}
            </p>
          ))}
        </Card>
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
            <Button
              variant="primary"
              loading={busy}
              disabled={
                !session ||
                unresolved.length > 0 ||
                Number(plan.price) <= 0 ||
                currentPlanId === plan.id
              }
              onClick={() => void purchase(plan)}
            >
              {Number(plan.price) <= 0
                ? 'Unavailable for purchase'
                : currentPlanId === plan.id
                  ? 'Current plan'
                  : 'Choose plan'}
            </Button>
          </Card>
        ))}
      </div>
    </WorkspaceShell>
  );
}
