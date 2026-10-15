'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProfileSchema, UploadedMediaSchema, type Profile } from '@luxora/contracts';
import { apiBase, auth, useAuth } from '../../components/auth-provider';
import { WorkspaceShell } from '../../components/site-shell';
import { Button, Card, Input, Textarea, useToast } from '../../components/ui';

async function readData<T>(response: Response, parse: (value: unknown) => T): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? 'The request could not be completed.');
  return parse(body.data);
}

export default function ProfilePage() {
  const { session, ready } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [company, setCompany] = useState('');
  const [specializations, setSpecializations] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (ready && !session) router.replace('/login');
    if (ready && session) {
      let active = true;
      auth
        .request('/users/profile')
        .then((response) => readData(response, (value) => ProfileSchema.parse(value)))
        .then((value) => {
          if (!active) return;
          setProfile(value);
          setName(value.name);
          setPhone(value.phone ?? '');
          setBio(value.bio ?? '');
          setCompany(value.company ?? '');
          setSpecializations(value.specializations.join(', '));
        })
        .catch((reason: unknown) => {
          if (active)
            setError(reason instanceof Error ? reason.message : 'Profile could not be loaded.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }
  }, [ready, session, router]);

  async function save() {
    if (!profile) return;
    setSaving(true);
    setError('');
    try {
      const response = await auth.request('/users/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone: phone || null,
          bio: bio || null,
          ...(profile.role === 'builder'
            ? {
                company: company || null,
                specializations: specializations
                  .split(',')
                  .map((item) => item.trim())
                  .filter(Boolean),
              }
            : {}),
        }),
      });
      const next = await readData(response, (value) => ProfileSchema.parse(value));
      setProfile(next);
      auth.updateName(next.name);
      toast('Profile saved.', 'success');
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Profile could not be saved.';
      setError(message);
      toast(message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(file: File | undefined) {
    if (!file || !profile) return;
    if (file.size >= 5 * 1024 * 1024) {
      setError('Choose a profile image smaller than 5 MB.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const form = new FormData();
      form.set('purpose', 'profile-photo');
      form.set('file', file);
      const uploaded = await readData(
        await auth.request('/api/upload', { method: 'POST', body: form }),
        (value) => UploadedMediaSchema.parse(value),
      );
      const updated = await readData(
        await auth.request('/users/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photoMediaId: uploaded.mediaId }),
        }),
        (value) => ProfileSchema.parse(value),
      );
      setProfile(updated);
      toast('Profile photo updated.', 'success');
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Photo could not be uploaded.';
      setError(message);
      toast(message, 'error');
    } finally {
      setUploading(false);
    }
  }

  if (!ready || !session || loading)
    return (
      <main className="auth-panel" role="status">
        Loading profile…
      </main>
    );

  return (
    <WorkspaceShell kind="account" title="Your profile">
      <Card className="profile-card">
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        {profile?.photoUrl && (
          <Image
            src={new URL(profile.photoUrl, `${apiBase}/`).toString()}
            alt="Profile photo"
            width={120}
            height={120}
            unoptimized
          />
        )}
        <Input
          label="Name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={200}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Input label="Email" type="email" value={profile?.email ?? ''} readOnly />
        <Input
          label="Phone"
          autoComplete="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
        <Textarea
          label="Bio"
          maxLength={500}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
        />
        {profile?.role === 'builder' && (
          <>
            <Input
              label="Company"
              autoComplete="organization"
              value={company}
              onChange={(event) => setCompany(event.target.value)}
            />
            <Input
              label="Specializations"
              hint="Separate entries with commas."
              value={specializations}
              onChange={(event) => setSpecializations(event.target.value)}
            />
          </>
        )}
        <Input
          label="Profile photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hint="JPEG, PNG or WebP, smaller than 5 MB."
          disabled={uploading}
          onChange={(event) => void uploadPhoto(event.target.files?.[0])}
        />
        {uploading && <p role="status">Uploading photo…</p>}
        <Button variant="primary" loading={saving} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save profile'}
        </Button>
      </Card>
    </WorkspaceShell>
  );
}
