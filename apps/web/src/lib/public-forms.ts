import {
  AppointmentInputSchema,
  EnquiryInputSchema,
  NewsletterInputSchema,
  PublicFormReceiptSchema,
  NewsletterSubscriptionResponseSchema,
  z,
} from '@luxora/contracts';
import { apiBase } from './api-config';

type FormPath = 'enquiries' | 'appointments' | 'newsletter/subscriptions';
type FormSchema =
  typeof EnquiryInputSchema | typeof AppointmentInputSchema | typeof NewsletterInputSchema;
type FormValue = z.infer<FormSchema>;

export async function submitPublicForm<T extends FormValue>(
  path: FormPath,
  input: T,
  idempotencyKey: string,
) {
  const response = await fetch(`${apiBase}/${path}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(input),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload
        ? (payload.error as { message?: unknown })?.message
        : null;
    throw new Error(
      typeof message === 'string' ? message : 'Your request could not be saved. Try again.',
    );
  }
  const data =
    payload && typeof payload === 'object' && 'data' in payload ? payload.data : undefined;
  return path === 'newsletter/subscriptions'
    ? NewsletterSubscriptionResponseSchema.parse(data)
    : PublicFormReceiptSchema.parse(data);
}

export function submissionKey<T>(previous: { fingerprint: string; key: string } | null, input: T) {
  const fingerprint = JSON.stringify(input);
  return previous?.fingerprint === fingerprint
    ? previous
    : { fingerprint, key: crypto.randomUUID() };
}
