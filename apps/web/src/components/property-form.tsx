'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  PropertyAllowanceSchema,
  PropertyInputSchema,
  PropertyPriceSchema,
  UploadedMediaSchema,
  type OwnedProperty,
  type PropertyInput,
} from '@luxora/contracts';
import { auth } from './auth-provider';
import { Button, Checkbox, Input, Select, Textarea, useToast } from './ui';

async function data<T>(response: Response, parse: (value: unknown) => T): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? 'The request could not be completed.');
  return parse(body.data);
}

function money(value: string, unit: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return value;
  if ((value.split('.')[1]?.length ?? 0) > 2)
    throw new Error('Enter a price with no more than two decimal places.');
  const factor = unit === 'lakh' ? 100_000 : unit === 'crore' ? 10_000_000 : 1;
  return (amount * factor).toFixed(2);
}

export function PropertyForm({
  initial,
  propertyId,
}: {
  initial?: OwnedProperty;
  propertyId?: string;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(initial?.title ?? '');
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
  const [newFiles, setNewFiles] = useState<Array<{ file: File; mediaId?: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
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
    const apiKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
    if (!apiKey)
      throw new Error(
        'Address lookup is not configured. Add the Geoapify public key to the local web environment and restart the web app.',
      );
    const query = [street, city, country, zip].filter(Boolean).join(', ');
    const url = new URL('https://api.geoapify.com/v1/geocode/search');
    url.searchParams.set('text', query);
    url.searchParams.set('format', 'json');
    url.searchParams.set('apiKey', apiKey);
    const response = await fetch(url);
    if (!response.ok) throw new Error('The address could not be geocoded. Check it and try again.');
    const body = (await response.json()) as { results?: Array<{ lat?: number; lon?: number }> };
    const point = body.results?.[0];
    if (typeof point?.lat !== 'number' || typeof point.lon !== 'number')
      throw new Error('No map location matched this address. Check it and try again.');
    return { latitude: point.lat, longitude: point.lon };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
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
      setProgress('Finding the address on the map…');
      const point = await geocode();
      const readyMedia = [...mediaIds];
      const pendingFiles = newFiles.filter((item) => !item.mediaId);
      if (pendingFiles.length) {
        for (const [index, entry] of pendingFiles.entries()) {
          setProgress(`Uploading file ${index + 1} of ${pendingFiles.length}…`);
          const form = new FormData();
          form.set('purpose', 'property-media');
          form.set('file', entry.file);
          const uploaded = await data(
            await auth.request('/api/upload', { method: 'POST', body: form }),
            (value) => UploadedMediaSchema.parse(value),
          );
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
        mediaIds: readyMedia,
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
      toast(propertyId ? 'Edit request sent for review.' : 'Listing sent for review.', 'success');
      window.location.assign('/profile');
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : 'The listing could not be submitted.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
      setProgress('');
    }
  }

  return (
    <form className="property-form" onSubmit={(event) => void submit(event)}>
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
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <section aria-labelledby="listing-details">
        <h2 id="listing-details">Property details</h2>
        <Input
          label="Listing title"
          required
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Textarea
          label="Description"
          required
          rows={6}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <Input
          label="Property type"
          hint="Enter the type used for your listing."
          required
          value={propertyType}
          onChange={(event) => setPropertyType(event.target.value)}
        />
        <div className="form-grid">
          <Input
            label="Bedrooms"
            type="number"
            step="1"
            required
            value={bedrooms}
            onChange={(event) => setBedrooms(event.target.value)}
          />
          <Input
            label="Bathrooms"
            type="number"
            step="1"
            required
            value={bathrooms}
            onChange={(event) => setBathrooms(event.target.value)}
          />
        </div>
        <Textarea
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
              label="Minimum price"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={minimum}
              onChange={(event) => setMinimum(event.target.value)}
            />
            <Input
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
          label="Street address"
          autoComplete="street-address"
          required
          value={street}
          onChange={(event) => setStreet(event.target.value)}
        />
        <div className="form-grid">
          <Input
            label="City"
            autoComplete="address-level2"
            required
            value={city}
            onChange={(event) => setCity(event.target.value)}
          />
          <Input
            label="Country"
            autoComplete="country-name"
            required
            value={country}
            onChange={(event) => setCountry(event.target.value)}
          />
        </div>
        <Input
          label="ZIP / postal code"
          autoComplete="postal-code"
          required
          value={zip}
          onChange={(event) => setZip(event.target.value)}
        />
        <p className="field-hint">
          The address is geocoded when submitted to place the listing on the map.
        </p>
      </section>
      <section aria-labelledby="listing-media">
        <h2 id="listing-media">Photos and video</h2>
        {initial?.media.length ? (
          <fieldset>
            <legend>Current listing media</legend>
            {initial.media.map((item) => (
              <Checkbox
                key={item.id}
                label={`${item.kind} · ${item.id}`}
                checked={mediaIds.includes(item.id)}
                onChange={(event) =>
                  setMediaIds((current) =>
                    event.target.checked
                      ? [...current, item.id]
                      : current.filter((id) => id !== item.id),
                  )
                }
              />
            ))}
          </fieldset>
        ) : null}
        {newFiles
          .filter((item) => item.mediaId)
          .map((item) => (
            <Checkbox
              key={item.mediaId}
              label={`Uploaded ${item.file.name}`}
              checked={mediaIds.includes(item.mediaId!)}
              onChange={(event) =>
                setMediaIds((current) =>
                  event.target.checked
                    ? [...current, item.mediaId!]
                    : current.filter((id) => id !== item.mediaId),
                )
              }
            />
          ))}
        <Input
          label="Add media"
          type="file"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          multiple
          onChange={(event) =>
            setNewFiles((current) => [
              ...current.filter((item) => item.mediaId),
              ...Array.from(event.target.files ?? []).map((file) => ({ file })),
            ])
          }
          hint="Up to 15 total files. Include at least one image. Each file can be up to 30 MB."
        />
        <p aria-live="polite" role={progress ? 'status' : undefined}>
          {progress ||
            `${mediaIds.length + newFiles.filter((item) => !mediaIds.includes(item.mediaId ?? '')).length} file(s) selected or attached.`}
        </p>
      </section>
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
