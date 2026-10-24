'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  PropertyAllowanceSchema,
  PropertyInputSchema,
  PropertyPriceSchema,
  PropertySpecificationsSchema,
  validPostcode,
  type PropertySpecifications,
  scaleMoneyAmount,
  z,
  type OwnedProperty,
  type PropertyInput,
} from '@luxora/contracts';
import { PropertyTypeSelect } from './property-type-select';
import { AreaEditor } from './area-editor';
import { auth } from './auth-provider';
import { Button, Dialog, Input, Select, Textarea, useToast } from './ui';
import { ListingMediaManager, MediaPreview, type QueuedMedia } from './listing-media-manager';
import { uploadMedia } from '../lib/media-upload';

async function data<T>(response: Response, parse: (value: unknown) => T): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? 'The request could not be completed.');
  return parse(body.data);
}

function money(value: string, unit: string) {
  return scaleMoneyAmount(value, unit === 'lakh' || unit === 'crore' ? unit : 'full');
}

export function PropertyForm({
  initial,
  propertyId,
}: {
  initial?: OwnedProperty;
  propertyId?: string;
}) {
  const toast = useToast();
  const [publicationExpiresAt, setPublicationExpiresAt] = useState(
    initial?.publicationExpiresAt ?? '',
  );
  const [title, setTitle] = useState(initial?.title ?? '');
  const [specifications, setSpecifications] = useState<PropertySpecifications>(
    initial?.specifications ?? {
      areas: [],
      addressVisibility: 'exact',
      verificationStatus: 'unverified',
    },
  );
  const [inventory, setInventory] = useState<{
    organizations: { id: string; name: string }[];
    developments: { id: string; name: string; organizationId: string }[];
    assets: { id: string; reference: string; organizationId: string }[];
  }>({ organizations: [], developments: [], assets: [] });
  const [organizationId, setOrganizationId] = useState(initial?.organizationId ?? '');
  const [target, setTarget] = useState(
    initial?.assetId
      ? `asset:${initial.assetId}`
      : initial?.developmentId
        ? `development:${initial.developmentId}`
        : '',
  );
  const [draftId, setDraftId] = useState('');
  const [draftVersion, setDraftVersion] = useState<number>();
  const [drafts, setDrafts] = useState<{ id: string; title: string; version: number }[]>([]);
  const [draftMessage, setDraftMessage] = useState('');
  const [draftBusy, setDraftBusy] = useState(false);
  const [selectedDraft, setSelectedDraft] = useState('');
  const [deleteDraftOpen, setDeleteDraftOpen] = useState(false);
  const [deleteDraftError, setDeleteDraftError] = useState('');
  const refreshDrafts = useCallback(async () => {
    try {
      setDrafts(
        await data(
          await auth.request('/inventory/drafts'),
          (value) => value as { id: string; title: string; version: number }[],
        ),
      );
    } catch {
      setDraftMessage('Drafts are temporarily unavailable.');
    }
  }, []);
  useEffect(() => {
    void auth
      .request('/inventory')
      .then((response) => data(response, (value) => value as typeof inventory))
      .then(setInventory)
      .catch(() => undefined);
    void refreshDrafts();
  }, [refreshDrafts]);
  function fields() {
    return {
      title,
      description,
      propertyType,
      street,
      city,
      country,
      zip,
      bedrooms,
      bathrooms,
      features,
      priceMode,
      currency,
      amount,
      minimum,
      maximum,
      unit,
      specifications,
      publicationExpiresAt,
      organizationId,
      target,
    };
  }
  async function saveDraft() {
    if (draftBusy || busy) return;
    setDraftBusy(true);
    try {
      const id = draftId || crypto.randomUUID();
      const saved = await data(
        await auth.request(`/inventory/drafts/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title || 'Untitled listing',
            propertyId,
            payload: fields(),
            version: draftVersion,
          }),
        }),
        (value) => value as { id: string; version: number },
      );
      setDraftId(saved.id);
      setSelectedDraft(saved.id);
      setDraftVersion(saved.version);
      setDraftMessage(
        'Draft saved. Files stay on this device; reselect them when resuming elsewhere.',
      );
      await refreshDrafts();
    } catch (reason) {
      setDraftMessage(reason instanceof Error ? reason.message : 'Draft could not be saved.');
    } finally {
      setDraftBusy(false);
    }
  }
  async function resumeDraft(id: string) {
    if (draftBusy || busy) return;
    setDraftBusy(true);
    try {
      const saved = await data(
        await auth.request(`/inventory/drafts/${id}`),
        (value) => value as { id: string; version: number; payload: ReturnType<typeof fields> },
      );
      const v = saved.payload;
      setPublicationExpiresAt(v.publicationExpiresAt ?? '');
      setTitle(v.title ?? '');
      setDescription(v.description ?? '');
      setPropertyType(v.propertyType ?? '');
      setStreet(v.street ?? '');
      setCity(v.city ?? '');
      setCountry(v.country ?? '');
      setZip(v.zip ?? '');
      setBedrooms(v.bedrooms ?? '0');
      setBathrooms(v.bathrooms ?? '0');
      setFeatures(v.features ?? '');
      setPriceMode(v.priceMode ?? 'fixed');
      setCurrency(v.currency ?? 'INR');
      setAmount(v.amount ?? '');
      setMinimum(v.minimum ?? '');
      setMaximum(v.maximum ?? '');
      setUnit(v.unit ?? 'rupee');
      setSpecifications(PropertySpecificationsSchema.parse(v.specifications ?? {}));
      setOrganizationId(v.organizationId ?? '');
      setTarget(v.target ?? '');
      setDraftId(id);
      setDraftVersion(saved.version);
      setDraftMessage('Draft restored. Add media before submitting.');
    } catch {
      setDraftMessage('This draft could not be restored.');
    } finally {
      setDraftBusy(false);
    }
  }
  async function deleteSavedDraft() {
    if (!selectedDraft || draftBusy) return;
    setDraftBusy(true);
    setDeleteDraftError('');
    try {
      const response = await auth.request(`/inventory/drafts/${selectedDraft}`, {
        method: 'DELETE',
      });
      if (!response.ok) await data(response, (value) => value);
      setDrafts((current) => current.filter((item) => item.id !== selectedDraft));
      if (draftId === selectedDraft) {
        setDraftId('');
        setDraftVersion(undefined);
      }
      setSelectedDraft('');
      setDeleteDraftOpen(false);
      setDraftMessage('Saved draft deleted. The fields currently on this page have been kept.');
    } catch (reason) {
      setDeleteDraftError(reason instanceof Error ? reason.message : 'Draft could not be deleted.');
    } finally {
      setDraftBusy(false);
    }
  }
  const linkage = {
    organizationId: organizationId || undefined,
    assetId: target.startsWith('asset:') ? target.slice(6) : undefined,
    developmentId: target.startsWith('development:') ? target.slice(12) : undefined,
  };

  const [description, setDescription] = useState(initial?.description ?? '');
  const [propertyType, setPropertyType] = useState(initial?.propertyType ?? '');
  const [street, setStreet] = useState(initial?.street ?? '');
  const [city, setCity] = useState(initial?.city ?? '');
  const [country, setCountry] = useState(initial?.country ?? '');
  const [zip, setZip] = useState(initial?.zip ?? '');
  const [bedrooms, setBedrooms] = useState(String(initial?.bedrooms ?? 0));
  const [bathrooms, setBathrooms] = useState(String(initial?.bathrooms ?? 0));
  const [features, setFeatures] = useState(initial?.features.join('\n') ?? '');
  const initialPrice = initial?.price;
  const [priceMode, setPriceMode] = useState(initialPrice?.mode ?? 'fixed');
  const [currency, setCurrency] = useState(initialPrice?.currency ?? 'INR');
  const [amount, setAmount] = useState(
    initialPrice && 'amount' in initialPrice ? initialPrice.amount : '',
  );
  const [minimum, setMinimum] = useState(
    initialPrice && 'minimum' in initialPrice ? initialPrice.minimum : '',
  );
  const [maximum, setMaximum] = useState(
    initialPrice && 'maximum' in initialPrice ? initialPrice.maximum : '',
  );
  const [unit, setUnit] = useState('rupee');
  const [mediaIds, setMediaIds] = useState(initial?.media.map((item) => item.id) ?? []);
  const [newFiles, setNewFiles] = useState<QueuedMedia[]>([]);
  const [mediaOrder, setMediaOrder] = useState(initial?.media.map((item) => item.id) ?? []);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
    address: string;
  } | null>(null);
  const [locationBusy, setLocationBusy] = useState(false);
  const currentAddress = [street, city, country, zip].join('|');
  const uploadAbort = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const [allowance, setAllowance] = useState<{
    limit: number;
    used: number;
    remaining: number;
  } | null>(null);
  const [allowanceError, setAllowanceError] = useState('');
  const [allowanceLoading, setAllowanceLoading] = useState(!propertyId);

  useEffect(() => {
    if (propertyId) return;
    let active = true;
    void auth
      .request('/properties/my-allowance')
      .then((response) => data(response, (value) => PropertyAllowanceSchema.parse(value)))
      .then((value) => {
        if (active) setAllowance(value);
      })
      .catch((reason: unknown) => {
        if (active)
          setAllowanceError(
            reason instanceof Error ? reason.message : 'Listing allowance is unavailable.',
          );
      })
      .finally(() => {
        if (active) setAllowanceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [propertyId]);

  async function geocode() {
    if (
      initial &&
      street === initial.street &&
      city === initial.city &&
      country === initial.country &&
      zip === initial.zip &&
      initial.latitude !== null &&
      initial.longitude !== null
    )
      return { latitude: initial.latitude, longitude: initial.longitude };
    if (location?.address === currentAddress)
      return { latitude: location.latitude, longitude: location.longitude };
    const apiKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
    if (!apiKey)
      throw new Error(
        'Address lookup is temporarily unavailable. Save your draft and try again later.',
      );
    const query = [street, city, country, zip].filter(Boolean).join(', ');
    const url = new URL('https://api.geoapify.com/v1/geocode/search');
    url.searchParams.set('text', query);
    url.searchParams.set('format', 'json');
    url.searchParams.set('apiKey', apiKey);
    const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error('The address could not be geocoded. Check it and try again.');
    const body = (await response.json()) as { results?: Array<{ lat?: number; lon?: number }> };
    const point = body.results?.[0];
    if (typeof point?.lat !== 'number' || typeof point.lon !== 'number')
      throw new Error('No map location matched this address. Check it and try again.');
    return { latitude: point.lat, longitude: point.lon };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draftBusy || busy) return;
    setBusy(true);
    setError('');
    setFieldErrors({});
    setProgress('');
    try {
      if (!propertyId && (!allowance || allowance.remaining < 1))
        throw new Error(
          allowanceError || 'No listing slot is available. Contact support or check your plan.',
        );
      if (mediaIds.length + newFiles.filter((item) => !item.mediaId).length > 15)
        throw new Error('A listing can have up to 15 media files.');
      const hasImage =
        initial?.media.some((item) => mediaIds.includes(item.id) && item.kind === 'image') ||
        newFiles.some(
          (item) =>
            item.file.type.startsWith('image/') &&
            (!item.mediaId || mediaIds.includes(item.mediaId)),
        );
      if (!hasImage) throw new Error('Add at least one image to the listing.');
      if (newFiles.length && !rightsConfirmed)
        throw new Error('Confirm that you are authorized to publish the uploaded media.');
      const price =
        priceMode === 'contact'
          ? { mode: 'contact' as const, currency }
          : priceMode === 'range'
            ? {
                mode: 'range' as const,
                currency,
                minimum: money(minimum, unit),
                maximum: money(maximum, unit),
              }
            : { mode: priceMode as 'fixed' | 'starting', currency, amount: money(amount, unit) };
      const validPrice = PropertyPriceSchema.parse(price);
      const draftInput = {
        title,
        description,
        propertyType,
        listingType: 'sale' as const,
        street,
        city,
        country,
        zip,
        bedrooms: Number(bedrooms),
        bathrooms: Number(bathrooms),
        features: features
          .split('\n')
          .map((value) => value.trim())
          .filter(Boolean),
        price: validPrice,
        publicationExpiresAt: publicationExpiresAt || undefined,
        specifications,
        ...linkage,
      };
      // Validate listing fields before uploading bytes. IDs/coordinates are validated after lookup.
      z.object(PropertyInputSchema.shape)
        .omit({ mediaIds: true, latitude: true, longitude: true })
        .parse(draftInput);
      if (!validPostcode(country, zip))
        throw new Error('Check the postal code for the selected country.');
      setProgress('Finding the address on the map…');
      const point = await geocode();
      if (!initial && location?.address !== currentAddress) {
        setLocation({ ...point, address: currentAddress });
        throw new Error('Review the map location below, then submit your listing.');
      }
      const readyMedia = [...mediaIds];
      const resolvedIds = new Map(
        newFiles.filter((item) => item.mediaId).map((item) => [item.key, item.mediaId!]),
      );
      uploadAbort.current = new AbortController();
      const pendingFiles = newFiles.filter((item) => !item.mediaId);
      if (pendingFiles.length) {
        for (const [index, entry] of pendingFiles.entries()) {
          setProgress(`Uploading file ${index + 1} of ${pendingFiles.length}…`);
          let uploaded;
          try {
            uploaded = await uploadMedia(
              entry.file,
              'property-media',
              (percent) =>
                setNewFiles((current) =>
                  current.map((item) =>
                    item.key === entry.key
                      ? { ...item, progress: percent, error: undefined }
                      : item,
                  ),
                ),
              uploadAbort.current.signal,
            );
          } catch (reason) {
            setNewFiles((current) =>
              current.map((item) =>
                item.key === entry.key
                  ? { ...item, error: reason instanceof Error ? reason.message : 'Upload failed.' }
                  : item,
              ),
            );
            throw reason;
          }
          resolvedIds.set(entry.key, uploaded.mediaId);
          readyMedia.push(uploaded.mediaId);
          setMediaIds((current) =>
            current.includes(uploaded.mediaId) ? current : [...current, uploaded.mediaId],
          );
          setNewFiles((current) =>
            current.map((item) =>
              item.file === entry.file ? { ...item, mediaId: uploaded.mediaId } : item,
            ),
          );
        }
        setMediaIds(readyMedia);
      }
      for (const entry of newFiles)
        if (
          entry.mediaId &&
          mediaIds.includes(entry.mediaId) &&
          !readyMedia.includes(entry.mediaId)
        )
          readyMedia.push(entry.mediaId);
      for (const entry of newFiles) {
        const id = resolvedIds.get(entry.key);
        if (id) {
          const metadata = await auth.request(`/media/${id}/metadata`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              altText: entry.altText ?? title,
              caption: entry.caption ?? '',
              category:
                entry.category ?? (entry.file.type.startsWith('video/') ? 'video_tour' : 'other'),
              rightsConfirmed,
            }),
          });
          if (!metadata.ok) throw new Error('Media details could not be saved. Retry submission.');
        }
      }
      const input: PropertyInput = PropertyInputSchema.parse({
        title,
        description,
        propertyType,
        listingType: 'sale',
        street,
        city,
        country,
        zip,
        bedrooms: Number(bedrooms),
        bathrooms: Number(bathrooms),
        features: features
          .split('\n')
          .map((value) => value.trim())
          .filter(Boolean),
        price: validPrice,
        publicationExpiresAt: publicationExpiresAt || undefined,
        specifications,
        ...linkage,
        mediaIds: mediaOrder
          .map((key) => resolvedIds.get(key) ?? key)
          .filter((id) => readyMedia.includes(id)),
        ...point,
      });
      setProgress(propertyId ? 'Sending your changes for review…' : 'Submitting your listing…');
      await data(
        await auth.request(propertyId ? `/properties/request-edit/${propertyId}` : '/properties', {
          method: propertyId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        }),
        (value) => value,
      );
      if (draftId)
        await auth
          .request(`/inventory/drafts/${draftId}`, { method: 'DELETE' })
          .catch(() => undefined);
      toast(propertyId ? 'Edit request sent for review.' : 'Listing sent for review.', 'success');
      window.location.assign('/profile');
    } catch (reason) {
      const message =
        reason instanceof z.ZodError
          ? reason.issues.map((issue) => `${issue.path.join(' ')}: ${issue.message}`).join(' · ')
          : reason instanceof Error
            ? reason.message
            : 'The listing could not be submitted.';
      if (reason instanceof z.ZodError)
        setFieldErrors(
          Object.fromEntries(reason.issues.map((issue) => [String(issue.path[0]), issue.message])),
        );
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
      uploadAbort.current = null;
      setProgress('');
    }
  }

  return (
    <form className="property-form" onSubmit={(event) => void submit(event)}>
      <div className="listing-workspace-toolbar">
        <div>
          <h2>{propertyId ? 'Update your listing' : 'Listing details'}</h2>
          <p>Complete the details below. Save a draft to return to your work later.</p>
        </div>
        <div className="listing-toolbar-actions">
          <Button disabled={busy || draftBusy} onClick={() => setPreviewOpen(true)}>
            Preview listing
          </Button>
          <Button
            variant="primary"
            disabled={busy}
            loading={draftBusy}
            onClick={() => void saveDraft()}
          >
            Save draft
          </Button>
        </div>
      </div>
      {draftMessage && (
        <p className="listing-draft-message" role="status">
          {draftMessage}
        </p>
      )}
      <div className="listing-completeness" aria-label="Listing completeness">
        {[
          {
            name: 'Details',
            done: !!title.trim() && !!description.trim() && !!propertyType.trim(),
          },
          { name: 'Price', done: priceMode === 'contact' || !!amount || (!!minimum && !!maximum) },
          { name: 'Location', done: !!street.trim() && !!city.trim() && !!country.trim() },
          { name: 'Media', done: mediaOrder.length > 0 },
        ].map((section) => (
          <span
            key={section.name}
            className={section.done ? 'badge badge-success' : 'badge badge-neutral'}
          >
            {section.done ? '✓' : '○'} {section.name}
          </span>
        ))}
      </div>
      {drafts.filter((item) =>
        propertyId
          ? 'propertyId' in item && item.propertyId === propertyId
          : !('propertyId' in item && item.propertyId),
      ).length > 0 && (
        <div className="listing-draft-panel">
          <div className="listing-draft-heading">
            <h3>Saved drafts</h3>
            <p>Resume a saved copy or delete a draft you no longer need.</p>
          </div>
          <div className="listing-draft-controls">
            <Select
              disabled={busy || draftBusy}
              label="Choose a draft"
              value={selectedDraft}
              onChange={(event) => setSelectedDraft(event.target.value)}
            >
              <option value="">Select a saved draft</option>
              {drafts
                .filter((item) =>
                  propertyId
                    ? 'propertyId' in item && item.propertyId === propertyId
                    : !('propertyId' in item && item.propertyId),
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
            </Select>
            <Button
              disabled={busy || draftBusy || !selectedDraft}
              onClick={() => void resumeDraft(selectedDraft)}
            >
              Resume draft
            </Button>
            <Button
              variant="quiet"
              disabled={busy || draftBusy || !selectedDraft}
              onClick={() => {
                setDeleteDraftError('');
                setDeleteDraftOpen(true);
              }}
            >
              Delete draft
            </Button>
          </div>
        </div>
      )}
      <Dialog
        open={deleteDraftOpen}
        onClose={() => {
          if (!draftBusy) setDeleteDraftOpen(false);
        }}
        title="Delete saved draft"
        description="This permanently removes the saved draft. Your published listing and the fields currently on this page will not be changed."
        className="draft-delete-dialog"
      >
        <p>
          <strong>{drafts.find((item) => item.id === selectedDraft)?.title}</strong>
        </p>
        {deleteDraftError && (
          <p role="alert" className="field-error">
            {deleteDraftError}
          </p>
        )}
        <div className="listing-toolbar-actions">
          <Button disabled={draftBusy} onClick={() => setDeleteDraftOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" loading={draftBusy} onClick={() => void deleteSavedDraft()}>
            Delete draft
          </Button>
        </div>
      </Dialog>
      <section>
        <h2>Organization and inventory</h2>
        <p className="field-hint">
          Link a specific asset or development offer, or leave this as an independent listing.
        </p>
        <a className="text-link" href="/inventory">
          Manage organizations and developments →
        </a>
        <Select
          disabled={busy}
          label="Organization"
          value={organizationId}
          onChange={(event) => {
            setOrganizationId(event.target.value);
            setTarget('');
          }}
        >
          <option value="">Independent listing</option>
          {inventory.organizations.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
        {organizationId && (
          <Select
            disabled={busy}
            label="Listing represents"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
          >
            <option value="">Standalone property</option>
            {inventory.assets
              .filter((item) => item.organizationId === organizationId)
              .map((item) => (
                <option key={item.id} value={`asset:${item.id}`}>
                  Asset · {item.reference}
                </option>
              ))}
            {inventory.developments
              .filter((item) => item.organizationId === organizationId)
              .map((item) => (
                <option key={item.id} value={`development:${item.id}`}>
                  Development · {item.name}
                </option>
              ))}
          </Select>
        )}
      </section>
      {!propertyId && (
        <p aria-live="polite" role={allowanceError ? 'alert' : undefined}>
          {allowanceLoading
            ? 'Checking listing allowance…'
            : allowance
              ? `${allowance.used} of ${allowance.limit} listing slots used · ${allowance.remaining} remaining.`
              : allowanceError || 'Listing allowance is unavailable.'}
        </p>
      )}
      {error && (
        <p ref={errorRef} tabIndex={-1} className="field-error" role="alert">
          {error}
        </p>
      )}
      <section aria-labelledby="listing-details">
        <h2 id="listing-details">Property details</h2>
        <Input
          disabled={busy}
          label="Listing title"
          error={fieldErrors.title}
          required
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Textarea
          disabled={busy}
          label="Description"
          error={fieldErrors.description}
          required
          rows={6}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <div className="field">
          <label htmlFor="listing-property-type">Property type</label>
          <PropertyTypeSelect
            id="listing-property-type"
            value={propertyType}
            onValueChange={setPropertyType}
            required
            disabled={busy}
          />
          {fieldErrors.propertyType && (
            <p className="field-error" role="alert">
              {fieldErrors.propertyType}
            </p>
          )}
        </div>
        <div className="form-grid">
          <Input
            disabled={busy}
            label="Bedrooms"
            error={fieldErrors.bedrooms}
            type="number"
            min="0"
            step="1"
            required
            value={bedrooms}
            onChange={(event) => setBedrooms(event.target.value)}
          />
          <Input
            disabled={busy}
            label="Bathrooms"
            error={fieldErrors.bathrooms}
            type="number"
            min="0"
            step="1"
            required
            value={bathrooms}
            onChange={(event) => setBathrooms(event.target.value)}
          />
        </div>
        <Textarea
          disabled={busy}
          label="Features"
          hint="One feature per line."
          rows={4}
          value={features}
          onChange={(event) => setFeatures(event.target.value)}
        />
      </section>
      <section aria-labelledby="listing-price">
        <h2 id="listing-price">Sale price</h2>
        <Select
          disabled={busy}
          label="Price type"
          value={priceMode}
          onChange={(event) => setPriceMode(event.target.value as typeof priceMode)}
        >
          <option value="fixed">Fixed price</option>
          <option value="starting">Starting from</option>
          <option value="range">Price range</option>
          <option value="contact">Contact for price</option>
        </Select>
        <Select
          disabled={busy}
          label="Currency"
          value={currency}
          onChange={(event) => {
            setCurrency(event.target.value as typeof currency);
            if (event.target.value !== 'INR') setUnit('rupee');
          }}
        >
          {['INR', 'USD', 'EUR', 'GBP', 'AED'].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </Select>
        {priceMode !== 'contact' && (
          <Select
            disabled={busy}
            label="Amount units"
            hint="Enter INR as rupees, lakhs, or crores."
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
          >
            <option value="rupee">Full amount</option>
            {currency === 'INR' && (
              <>
                <option value="lakh">Lakhs</option>
                <option value="crore">Crores</option>
              </>
            )}
          </Select>
        )}
        {priceMode === 'range' ? (
          <div className="form-grid">
            <Input
              disabled={busy}
              label="Minimum price"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={minimum}
              onChange={(event) => setMinimum(event.target.value)}
            />
            <Input
              disabled={busy}
              label="Maximum price"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={maximum}
              onChange={(event) => setMaximum(event.target.value)}
            />
          </div>
        ) : (
          priceMode !== 'contact' && (
            <Input
              disabled={busy}
              label="Price"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          )
        )}
      </section>
      <section aria-labelledby="listing-location">
        <h2 id="listing-location">Location</h2>
        <Input
          disabled={busy}
          label="Street address"
          error={fieldErrors.street}
          autoComplete="street-address"
          required
          value={street}
          onChange={(event) => setStreet(event.target.value)}
        />
        <div className="form-grid">
          <Input
            disabled={busy}
            label="City"
            error={fieldErrors.city}
            autoComplete="address-level2"
            required
            value={city}
            onChange={(event) => setCity(event.target.value)}
          />
          <Input
            disabled={busy}
            label="Country"
            error={fieldErrors.country}
            autoComplete="country-name"
            required
            value={country}
            onChange={(event) => setCountry(event.target.value)}
          />
        </div>
        <Input
          disabled={busy}
          label="ZIP / postal code"
          error={fieldErrors.zip}
          autoComplete="postal-code"
          value={zip}
          onChange={(event) => setZip(event.target.value)}
        />
        <Button
          loading={locationBusy}
          onClick={async () => {
            setLocationBusy(true);
            try {
              const point = await geocode();
              setLocation({ ...point, address: currentAddress });
              setError('');
            } catch (reason) {
              setError(reason instanceof Error ? reason.message : 'Location unavailable.');
            } finally {
              setLocationBusy(false);
            }
          }}
        >
          Find location on map
        </Button>
        {location?.address === currentAddress && (
          <div className="location-confirmation">
            <p>
              Map location: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
            </p>
            <a
              className="text-link"
              href={`https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=17/${location.latitude}/${location.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Review location on map →
            </a>
            <p className="field-hint">
              Check that this matches the property. Update the address and look up again if needed.
            </p>
          </div>
        )}
      </section>
      <section>
        <h2>Specifications</h2>
        <Input
          disabled={busy}
          label="Publication expiry (optional, UTC)"
          type="datetime-local"
          value={publicationExpiresAt ? publicationExpiresAt.slice(0, 16) : ''}
          onChange={(event) =>
            setPublicationExpiresAt(event.target.value ? `${event.target.value}:00.000Z` : '')
          }
          hint="The listing stops appearing publicly at this UTC time. Leave blank if no expiry is set."
        />
        <AreaEditor
          disabled={busy}
          areas={specifications.areas}
          onChange={(areas) => setSpecifications({ ...specifications, areas })}
        />
        <div className="form-grid">
          <Input
            disabled={busy}
            label="Floor"
            type="number"
            step="1"
            value={specifications.floor ?? ''}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                floor: event.target.value ? Number(event.target.value) : undefined,
              })
            }
          />
          <Input
            disabled={busy}
            label="Total floors"
            type="number"
            min="1"
            step="1"
            value={specifications.totalFloors ?? ''}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                totalFloors: event.target.value ? Number(event.target.value) : undefined,
              })
            }
          />
          <Input
            disabled={busy}
            label="Parking spaces"
            type="number"
            min="0"
            step="1"
            value={specifications.parkingSpaces ?? ''}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                parkingSpaces: event.target.value ? Number(event.target.value) : undefined,
              })
            }
          />
          <Select
            disabled={busy}
            label="Furnishing"
            value={specifications.furnishing ?? ''}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                furnishing: (event.target.value ||
                  undefined) as PropertySpecifications['furnishing'],
              })
            }
          >
            <option value="">Not specified</option>
            {['unfurnished', 'part_furnished', 'furnished'].map((value) => (
              <option key={value} value={value}>
                {value.replaceAll('_', ' ')}
              </option>
            ))}
          </Select>
          <Select
            disabled={busy}
            label="Tenure"
            value={specifications.tenure ?? ''}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                tenure: (event.target.value || undefined) as PropertySpecifications['tenure'],
              })
            }
          >
            <option value="">Not specified</option>
            {['freehold', 'leasehold', 'other'].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </Select>
          <Select
            disabled={busy}
            label="Construction status"
            value={specifications.constructionStatus ?? ''}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                constructionStatus: (event.target.value ||
                  undefined) as PropertySpecifications['constructionStatus'],
              })
            }
          >
            <option value="">Not specified</option>
            {['planned', 'under_construction', 'ready'].map((value) => (
              <option value={value} key={value}>
                {value.replaceAll('_', ' ')}
              </option>
            ))}
          </Select>
          <Input
            disabled={busy}
            label="Possession date"
            type="date"
            value={specifications.possessionDate ?? ''}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                possessionDate: event.target.value || undefined,
              })
            }
          />
          <Input
            disabled={busy}
            label="Year built"
            type="number"
            min="1000"
            max="9999"
            value={specifications.yearBuilt ?? ''}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                yearBuilt: event.target.value ? Number(event.target.value) : undefined,
              })
            }
          />
          <Select
            disabled={busy}
            label="Public map precision"
            value={specifications.addressVisibility}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                addressVisibility: event.target.value as 'exact' | 'approximate',
              })
            }
          >
            <option value="exact">Show exact address</option>
            <option value="approximate">Show approximate area only</option>
          </Select>
          <Input
            disabled={busy}
            label="Source URL (optional)"
            type="url"
            value={specifications.sourceUrl ?? ''}
            onChange={(event) =>
              setSpecifications({ ...specifications, sourceUrl: event.target.value || undefined })
            }
          />
          <Input
            disabled={busy}
            label="Reference (optional)"
            value={specifications.sourceReference ?? ''}
            onChange={(event) =>
              setSpecifications({
                ...specifications,
                sourceReference: event.target.value || undefined,
              })
            }
          />
        </div>
      </section>
      <section aria-labelledby="listing-media">
        <h2 id="listing-media">Photos and video</h2>
        <ListingMediaManager
          existing={initial?.media}
          state={{ selectedIds: mediaIds, files: newFiles, order: mediaOrder }}
          disabled={busy}
          onChange={(next) => {
            setMediaIds(next.selectedIds);
            setNewFiles(next.files);
            setMediaOrder(next.order);
          }}
        />
        {newFiles.length > 0 && (
          <label className="checkbox">
            <input
              type="checkbox"
              checked={rightsConfirmed}
              disabled={busy}
              onChange={(event) => setRightsConfirmed(event.target.checked)}
            />
            I own these files or have permission to publish them with this listing.
          </label>
        )}
        {busy && (
          <Button type="button" variant="secondary" onClick={() => uploadAbort.current?.abort()}>
            Cancel upload
          </Button>
        )}
        <p aria-live="polite" role={progress ? 'status' : undefined}>
          {progress ||
            `${mediaIds.length + newFiles.filter((item) => !mediaIds.includes(item.mediaId ?? '')).length} file(s) selected or attached.`}
        </p>
      </section>
      <Dialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Listing preview"
        description="Review your details before submitting for moderation."
      >
        <p className="eyebrow">{propertyType || 'Property type not set'}</p>
        <h3>{title || 'Untitled listing'}</h3>
        <p>{[street, city, country, zip].filter(Boolean).join(', ')}</p>
        <p>
          {bedrooms} bedrooms · {bathrooms} bathrooms
        </p>
        <p>
          {priceMode === 'contact'
            ? 'Contact for price'
            : priceMode === 'range'
              ? `${minimum} – ${maximum} ${unit} ${currency}`
              : `${priceMode === 'starting' ? 'From ' : ''}${amount} ${unit === 'rupee' ? '' : unit} ${currency}`}
        </p>
        <p style={{ whiteSpace: 'pre-wrap' }}>{description || 'Add a description.'}</p>
        <ul>
          {features
            .split('\n')
            .filter(Boolean)
            .map((value, index) => (
              <li key={index}>{value}</li>
            ))}
        </ul>
        <div className="media-queue">
          {mediaOrder.map((key) => {
            const file = newFiles.find((item) => item.key === key);
            const attached = initial?.media.find((item) => item.id === key);
            return (
              <div className="media-queue-item" key={key}>
                <MediaPreview
                  file={file?.file}
                  url={attached?.url}
                  kind={
                    file
                      ? file.file.type.startsWith('video/')
                        ? 'video'
                        : 'image'
                      : (attached?.kind ?? 'image')
                  }
                  label={file?.altText || attached?.altText || title}
                />
              </div>
            );
          })}
        </div>
      </Dialog>
      <Button
        type="submit"
        variant="primary"
        loading={busy || allowanceLoading}
        disabled={!propertyId && (!allowance || allowance.remaining < 1)}
      >
        {busy
          ? 'Submitting…'
          : propertyId
            ? 'Request review of changes'
            : 'Submit listing for review'}
      </Button>
    </form>
  );
}
