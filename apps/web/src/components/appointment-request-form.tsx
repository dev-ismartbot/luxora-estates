'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Button, Input, Select, Textarea } from './ui';
import { submissionKey, submitPublicForm } from '../lib/public-forms';

export function AppointmentRequestForm({
  propertyId,
  onSuccess,
}: {
  propertyId: string;
  onSuccess: () => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [visitType, setVisitType] = useState<'site_visit' | 'video_tour'>('site_visit');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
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
      propertyId,
      visitType,
      date,
      time: time || undefined,
      name,
      phone,
      email: email || undefined,
      notes: notes || undefined,
    };
    key.current = submissionKey(key.current, input);
    setPending(true);
    try {
      await submitPublicForm('appointments', input, key.current.key);
      setSuccess(true);
      onSuccess();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'The visit request could not be saved. Try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="stacked-form" onSubmit={submit}>
      <Select
        label="Visit type"
        value={visitType}
        onChange={(event) => setVisitType(event.target.value as typeof visitType)}
        disabled={pending}
      >
        <option value="site_visit">Site visit</option>
        <option value="video_tour">Video tour</option>
      </Select>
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
        label="Email (optional)"
        autoComplete="email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={pending}
      />
      <div className="form-columns">
        <Input
          label="Preferred date"
          type="date"
          min={todayUtc}
          required
          value={date}
          onChange={(event) => setDate(event.target.value)}
          disabled={pending}
        />
        <Input
          label="Preferred time (optional)"
          type="time"
          value={time}
          onChange={(event) => setTime(event.target.value)}
          disabled={pending}
        />
      </div>
      <Textarea
        label="Notes (optional)"
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        disabled={pending}
      />
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="field-hint" role="status">
          Request received. This is a preference, not a confirmed appointment.
        </p>
      )}
      <Button variant="primary" type="submit" loading={pending}>
        Request a visit
      </Button>
    </form>
  );
}
