'use client';
import { ListingLifecycle } from '../../components/listing-lifecycle';
import { MediaPreview } from '../../components/listing-media-manager';
import { formatListingPrice } from '../../lib/price';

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
import { FavoriteButton, useFavorites } from '../../components/favorites';
import { PropertyCards } from '../../components/property-cards';
import { Badge, Button, Card, Input, Textarea, Dialog, useToast } from '../../components/ui';
import { Avatar, AvatarFallback, AvatarImage } from '../../components/ui/avatar';
import { WorkspaceShell } from '../../components/site-shell';
import { Bookmark, Building2, ArrowRight, Compass, Layers3, WalletCards } from 'lucide-react';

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
  const [listingPage, setListingPage] = useState(1);
  const [listingTotal, setListingTotal] = useState(0);
  const [properties, setProperties] = useState<OwnedProperty[]>([]);
  const [propertiesOwnerId, setPropertiesOwnerId] = useState<string | null>(null);
  const [propertiesError, setPropertiesError] = useState('');
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState<OwnedProperty | null>(null);
  const [previewing, setPreviewing] = useState<OwnedProperty | null>(null);
  const [removalReason, setRemovalReason] = useState('');
  const [removalBusy, setRemovalBusy] = useState(false);
  const [removalError, setRemovalError] = useState('');

  useEffect(() => {
    if (ready && !session) router.replace('/login');
    if (ready && session) {
      let active = true;
      if (session.user.role === 'builder') {
        auth
          .request(`/properties/management-page?page=${listingPage}&limit=20`)
          .then((response) =>
            readData(response, (value) => {
              const result = value as { items: unknown[]; pagination: { total: number } };
              setListingTotal(result.pagination.total);
              return result.items.map((item) => OwnedPropertySchema.parse(item));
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
  }, [ready, session, router, listingPage]);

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
      setEditing(false);
      toast('Profile saved.', 'success');
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Profile could not be saved.';
      setError(message);
      toast(message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function cancelEdit() {
    if (!profile) return;
    setName(profile.name);
    setPhone(profile.phone ?? '');
    setBio(profile.bio ?? '');
    setCompany(profile.company ?? '');
    setSpecializations(profile.specializations.join(', '));
    setError('');
    setEditing(false);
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
    const reason = removalReason;
    setRemovalBusy(true);
    setRemovalError('');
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
      setRemoving(null);
      setRemovalReason('');
      toast('Removal request sent for review.', 'success');
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : 'Removal request could not be sent.';
      setRemovalError(message);
      toast(message, 'error');
    } finally {
      setRemovalBusy(false);
    }
  }

  if (!ready || !session || loading)
    return (
      <main className="auth-panel" role="status">
        Loading profile…
      </main>
    );

  const isAdmin = profile?.role === 'admin';
  const isProfessional = isAdmin || profile?.role === 'builder';
  const ProfileContainer = isProfessional ? 'section' : 'main';
  const content = (
    <ProfileContainer className={`profile-page${isProfessional ? ' profile-page-workspace' : ''}`}>
      {!isProfessional && (
        <header className="profile-page-heading">
          <p className="eyebrow">
            {profile?.role === 'builder' ? 'YOUR ACCOUNT / PROPERTY PROFESSIONAL' : 'YOUR ACCOUNT'}
          </p>
          <h1>{profile?.role === 'builder' ? 'Your builder profile' : 'Your profile'}</h1>
          <p>
            {profile?.role === 'builder'
              ? 'Manage your professional details and keep your listings in one place.'
              : 'Your personal details, saved listings and account activity in one place.'}
          </p>
        </header>
      )}
      {isProfessional && (
        <p className="admin-profile-intro">
          {isAdmin
            ? 'Your personal details and administration shortcuts.'
            : 'Manage your professional details, listing allowance and property activity.'}
        </p>
      )}
      <div
        className={`profile-dashboard${profile?.role === 'builder' ? ' profile-dashboard-builder' : ''}`}
      >
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        <Card className="profile-overview profile-grid-overview">
          <div className="profile-overview-top" id="profile-overview">
            <Avatar className="profile-avatar" size="lg">
              <AvatarImage
                src={
                  profile?.photoUrl
                    ? new URL(profile.photoUrl, `${apiBase}/`).toString()
                    : undefined
                }
                alt=""
              />
              <AvatarFallback>
                {profile?.name.trim().slice(0, 1).toUpperCase() || 'U'}
              </AvatarFallback>
            </Avatar>
            <div className="profile-identity">
              <p className="eyebrow">
                {isAdmin ? 'Administrator' : profile?.role === 'builder' ? 'Builder' : 'Individual'}
              </p>
              <h2>{profile?.name}</h2>
              {profile?.company && <p>{profile.company}</p>}
            </div>
            {!editing && (
              <Button
                variant="secondary"
                onClick={() => {
                  setEditing(true);
                  setError('');
                }}
              >
                Edit profile
              </Button>
            )}
          </div>
          {!editing ? (
            <>
              <dl className="profile-details">
                <div>
                  <dt>Email</dt>
                  <dd>{profile?.email}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{profile?.phone || 'Not added'}</dd>
                </div>
                {profile?.role === 'builder' && (
                  <div>
                    <dt>Specializations</dt>
                    <dd>
                      {profile.specializations.length
                        ? profile.specializations.join(', ')
                        : 'Not added'}
                    </dd>
                  </div>
                )}
              </dl>
              {profile?.bio && <p className="profile-bio">{profile.bio}</p>}
              <p className="profile-photo-note">To change your portrait, edit your profile.</p>
            </>
          ) : (
            <form
              className="profile-edit-panel"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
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
                hint="JPEG, PNG or WebP, smaller than 5 MB. Your photo is saved immediately after upload."
                disabled={uploading}
                onChange={(event) => void uploadPhoto(event.target.files?.[0])}
              />
              {uploading && <p role="status">Uploading photo…</p>}
              <div className="profile-edit-actions">
                <Button variant="primary" type="submit" disabled={saving || uploading}>
                  {saving ? 'Saving…' : 'Save changes'}
                </Button>
                <Button variant="quiet" disabled={saving || uploading} onClick={cancelEdit}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </Card>
        {profile?.role === 'builder' && (
          <Card className="profile-allowance profile-grid-allowance">
            <p className="eyebrow">Your plan</p>
            <h2 id="entitlement-heading">Listing allowance</h2>
            {profile.entitlement.configured && profile.entitlement.limit !== null ? (
              <p>
                {profile.entitlement.planName} · {profile.entitlement.used} of{' '}
                {profile.entitlement.limit} listings used
                {profile.entitlement.expiresAt
                  ? ` · Access ends ${new Date(profile.entitlement.expiresAt).toLocaleDateString()}`
                  : ''}
              </p>
            ) : (
              <p>Listing allowance is not configured yet. Contact support for plan availability.</p>
            )}
          </Card>
        )}
        {profile?.role === 'builder' && (
          <Card className="profile-section-card profile-grid-listings">
            <section className="profile-listings" aria-labelledby="my-listings-title">
              <div className="profile-section-heading">
                <div>
                  <p className="eyebrow">PROPERTY ACTIVITY</p>
                  <h2 id="my-listings-title">My listings</h2>
                </div>
                {propertiesOwnerId === session.user.id && properties.length > 0 && (
                  <span className="profile-section-count">{listingTotal} total</span>
                )}
              </div>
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
                  <div className="profile-empty-state">
                    <span className="profile-empty-icon" aria-hidden="true">
                      <Building2 />
                    </span>
                    <div>
                      <h3>Your property activity will appear here</h3>
                      <p>
                        Submitted properties and their review status will be collected in this
                        space.
                      </p>
                      {profile?.entitlement.configured &&
                      profile.entitlement.limit !== null &&
                      profile.entitlement.used < profile.entitlement.limit ? (
                        <Link className="profile-empty-link" href="/sell">
                          Submit a property <ArrowRight aria-hidden="true" />
                        </Link>
                      ) : (
                        <p className="profile-empty-note">
                          Listing submission is currently unavailable.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              {listingTotal > 20 && (
                <nav className="pagination" aria-label="Your listing pages">
                  <Button
                    disabled={listingPage === 1}
                    onClick={() => setListingPage((value) => value - 1)}
                  >
                    Previous
                  </Button>
                  <span>
                    Page {listingPage} of {Math.ceil(listingTotal / 20)}
                  </span>
                  <Button
                    disabled={listingPage * 20 >= listingTotal}
                    onClick={() => setListingPage((value) => value + 1)}
                  >
                    Next
                  </Button>
                </nav>
              )}
              {propertiesOwnerId === session.user.id &&
                properties.map((item) => (
                  <article className="card listing-row profile-property-row" key={item.id}>
                    <div className="profile-property-image">
                      {item.media.find((media) => media.kind === 'image') ? (
                        <MediaPreview
                          url={item.media.find((media) => media.kind === 'image')!.url}
                          kind="image"
                          label={item.title}
                        />
                      ) : (
                        <Building2 aria-label="No property photo" />
                      )}
                    </div>
                    <div className="profile-property-details">
                      <span className="profile-property-type">
                        {item.propertyType || 'PROPERTY'}
                      </span>
                      <h3>
                        {item.status === 'available' && !item.pendingDeletion ? (
                          <Link className="profile-property-link" href={`/property/${item.id}`}>
                            {item.title}
                          </Link>
                        ) : item.status === 'pending' ||
                          item.pendingDeletion ||
                          item.status === 'deletion_pending' ? (
                          <button
                            type="button"
                            className="profile-property-link profile-property-preview-trigger"
                            onClick={() => setPreviewing(item)}
                          >
                            {item.title}
                            <span className="sr-only">, preview listing</span>
                          </button>
                        ) : (
                          item.title
                        )}
                      </h3>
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
                    <div className="listing-actions profile-property-actions">
                      <ListingLifecycle
                        property={item}
                        onChanged={() => window.location.reload()}
                      />
                      {!item.pendingEdit && !item.pendingDeletion && (
                        <Link
                          className="button button-secondary"
                          href={`/edit-property/${item.id}`}
                        >
                          Request edit
                        </Link>
                      )}
                      {!item.pendingDeletion && (
                        <Button
                          variant="danger"
                          disabled={item.pendingEdit}
                          onClick={() => {
                            setRemovalReason('');
                            setRemovalError('');
                            setRemoving(item);
                          }}
                        >
                          Request removal
                        </Button>
                      )}
                    </div>
                  </article>
                ))}
              {properties.length > 0 &&
                profile?.entitlement.configured &&
                profile.entitlement.limit !== null &&
                profile.entitlement.used < profile.entitlement.limit && (
                  <Link className="button button-primary profile-listing-cta" href="/sell">
                    Submit a property
                  </Link>
                )}
            </section>
          </Card>
        )}
        <Card className="profile-related-card profile-grid-related">
          <p className="eyebrow">
            {isAdmin
              ? 'ADMINISTRATION'
              : profile?.role === 'builder'
                ? 'YOUR WORKSPACE'
                : 'CURATED FOR YOU'}
          </p>
          <h2>
            {isAdmin
              ? 'Workspace shortcuts'
              : profile?.role === 'builder'
                ? 'Manage your work'
                : 'Find somewhere extraordinary'}
          </h2>
          <p>
            {isAdmin
              ? 'Access platform management.'
              : profile?.role === 'builder'
                ? 'Keep your portfolio and account details up to date.'
                : 'Explore properties and save the listings that interest you.'}
          </p>
          <div className="profile-related-links">
            {isAdmin ? (
              <>
                <Link href="/admin">
                  <Layers3 aria-hidden="true" /> Dashboard overview{' '}
                  <ArrowRight aria-hidden="true" />
                </Link>
                <Link href="/admin/users">
                  <Building2 aria-hidden="true" /> Manage accounts <ArrowRight aria-hidden="true" />
                </Link>
              </>
            ) : profile?.role === 'builder' ? (
              <>
                <Link href="/subscription">
                  <WalletCards aria-hidden="true" /> Plans <ArrowRight aria-hidden="true" />
                </Link>
                {profile.entitlement.configured &&
                  profile.entitlement.limit !== null &&
                  profile.entitlement.used < profile.entitlement.limit && (
                    <Link href="/sell">
                      <Building2 aria-hidden="true" /> Submit a property{' '}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  )}
                <Link href="#profile-overview">
                  <Bookmark aria-hidden="true" /> Profile details <ArrowRight aria-hidden="true" />
                </Link>
              </>
            ) : (
              <Link href="/just-for-you">
                <Compass aria-hidden="true" /> Explore properties <ArrowRight aria-hidden="true" />
              </Link>
            )}
          </div>
        </Card>
        <Card className="profile-section-card profile-grid-saved">
          <section className="profile-listings" aria-labelledby="saved-listings-title">
            <div className="profile-section-heading">
              <div>
                <p className="eyebrow">YOUR COLLECTION</p>
                <h2 id="saved-listings-title">Saved listings</h2>
              </div>
              {favorites.ready && favorites.items.length > 0 && (
                <span className="profile-section-count">{favorites.items.length} saved</span>
              )}
            </div>
            {!favorites.ready && <p role="status">Loading saved listings…</p>}
            {favorites.error && (
              <p role="alert" className="field-error">
                {favorites.error}
              </p>
            )}
            {favorites.ready && !favorites.error && favorites.items.length === 0 && (
              <div className="profile-empty-state">
                <span className="profile-empty-icon" aria-hidden="true">
                  <Bookmark />
                </span>
                <div>
                  <h3>No saved listings yet</h3>
                  <p>Listings you save will appear here for easy access.</p>
                  <Link className="profile-empty-link" href="/just-for-you">
                    Explore properties <ArrowRight aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
            {favorites.items.some((item) => item.property) && (
              <PropertyCards
                properties={favorites.items.flatMap((item) =>
                  item.property ? [item.property] : [],
                )}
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
        </Card>
      </div>
      <Dialog
        open={Boolean(previewing)}
        onClose={() => setPreviewing(null)}
        title="Property preview"
        description={
          previewing?.pendingDeletion || previewing?.status === 'deletion_pending'
            ? 'This listing is awaiting removal review and is not publicly visible.'
            : 'This listing is awaiting review and is not public yet.'
        }
        className="property-preview-dialog"
      >
        {previewing && (
          <>
            <div className="property-preview-gallery">
              {previewing.media.map((media) => (
                <MediaPreview
                  key={media.id}
                  url={media.url}
                  kind={media.kind}
                  label={media.altText || previewing.title}
                />
              ))}
            </div>
            <div className="property-preview-content">
              <div className="property-preview-heading">
                <div>
                  <span className="property-preview-kicker">
                    {previewing.propertyType} · FOR SALE
                  </span>
                  <h3>{previewing.title}</h3>
                  <p>
                    {[previewing.street, previewing.city, previewing.country, previewing.zip]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>
                <div className="property-preview-price">
                  <span>ASKING PRICE</span>
                  <strong>
                    {previewing.price
                      ? formatListingPrice(previewing.price)
                      : previewing.legacyPriceText || 'Price unavailable'}
                  </strong>
                </div>
              </div>
              <div className="property-preview-facts">
                <span>
                  <strong>{previewing.bedrooms}</strong> Bedrooms
                </span>
                <span>
                  <strong>{previewing.bathrooms}</strong> Bathrooms
                </span>
                <span>
                  <strong>{previewing.propertyType}</strong> Property type
                </span>
              </div>
              <div className="property-preview-description">
                <h4>About this property</h4>
                <p>{previewing.description}</p>
              </div>
              {previewing.features.length > 0 && (
                <div className="property-preview-description">
                  <h4>Features</h4>
                  <ul>
                    {previewing.features.map((feature, index) => (
                      <li key={index}>{feature}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </>
        )}
      </Dialog>
      <Dialog
        open={Boolean(removing)}
        onClose={() => {
          if (!removalBusy) setRemoving(null);
        }}
        title="Request listing removal"
        description="The listing will be sent to administration for review. This does not immediately delete it."
        className="builder-removal-dialog"
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (removing) void requestDeletion(removing);
          }}
        >
          <p>
            <strong>{removing?.title}</strong>
          </p>
          <Textarea
            label="Reason (optional)"
            value={removalReason}
            onChange={(event) => setRemovalReason(event.target.value)}
            disabled={removalBusy}
          />
          {removalError && (
            <p role="alert" className="field-error">
              {removalError}
            </p>
          )}
          <div className="profile-edit-actions">
            <Button disabled={removalBusy} onClick={() => setRemoving(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={removalBusy}>
              Send removal request
            </Button>
          </div>
        </form>
      </Dialog>
    </ProfileContainer>
  );
  return isProfessional ? (
    <WorkspaceShell
      kind={isAdmin ? 'admin' : 'account'}
      title={isAdmin ? 'Your profile' : 'Your professional profile'}
    >
      {content}
    </WorkspaceShell>
  ) : (
    content
  );
}
