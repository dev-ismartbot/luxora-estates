'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LoginSchema, RegisterSchema, type SignupRole } from '@luxora/contracts';
import { AuthRequestError, roleDestination } from '../lib/auth-client';
import { authBase, auth } from './auth-provider';
import { Button, Input } from './ui';

export function AuthForm({
  role,
  initialError = '',
}: {
  role?: SignupRole;
  initialError?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  async function google() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${authBase}/providers`, { credentials: 'include' });
      const body = await response.json();
      if (!response.ok || !body.data?.google)
        throw new Error(
          'Google sign-in isn’t available right now. Try again later, or use your email and password.',
        );
      window.location.assign(`${authBase}/google${role ? `?role=${role}` : ''}`);
    } catch (failure) {
      setError(
        failure instanceof TypeError
          ? 'We couldn’t connect. Check your internet connection and try again.'
          : failure instanceof Error
            ? failure.message
            : 'We couldn’t start Google sign-in. Please try again.',
      );
      setBusy(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setFields({});
    const form = new FormData(event.currentTarget);
    const input = {
      email: String(form.get('email')),
      password: String(form.get('password')),
      ...(role ? { name: String(form.get('name')), role } : {}),
    };
    const result = (role ? RegisterSchema : LoginSchema).safeParse(input);
    if (!result.success) {
      setError(
        role
          ? 'Check your name and email. Passwords need at least 8 characters, an uppercase letter and a number.'
          : 'Enter a valid email and password.',
      );
      setFields(
        Object.fromEntries(
          result.error.issues.map((issue) => [String(issue.path[0]), ['Check this field.']]),
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const session = await auth.signIn(role ? 'register' : 'login', result.data);
      router.replace(roleDestination(session.user.role));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to sign in. Please try again.');
      if (failure instanceof AuthRequestError) setFields(failure.fields ?? {});
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-panel">
      <p className="auth-eyebrow">Luxora Estates</p>
      <h1>{role ? `Create your ${role} account` : 'Welcome back'}</h1>
      <p>
        {role === 'builder'
          ? 'Create your builder account to submit and manage listings.'
          : role === 'individual'
            ? 'Create an account to save properties and build your shortlist.'
            : 'Sign in to your account.'}
      </p>
      {error && (
        <div className="auth-error" role="alert">
          <p>{error}</p>
          <Button variant="quiet" onClick={() => setError('')} aria-label="Dismiss error">
            Dismiss
          </Button>
        </div>
      )}
      <form onSubmit={submit} aria-busy={busy}>
        {role && (
          <Input
            label="Name"
            id="name"
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={200}
            error={fields.name ? 'Check your name.' : undefined}
          />
        )}
        <Input
          label="Email"
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          error={fields.email ? 'Enter a valid email.' : undefined}
        />
        <Input
          label="Password"
          id="password"
          name="password"
          type="password"
          autoComplete={role ? 'new-password' : 'current-password'}
          required
          minLength={role ? 8 : 1}
          maxLength={1024}
          error={fields.password ? 'Check your password.' : undefined}
          hint={role ? 'At least 8 characters, an uppercase letter and a number.' : undefined}
        />
        <Button variant="primary" type="submit" loading={busy}>
          {busy ? 'Please wait…' : role ? 'Create account' : 'Sign in'}
        </Button>
        {!role && (
          <Link href="/forgot-password" className="text-link">
            Forgot password?
          </Link>
        )}
      </form>
      <Button className="auth-secondary" onClick={google} disabled={busy}>
        Continue with Google
      </Button>
      <div className="auth-account-prompt">
        <div>
          <strong>{role ? 'Already have an account?' : 'New to Luxora Estates?'}</strong>
          <p>{role ? 'Welcome back. Sign in to continue.' : 'Create an account to get started.'}</p>
        </div>
        <Link className="auth-account-link" href={role ? '/login' : '/signup'}>
          {role ? 'Sign in' : 'Create account'} <span aria-hidden="true">→</span>
        </Link>
      </div>
    </main>
  );
}
