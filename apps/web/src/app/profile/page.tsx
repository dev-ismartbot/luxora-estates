'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  OwnedPropertySchema,
  ProfileSchema,
  UploadedMediaSchema,
  type OwnedProperty,
  type Profile,
} from '@luxora/contracts';
import { apiBase, auth, useAuth } from '../../components/auth-provider';
import { WorkspaceShell } from '../../components/site-shell';
import { FavoriteButton, useFavorites } from '../../components/favorites';
import { PropertyCards } from '../../components/property-cards';
import { Badge, Button, Card, Input, Textarea, useToast } from '../../components/ui';

async function readData<T>(response: Response, parse: (value: unknown) => T): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? 'The request could not be completed.');
  return parse(body.data);
}

export default function ProfilePage() {
  const { session, ready } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const favorites = useFavorites();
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
  const [properties, setProperties] = useState<OwnedProperty[]>([]);
  const [propertiesOwnerId, setPropertiesOwnerId] = useState<string | null>(null);
  const [propertiesError, setPropertiesError] = useState('');
  const [propertiesLoading, setPropertiesLoading] = useState(true);

  useEffect(() => {
    if (ready && !session) router.replace('/login');
    if (ready && session) {
      let active = true;
      if (session.user.role === 'builder') {
        auth
          .request('/properties/my-properties')
          .then((response) =>
            readData(response, (value) => {
              if (!Array.isArray(value)) throw new Error('Unexpected listing response.');
              return value.map((item) => OwnedPropertySchema.parse(item));
            }),
          )
          .then((value) => {
            if (active) {
              setProperties(value);
              setPropertiesOwnerId(session.user.id);
            }
          })
          .catch((reason: unknown) => {
            if (active) {
              setPropertiesError(
                reason instanceof Error ? reason.message : 'Listings could not be loaded.',
              );
              setPropertiesOwnerId(session.user.id);
            }
          })
          .finally(() => {
            if (active) setPropertiesLoading(false);
          });
      }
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

  async function requestDeletion(property: OwnedProperty) {
    if (!window.confirm(`Request removal of “${property.title}” from your listings?`)) return;
    const reason = window.prompt('Optional reason for this removal request:') ?? '';
    try {
      const updated = await readData(
        await auth.request(`/properties/request-delete/${property.id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...(reason.trim() ? { reason: reason.trim() } : {}) }),
        }),
        (value) => OwnedPropertySchema.parse(value),
      );
      setProperties((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast('Removal request sent for review.', 'success');
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : 'Removal request could not be sent.';
      setPropertiesError(message);
      toast(message, 'error');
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
        <section aria-labelledby="entitlement-heading">
          <h2 id="entitlement-heading">Listing allowance</h2>
          {profile?.entitlement.configured ? (
            <p>
              {profile.entitlement.planName}: {profile.entitlement.used} of{' '}
              {profile.entitlement.limit} used
              {profile.entitlement.expiresAt
                ? ` · Access ends ${new Date(profile.entitlement.expiresAt).toLocaleDateString()}`
                : ''}
            </p>
          ) : (
            <p>
              Listing allowance is not configured yet. New listing submissions are unavailable until
              it is set.
            </p>
          )}
        </section>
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
        <section className="profile-listings" aria-labelledby="saved-homes-title">
          <h2 id="saved-homes-title">Saved homes</h2>
          {!favorites.ready && <p role="status">Loading saved homes…</p>}
          {favorites.error && (
            <p role="alert" className="field-error">
              {favorites.error}
            </p>
          )}
          {favorites.ready && !favorites.error && favorites.items.length === 0 && (
            <p className="muted">You have not saved any homes yet.</p>
          )}
          {favorites.items.some((item) => item.property) && (
            <PropertyCards
              properties={favorites.items.flatMap((item) => (item.property ? [item.property] : []))}
            />
          )}
          {favorites.items
            .filter((item) => item.unavailable)
            .map((item) => (
              <article className="card listing-row unavailable-favorite" key={item.propertyId}>
                <div>
                  <h3>Saved property unavailable</h3>
                  <p>This listing is no longer available.</p>
                </div>
                <FavoriteButton propertyId={item.propertyId} />
              </article>
            ))}
        </section>
        {profile?.role === 'builder' && (
          <section className="profile-listings" aria-labelledby="my-listings-title">
            <h2 id="my-listings-title">My listings</h2>
            {(propertiesLoading || propertiesOwnerId !== session.user.id) && (
              <p role="status">Loading your listings…</p>
            )}
            {propertiesOwnerId === session.user.id && propertiesError && (
              <p className="field-error" role="alert">
                {propertiesError}
              </p>
            )}
            {!propertiesLoading &&
              propertiesOwnerId === session.user.id &&
              !propertiesError &&
              properties.length === 0 && (
                <p className="muted">You have not submitted any listings yet.</p>
              )}
            {propertiesOwnerId === session.user.id &&
              properties.map((item) => (
                <article className="card listing-row" key={item.id}>
                  <div>
                    <h3>{item.title}</h3>
                    <p>
                      {item.city}, {item.country}
                    </p>
                    <Badge
                      tone={
                        item.status === 'available'
                          ? 'success'
                          : item.status === 'rejected'
                            ? 'error'
                            : 'pending'
                      }
                    >
                      {item.status.replaceAll('_', ' ')}
                    </Badge>
                    {item.pendingEdit && <p>Changes waiting for admin review.</p>}
                    {item.pendingDeletion && (
                      <p>
                        Removal waiting for admin review
                        {item.deletionReason ? `: ${item.deletionReason}` : '.'}
                      </p>
                    )}
                  </div>
                  <div className="listing-actions">
                    {!item.pendingEdit && !item.pendingDeletion && (
                      <Link className="button button-secondary" href={`/edit-property/${item.id}`}>
                        Request edit
                      </Link>
                    )}
                    {!item.pendingDeletion && (
                      <Button
                        variant="danger"
                        disabled={item.pendingEdit}
                        onClick={() => void requestDeletion(item)}
                      >
                        Request removal
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            <Link className="button button-primary" href="/sell">
              Create a listing
            </Link>
          </section>
        )}
      </Card>
    </WorkspaceShell>
  );
}
