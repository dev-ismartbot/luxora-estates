'use client';

import { useEffect, useState } from 'react';
import { HealthResponseSchema } from '@luxora/contracts';

type State = 'loading' | 'available' | 'unavailable';

export function ServiceStatus() {
  const [state, setState] = useState<State>('loading');
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    async function check() {
      try {
        const base = process.env.NEXT_PUBLIC_API_URL!.replace(/\/$/, '');
        const response = await fetch(`${base}/health`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok) throw new Error('Service unavailable');
        HealthResponseSchema.parse(await response.json());
        if (active) setState('available');
      } catch {
        if (active) setState('unavailable');
      } finally {
        clearTimeout(timer);
      }
    }
    void check();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  return (
    <p role="status" aria-live="polite" className="text-sm text-muted">
      Service status:{' '}
      {state === 'loading'
        ? 'Checking connection…'
        : state === 'available'
          ? 'Available'
          : 'Temporarily unavailable'}
    </p>
  );
}
