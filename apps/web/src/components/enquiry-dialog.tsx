'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { PropertyDetail } from '../lib/discovery';
import { submissionKey, submitPublicForm } from '../lib/public-forms';
import { Button, Dialog, Input, Textarea } from './ui';

export function EnquiryDialog({
  property,
  open,
  onClose,
  onSuccess,
  restoreFocus,
}: {
  property: PropertyDetail;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  restoreFocus?: () => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const key = useRef<{ fingerprint: string; key: string } | null>(null);
  const todayUtc = new Date().toISOString().slice(0, 10);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess(false);
    const input = {
      propertyId: property.id,
      name,
      phone,
      email,
      preferredDate,
      message: message || undefined,
    };
    key.current = submissionKey(key.current, input);
    setPending(true);
    try {
      await submitPublicForm('enquiries', input, key.current.key);
      setSuccess(true);
      onSuccess();
      onClose();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Your viewing request could not be saved. Try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Request a private viewing"
      description={`Send a viewing request for ${property.title}. This does not confirm a time.`}
      restoreFocus={restoreFocus}
    >
      <form className="stacked-form" onSubmit={submit}>
        <Input
          label="Name"
          autoComplete="name"
          required
          minLength={2}
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={pending}
        />
        <Input
          label="Phone"
          autoComplete="tel"
          type="tel"
          required
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          disabled={pending}
        />
        <Input
          label="Email"
          autoComplete="email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={pending}
        />
        <Input
          label="Preferred date"
          type="date"
          min={todayUtc}
          required
          value={preferredDate}
          onChange={(event) => setPreferredDate(event.target.value)}
          disabled={pending}
        />
        <Textarea
          label="Message (optional)"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          disabled={pending}
        />
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="field-hint" role="status">
            Request received. A request is not a confirmed appointment.
          </p>
        )}
        <Button variant="primary" type="submit" loading={pending}>
          Send viewing request
        </Button>
      </form>
    </Dialog>
  );
}
