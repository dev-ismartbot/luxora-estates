'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  PropertyAllowanceSchema,
  PropertyInputSchema,
  PropertyPriceSchema,
  PropertySpecificationsSchema,
  scaleMoneyAmount,
  canonicalFeatures,
  validPostcode,
  type OwnedProperty,
  type PropertyInput,
  type PropertySpecifications,
  z,
} from '@luxora/contracts';
import { auth } from './auth-provider';
import { CityPicker } from './city-picker';
import { PropertyTypeSelect } from './property-type-select';
import { ListingMediaManager, MediaPreview, type QueuedMedia } from './listing-media-manager';
import { uploadMedia } from '../lib/media-upload';
import { formatListingPrice } from '../lib/price';
import { Button, Dialog, Input, Select, Textarea, useToast } from './ui';

type Step = 0 | 1 | 2 | 3 | 4;
const steps = ['Property', 'Location', 'Price', 'Gallery', 'Review'] as const;
const amenityOptions = [
  'Pool',
  'Gym',
  'Parking',
  'Garden',
  'Lift',
  'Security',
  'Clubhouse',
  'Play area',
  'Power backup',
  'Air conditioning',
];
const DraftListSchema = z.array(
  z.object({
    id: z.uuid(),
    title: z.string(),
    propertyId: z.string().nullable().optional(),
    version: z.number(),
  }),
);
const DraftSchema = z.object({
  id: z.uuid(),
  version: z.number(),
  payload: z.record(z.string(), z.unknown()),
});

function message(error: unknown) {
  return error instanceof z.ZodError
    ? error.issues.map((issue) => `${issue.path.join(' ')}: ${issue.message}`).join(' · ')
    : error instanceof Error
      ? error.message
      : 'The listing could not be submitted.';
}

async function responseData<T>(
  response: Response,
  schema: { parse: (value: unknown) => T },
): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message ?? 'The request could not be completed.');
  return schema.parse(body.data);
}

export function PropertyForm({
  initial,
  propertyId,
}: {
  initial?: OwnedProperty;
  propertyId?: string;
}) {
  const toast = useToast();
  const errorRef = useRef<HTMLParagraphElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [step, setStep] = useState<Step>(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [showRequired, setShowRequired] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [allowance, setAllowance] = useState<z.infer<typeof PropertyAllowanceSchema> | null>(null);
  const [allowanceError, setAllowanceError] = useState('');
  const [allowanceLoading, setAllowanceLoading] = useState(!propertyId);

  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [propertyType, setPropertyType] = useState(initial?.propertyType ?? '');
  const [bedrooms, setBedrooms] = useState(String(initial?.bedrooms ?? 0));
  const [bathrooms, setBathrooms] = useState(String(initial?.bathrooms ?? 0));
  const [features, setFeatures] = useState(initial?.features.join('\n') ?? '');
  const [amenityInput, setAmenityInput] = useState('');
  const [amenityMessage, setAmenityMessage] = useState('');
  const selectedAmenities = canonicalFeatures(features.split('\n'));
  const customAmenities = features
    .split('\n')
    .filter(
      (value) =>
        !amenityOptions.some(
          (option) => canonicalFeatures([value])[0]?.toLowerCase() === option.toLowerCase(),
        ),
    )
    .map((value) => value.trim())
    .filter(Boolean);
  function addAmenity() {
    const value = amenityInput.trim().replace(/\s+/g, ' ');
    if (!value) {
      setAmenityMessage('Enter an amenity to add.');
      return;
    }
    const normalized = canonicalFeatures([value])[0] ?? value;
    if (selectedAmenities.some((item) => item.toLowerCase() === normalized.toLowerCase())) {
      setAmenityMessage('That amenity is already added.');
      return;
    }
    setFeatures([...features.split('\n').filter((item) => item.trim()), normalized].join('\n'));
    setAmenityInput('');
    setAmenityMessage('Amenity added.');
  }
  const [street, setStreet] = useState(initial?.street ?? '');
  const [city, setCity] = useState(initial?.city ?? '');
  const [cityId, setCityId] = useState(initial?.cityId ?? '');
  const [country, setCountry] = useState(initial?.country ?? '');
  const [zip, setZip] = useState(initial?.zip ?? '');
  const [priceMode, setPriceMode] = useState<NonNullable<OwnedProperty['price']>['mode']>(
    initial?.price?.mode ?? 'fixed',
  );
  const [currency, setCurrency] = useState(initial?.price?.currency ?? 'INR');
  const [unit, setUnit] = useState<'full' | 'lakh' | 'crore'>('full');
  const [amount, setAmount] = useState(
    initial?.price && 'amount' in initial.price ? initial.price.amount : '',
  );
  const [minimum, setMinimum] = useState(
    initial?.price && 'minimum' in initial.price ? initial.price.minimum : '',
  );
  const [maximum, setMaximum] = useState(
    initial?.price && 'maximum' in initial.price ? initial.price.maximum : '',
  );
  const [specifications, setSpecifications] = useState<PropertySpecifications>(
    initial?.specifications ?? {
      areas: [],
      addressVisibility: 'exact',
      verificationStatus: 'unverified',
    },
  );
  const [mediaIds, setMediaIds] = useState(initial?.media.map((item) => item.id) ?? []);
  const [files, setFiles] = useState<QueuedMedia[]>([]);
  const [mediaOrder, setMediaOrder] = useState(initial?.media.map((item) => item.id) ?? []);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [drafts, setDrafts] = useState<z.infer<typeof DraftListSchema>>([]);
  const [draftId, setDraftId] = useState('');
  const [draftVersion, setDraftVersion] = useState<number>();
  const [draftExtras, setDraftExtras] = useState<{
    organizationId?: string;
    target?: string;
    publicationExpiresAt?: string;
  }>({
    organizationId: initial?.organizationId ?? undefined,
    target: initial?.assetId
      ? `asset:${initial.assetId}`
      : initial?.developmentId
        ? `development:${initial.developmentId}`
        : undefined,
    publicationExpiresAt: initial?.publicationExpiresAt ?? undefined,
  });
  const [selectedDraft, setSelectedDraft] = useState('');
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftMessage, setDraftMessage] = useState('');
  const [deleteDraftOpen, setDeleteDraftOpen] = useState(false);

  async function refreshDrafts() {
    try {
      const result = await responseData(await auth.request('/inventory/drafts'), DraftListSchema);
      setDrafts(result.filter((draft) => (draft.propertyId || '') === (propertyId || '')));
    } catch {
      setDraftMessage('Saved drafts are unavailable. Try again later.');
    }
  }

  useEffect(() => {
    let active = true;
    void auth
      .request('/inventory/drafts')
      .then((response) => responseData(response, DraftListSchema))
      .then((result) => {
        if (active)
          setDrafts(result.filter((draft) => (draft.propertyId || '') === (propertyId || '')));
      })
      .catch(() => {
        if (active) setDraftMessage('Saved drafts are unavailable. Try again later.');
      });
    return () => {
      active = false;
    };
  }, [propertyId]);

  async function saveDraft() {
    if (busy || draftBusy) return;
    setDraftBusy(true);
    try {
      const id = draftId || crypto.randomUUID();
      const saved = await responseData(
        await auth.request(`/inventory/drafts/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim() || 'Untitled listing',
            propertyId,
            version: draftVersion,
            payload: {
              ...draftExtras,
              title,
              description,
              propertyType,
              bedrooms,
              bathrooms,
              features,
              amenityInput,
              street,
              city,
              cityId,
              country,
              zip,
              priceMode,
              currency,
              unit,
              amount,
              minimum,
              maximum,
              specifications,
            },
          }),
        }),
        DraftSchema,
      );
      setDraftId(saved.id);
      setDraftVersion(saved.version);
      setSelectedDraft(saved.id);
      setDraftMessage(
        'Draft saved. Photos and videos are not saved in drafts; add them again when you resume.',
      );
      await refreshDrafts();
    } catch (reason) {
      setDraftMessage(message(reason));
    } finally {
      setDraftBusy(false);
    }
  }

  async function resumeDraft() {
    if (!selectedDraft || busy || draftBusy) return;
    setDraftBusy(true);
    try {
      const saved = await responseData(
        await auth.request(`/inventory/drafts/${selectedDraft}`),
        DraftSchema,
      );
      const v = saved.payload;
      const str = (key: string, fallback = '') =>
        typeof v[key] === 'string' ? (v[key] as string) : fallback;
      const specs = PropertySpecificationsSchema.safeParse(v.specifications ?? {});
      if (!specs.success)
        throw new Error('This draft contains invalid specifications and could not be restored.');
      const mode = str('priceMode', 'fixed');
      const draftCurrency = str('currency', 'INR');
      if (
        !['fixed', 'starting', 'range', 'contact'].includes(mode) ||
        !['INR', 'USD', 'EUR', 'GBP', 'AED'].includes(draftCurrency)
      )
        throw new Error('This draft contains an unsupported price or currency.');
      setTitle(str('title'));
      setDescription(str('description'));
      setPropertyType(str('propertyType'));
      setBedrooms(str('bedrooms', '0'));
      setBathrooms(str('bathrooms', '0'));
      setFeatures(str('features'));
      setAmenityInput(str('amenityInput'));
      setAmenityMessage('');
      setStreet(str('street'));
      setCity(str('city'));
      setCityId(str('cityId'));
      setCountry(str('country'));
      setZip(str('zip'));
      setPriceMode(mode as typeof priceMode);
      setCurrency(draftCurrency as typeof currency);
      const draftUnit = str('unit', 'full');
      setUnit(draftUnit === 'lakh' || draftUnit === 'crore' ? draftUnit : 'full');
      setAmount(str('amount'));
      setMinimum(str('minimum'));
      setMaximum(str('maximum'));
      setSpecifications(specs.data);
      setDraftExtras({
        organizationId: str('organizationId') || undefined,
        target: str('target') || undefined,
        publicationExpiresAt: str('publicationExpiresAt') || undefined,
      });
      setFiles([]);
      setMediaIds(initial?.media.map((item) => item.id) ?? []);
      setMediaOrder(initial?.media.map((item) => item.id) ?? []);
      setRightsConfirmed(false);
      setDraftId(saved.id);
      setDraftVersion(saved.version);
      setStep(0);
      setShowRequired(false);
      setError('');
      setDraftMessage('Draft restored. Add any new photos and videos again before submitting.');
    } catch (reason) {
      setDraftMessage(message(reason));
    } finally {
      setDraftBusy(false);
    }
  }

  async function deleteDraft() {
    if (!selectedDraft || draftBusy) return;
    setDraftBusy(true);
    try {
      const response = await auth.request(`/inventory/drafts/${selectedDraft}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('The draft could not be deleted.');
      if (draftId === selectedDraft) {
        setDraftId('');
        setDraftVersion(undefined);
      }
      setSelectedDraft('');
      setDeleteDraftOpen(false);
      setDraftMessage('Draft deleted. The details on this page are unchanged.');
      await refreshDrafts();
    } catch (reason) {
      setDraftMessage(message(reason));
    } finally {
      setDraftBusy(false);
    }
  }

  useEffect(() => {
    if (propertyId) return;
    let live = true;
    auth
      .request('/properties/my-allowance')
      .then((response) => responseData(response, PropertyAllowanceSchema))
      .then((value) => {
        if (live) setAllowance(value);
      })
      .catch((reason: unknown) => {
        if (live) setAllowanceError(message(reason));
      })
      .finally(() => {
        if (live) setAllowanceLoading(false);
      });
    return () => {
      live = false;
    };
  }, [propertyId]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  function validate(next: Step) {
    if (next >= 1) {
      if (amenityInput.trim()) throw new Error('Add the amenity you entered before continuing.');
      if (!title.trim() || !description.trim() || !propertyType.trim())
        throw new Error('Add a title, description and property type.');
      if (
        !bedrooms.trim() ||
        !bathrooms.trim() ||
        !Number.isInteger(Number(bedrooms)) ||
        Number(bedrooms) < 0 ||
        !Number.isInteger(Number(bathrooms)) ||
        Number(bathrooms) < 0
      )
        throw new Error('Enter valid bedroom and bathroom counts.');
    }
    if (next >= 2 && (!street.trim() || !cityId || !country.trim()))
      throw new Error('Enter a street address and select a city from the suggestions.');
    if (next >= 2 && !validPostcode(country, zip))
      throw new Error('Check the postal code for the selected country.');
    if (next >= 3) price();
    if (next >= 4) {
      if (mediaOrder.length < 1) throw new Error('Add at least one photograph.');
      const hasImage =
        initial?.media.some((item) => mediaIds.includes(item.id) && item.kind === 'image') ||
        files.some(
          (item) =>
            item.file.type.startsWith('image/') &&
            (!item.mediaId || mediaIds.includes(item.mediaId)),
        );
      if (!hasImage) throw new Error('Add at least one photograph.');
      if (files.length > 0 && !rightsConfirmed)
        throw new Error('Confirm your right to publish these files.');
    }
  }

  function price() {
    const convert = (value: string) => scaleMoneyAmount(value, currency === 'INR' ? unit : 'full');
    return PropertyPriceSchema.parse(
      priceMode === 'contact'
        ? { mode: 'contact', currency }
        : priceMode === 'range'
          ? { mode: 'range', currency, minimum: convert(minimum), maximum: convert(maximum) }
          : { mode: priceMode, currency, amount: convert(amount) },
    );
  }

  let displayedPrice = 'Price not set';
  if (step === 4) {
    try {
      const value = price();
      displayedPrice = formatListingPrice(value);
    } catch {
      /* The review stage validates price before entry. */
    }
  }

  function go(next: Step) {
    try {
      if (next > step) setShowRequired(true);
      if (next > step) validate(next);
      setError('');
      setShowRequired(false);
      setStep(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (reason) {
      setError(message(reason));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || draftBusy) return;
    if (step !== 4) {
      go((step + 1) as Step);
      return;
    }
    try {
      setShowRequired(true);
      validate(4);
    } catch (reason) {
      setError(message(reason));
      return;
    }
    if (!propertyId && (!allowance || allowance.remaining < 1)) {
      setError(allowanceError || 'No listing slot is available. Check your plan.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const base = {
        title,
        description,
        propertyType,
        listingType: 'sale' as const,
        street,
        city,
        cityId,
        country,
        zip,
        bedrooms: Number(bedrooms),
        bathrooms: Number(bathrooms),
        features: features
          .split('\n')
          .map((value) => value.trim())
          .filter(Boolean),
        price: price(),
        specifications: PropertySpecificationsSchema.parse(specifications),
        ...(draftExtras.organizationId ? { organizationId: draftExtras.organizationId } : {}),
        ...(draftExtras.target?.startsWith('asset:')
          ? { assetId: draftExtras.target.slice(6) }
          : {}),
        ...(draftExtras.target?.startsWith('development:')
          ? { developmentId: draftExtras.target.slice(12) }
          : {}),
        ...(draftExtras.publicationExpiresAt || initial?.publicationExpiresAt
          ? {
              publicationExpiresAt:
                draftExtras.publicationExpiresAt || initial?.publicationExpiresAt || undefined,
            }
          : {}),
      };
      // Validate all authored fields before any upload is attempted.
      z.object(PropertyInputSchema.shape)
        .omit({ mediaIds: true, latitude: true, longitude: true })
        .parse(base);
      if (!validPostcode(country, zip))
        throw new Error('Check the postal code for the selected country.');
      if (mediaOrder.length > 15) throw new Error('A listing supports at most 15 files.');
      const controller = new AbortController();
      abortRef.current = controller;
      const resolved = new Map(
        files.filter((file) => file.mediaId).map((file) => [file.key, file.mediaId!]),
      );
      for (const [index, file] of files.entries()) {
        if (file.mediaId) continue;
        setProgress(`Uploading ${index + 1} of ${files.length} files`);
        const uploaded = await uploadMedia(
          file.file,
          'property-media',
          (percent) => {
            setFiles((current) =>
              current.map((item) =>
                item.key === file.key ? { ...item, progress: percent, error: undefined } : item,
              ),
            );
          },
          controller.signal,
        );
        resolved.set(file.key, uploaded.mediaId);
        setMediaIds((current) =>
          current.includes(uploaded.mediaId) ? current : [...current, uploaded.mediaId],
        );
        setFiles((current) =>
          current.map((item) =>
            item.key === file.key ? { ...item, mediaId: uploaded.mediaId } : item,
          ),
        );
      }
      for (const file of files) {
        const id = resolved.get(file.key);
        if (!id) continue;
        const response = await auth.request(`/media/${id}/metadata`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            altText: file.altText || title,
            caption: file.caption || '',
            category:
              file.category ?? (file.file.type.startsWith('video/') ? 'video_tour' : 'other'),
            rightsConfirmed,
          }),
        });
        if (!response.ok) throw new Error('Media details could not be saved. Retry submission.');
      }
      const point =
        initial &&
        street === initial.street &&
        city === initial.city &&
        cityId === (initial.cityId ?? '') &&
        country === initial.country &&
        zip === initial.zip &&
        initial.latitude !== null &&
        initial.longitude !== null
          ? { latitude: initial.latitude, longitude: initial.longitude }
          : {};
      const input: PropertyInput = PropertyInputSchema.parse({
        ...base,
        mediaIds: mediaOrder.map((key) => resolved.get(key) ?? key),
        ...point,
      });
      setProgress(
        propertyId ? 'Sending your changes for review' : 'Sending your property for review',
      );
      const response = await auth.request(
        propertyId ? `/properties/request-edit/${propertyId}` : '/properties',
        {
          method: propertyId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        },
      );
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error?.message ?? 'The listing could not be submitted.');
      }
      if (draftId)
        await auth
          .request(`/inventory/drafts/${draftId}`, { method: 'DELETE' })
          .catch(() => undefined);
      toast(propertyId ? 'Changes sent for review.' : 'Property sent for review.', 'success');
      window.location.assign('/profile');
    } catch (reason) {
      const text = message(reason);
      setError(text);
      toast(text, 'error');
    } finally {
      setBusy(false);
      setProgress('');
      abortRef.current = null;
    }
  }

  return (
    <form
      className="property-form property-wizard"
      onSubmit={(event) => void submit(event)}
      noValidate
    >
      <header className="property-wizard-header">
        <p className="property-wizard-kicker">
          LUXORA ESTATES / {propertyId ? 'EDIT PROPERTY' : 'SUBMIT A PROPERTY'}
        </p>
        <h1>
          {propertyId
            ? 'Shape the next chapter of your listing.'
            : 'Introduce your property to the world.'}
        </h1>
        <p>
          {propertyId
            ? 'Changes go to our team for review. Your current listing remains visible until approved.'
            : 'A thoughtful listing begins with the essentials. Complete each stage, then review before sending.'}
        </p>
      </header>
      <div className="property-drafts">
        <div>
          <strong>Save your progress</strong>
          <p>Return to your property details later. Photos and videos must be added again.</p>
        </div>
        <Button type="button" disabled={busy} loading={draftBusy} onClick={() => void saveDraft()}>
          Save draft
        </Button>
        {drafts.length > 0 && (
          <div className="property-drafts-controls">
            <Select
              label="Saved drafts"
              value={selectedDraft}
              disabled={busy || draftBusy}
              onChange={(event) => setSelectedDraft(event.target.value)}
            >
              <option value="">Choose a draft</option>
              {drafts.map((draft) => (
                <option key={draft.id} value={draft.id}>
                  {draft.title}
                </option>
              ))}
            </Select>
            <Button
              type="button"
              disabled={!selectedDraft || busy || draftBusy}
              onClick={() => void resumeDraft()}
            >
              Resume
            </Button>
            <Button
              type="button"
              variant="quiet"
              disabled={!selectedDraft || busy || draftBusy}
              onClick={() => setDeleteDraftOpen(true)}
            >
              Delete
            </Button>
          </div>
        )}
        {draftMessage && (
          <p role="status" className="property-drafts-message">
            {draftMessage}
          </p>
        )}
      </div>
      <Dialog
        open={deleteDraftOpen}
        onClose={() => {
          if (!draftBusy) setDeleteDraftOpen(false);
        }}
        title="Delete saved draft?"
        description="This deletes the saved draft. The details currently on this page will remain."
      >
        <p>
          <strong>{drafts.find((draft) => draft.id === selectedDraft)?.title}</strong>
        </p>
        <div className="property-wizard-actions">
          <Button type="button" disabled={draftBusy} onClick={() => setDeleteDraftOpen(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={draftBusy}
            onClick={() => void deleteDraft()}
          >
            Delete draft
          </Button>
        </div>
      </Dialog>
      <nav className="property-wizard-steps" aria-label="Submission stages">
        {steps.map((label, index) => (
          <button
            key={label}
            type="button"
            aria-current={index === step ? 'step' : undefined}
            onClick={() => go(index as Step)}
            disabled={busy || index > step + 1}
          >
            <span>{String(index + 1).padStart(2, '0')}</span>
            {label}
          </button>
        ))}
      </nav>
      <div className="property-wizard-layout">
        <div className="property-wizard-main">
          {error && (
            <p
              ref={errorRef}
              tabIndex={-1}
              className="field-error property-wizard-error"
              role="alert"
            >
              {error}
            </p>
          )}
          {step === 0 && (
            <section aria-labelledby="wizard-property-title">
              <div className="property-wizard-section-heading">
                <span>01 / THE PROPERTY</span>
                <h2 id="wizard-property-title">Tell its story.</h2>
                <p>Start with the facts a buyer needs to understand the space.</p>
              </div>
              <Input
                label="Listing title"
                error={showRequired && !title.trim() ? 'Enter a listing title.' : undefined}
                required
                value={title}
                disabled={busy}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="A clear name for your property"
              />
              <div
                className={`field ${showRequired && !propertyType.trim() ? 'property-wizard-invalid' : ''}`}
              >
                <label htmlFor="wizard-type">Property type</label>
                <PropertyTypeSelect
                  id="wizard-type"
                  invalid={showRequired && !propertyType.trim()}
                  describedBy={
                    showRequired && !propertyType.trim() ? 'wizard-type-error' : undefined
                  }
                  value={propertyType}
                  onValueChange={setPropertyType}
                  required
                  disabled={busy}
                />
                {showRequired && !propertyType.trim() && (
                  <p id="wizard-type-error" className="field-error" role="alert">
                    Select a property type.
                  </p>
                )}
              </div>
              <div className="form-grid">
                <Input
                  label="Bedrooms"
                  error={
                    showRequired &&
                    (!bedrooms.trim() ||
                      !Number.isInteger(Number(bedrooms)) ||
                      Number(bedrooms) < 0)
                      ? 'Enter a valid number.'
                      : undefined
                  }
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={bedrooms}
                  disabled={busy}
                  onChange={(event) => setBedrooms(event.target.value)}
                />
                <Input
                  label="Bathrooms"
                  error={
                    showRequired &&
                    (!bathrooms.trim() ||
                      !Number.isInteger(Number(bathrooms)) ||
                      Number(bathrooms) < 0)
                      ? 'Enter a valid number.'
                      : undefined
                  }
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={bathrooms}
                  disabled={busy}
                  onChange={(event) => setBathrooms(event.target.value)}
                />
              </div>
              <Textarea
                label="Description"
                error={showRequired && !description.trim() ? 'Enter a description.' : undefined}
                required
                rows={7}
                value={description}
                disabled={busy}
                onChange={(event) => setDescription(event.target.value)}
                hint="Describe the property accurately. Only claim features you can verify."
              />
              <fieldset className="property-amenities" disabled={busy}>
                <legend>Amenities</legend>
                <p>Select the amenities available at this property.</p>
                <div className="property-amenities-options">
                  {amenityOptions.map((option) => (
                    <label key={option}>
                      <input
                        type="checkbox"
                        checked={selectedAmenities.some(
                          (item) => item.toLowerCase() === option.toLowerCase(),
                        )}
                        onChange={(event) => {
                          const next = features
                            .split('\n')
                            .filter(
                              (value) =>
                                value.trim() &&
                                canonicalFeatures([value])[0]?.toLowerCase() !==
                                  option.toLowerCase(),
                            );
                          if (event.target.checked) next.push(option);
                          setFeatures(next.join('\n'));
                        }}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
                <div className="property-amenity-add">
                  <Input
                    label="Add another amenity"
                    value={amenityInput}
                    disabled={busy}
                    onChange={(event) => {
                      setAmenityInput(event.target.value);
                      setAmenityMessage('');
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addAmenity();
                      }
                    }}
                    placeholder="Enter an amenity"
                  />
                  <Button type="button" disabled={busy} onClick={addAmenity}>
                    Add
                  </Button>
                </div>
                {amenityMessage && (
                  <p role="status" className="property-amenity-message">
                    {amenityMessage}
                  </p>
                )}
                {customAmenities.length > 0 && (
                  <ul className="property-amenity-custom" aria-label="Other amenities">
                    {customAmenities.map((item, index) => (
                      <li key={`${item}-${index}`}>
                        <span>{item}</span>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Remove ${item}`}
                          onClick={() =>
                            setFeatures(
                              features
                                .split('\n')
                                .filter(
                                  (value) => value.trim().toLowerCase() !== item.toLowerCase(),
                                )
                                .join('\n'),
                            )
                          }
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </fieldset>
            </section>
          )}
          {step === 1 && (
            <section aria-labelledby="wizard-location-title">
              <div className="property-wizard-section-heading">
                <span>02 / LOCATION</span>
                <h2 id="wizard-location-title">Place it on the map.</h2>
                <p>Select a city from the directory. Coordinates are optional and never guessed.</p>
              </div>
              <Input
                label="Street address"
                error={showRequired && !street.trim() ? 'Enter a street address.' : undefined}
                autoComplete="street-address"
                required
                value={street}
                disabled={busy}
                onChange={(event) => setStreet(event.target.value)}
              />
              <div className="form-grid">
                <CityPicker
                  label="City"
                  error={
                    showRequired && !cityId ? 'Select a city from the suggestions.' : undefined
                  }
                  value={city}
                  cityId={cityId}
                  required
                  disabled={busy}
                  onTextChange={(value) => {
                    setCity(value);
                    setCityId('');
                  }}
                  onSelect={(value) => {
                    setCity(value.name);
                    setCityId(value.id);
                    setCountry(value.country);
                  }}
                />
                <Input
                  label="Country"
                  error={showRequired && !country.trim() ? 'Enter a country.' : undefined}
                  autoComplete="country-name"
                  required
                  value={country}
                  disabled={busy}
                  onChange={(event) => {
                    setCountry(event.target.value);
                    setCityId('');
                  }}
                />
              </div>
              <Input
                label="Postal code"
                error={
                  showRequired && !validPostcode(country, zip)
                    ? 'Check the postal code for the selected country.'
                    : undefined
                }
                autoComplete="postal-code"
                value={zip}
                disabled={busy}
                onChange={(event) => setZip(event.target.value)}
              />
              <Select
                label="Address shown to the public"
                value={specifications.addressVisibility}
                disabled={busy}
                onChange={(event) =>
                  setSpecifications({
                    ...specifications,
                    addressVisibility: event.target.value as 'exact' | 'approximate',
                  })
                }
              >
                <option value="exact">Exact address</option>
                <option value="approximate">Approximate area</option>
              </Select>
            </section>
          )}
          {step === 2 && (
            <section aria-labelledby="wizard-price-title">
              <div className="property-wizard-section-heading">
                <span>03 / ASKING PRICE</span>
                <h2 id="wizard-price-title">Set clear terms.</h2>
                <p>Choose how the asking price should appear to buyers.</p>
              </div>
              <div className="form-grid">
                <Select
                  label="Price format"
                  value={priceMode}
                  disabled={busy}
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
                  disabled={busy}
                  onChange={(event) => {
                    setCurrency(event.target.value as typeof currency);
                    if (event.target.value !== 'INR') setUnit('full');
                  }}
                >
                  {['INR', 'USD', 'EUR', 'GBP', 'AED'].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </Select>
              </div>
              {priceMode !== 'contact' && (
                <Select
                  label="Amount units"
                  value={unit}
                  disabled={busy}
                  onChange={(event) => setUnit(event.target.value as typeof unit)}
                >
                  <option value="full">Full amount</option>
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
                    error={showRequired && !minimum.trim() ? 'Enter a minimum price.' : undefined}
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={minimum}
                    disabled={busy}
                    onChange={(event) => setMinimum(event.target.value)}
                  />
                  <Input
                    label="Maximum price"
                    error={showRequired && !maximum.trim() ? 'Enter a maximum price.' : undefined}
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={maximum}
                    disabled={busy}
                    onChange={(event) => setMaximum(event.target.value)}
                  />
                </div>
              ) : (
                priceMode !== 'contact' && (
                  <Input
                    label="Asking price"
                    error={showRequired && !amount.trim() ? 'Enter an asking price.' : undefined}
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={amount}
                    disabled={busy}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                )
              )}
            </section>
          )}
          {step === 3 && (
            <section aria-labelledby="wizard-gallery-title">
              <div className="property-wizard-section-heading">
                <span>04 / GALLERY</span>
                <h2 id="wizard-gallery-title">Show the space.</h2>
                <p>
                  Add at least one photograph. Arrange up to 15 photos or videos in the order buyers
                  should see them.
                </p>
              </div>
              <ListingMediaManager
                existing={initial?.media}
                state={{ selectedIds: mediaIds, files, order: mediaOrder }}
                disabled={busy}
                onChange={(next) => {
                  setMediaIds(next.selectedIds);
                  setFiles(next.files);
                  setMediaOrder(next.order);
                }}
              />
              {showRequired &&
                !mediaOrder.some(
                  (key) =>
                    files.some((item) => item.key === key && item.file.type.startsWith('image/')) ||
                    initial?.media.some((item) => item.id === key && item.kind === 'image'),
                ) && (
                  <p className="field-error" role="alert">
                    Add at least one photograph.
                  </p>
                )}
              {files.length > 0 && (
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
              {showRequired && files.length > 0 && !rightsConfirmed && (
                <p className="field-error" role="alert">
                  Confirm your permission to publish these files.
                </p>
              )}
            </section>
          )}
          {step === 4 && (
            <section aria-labelledby="wizard-review-title">
              <div className="property-wizard-section-heading">
                <span>05 / REVIEW</span>
                <h2 id="wizard-review-title">One final look.</h2>
                <p>Check each detail before sending your property to the review team.</p>
              </div>
              <div className="property-wizard-review">
                <div>
                  <span>PROPERTY</span>
                  <strong>{title}</strong>
                  <p>
                    {propertyType} · {bedrooms} bedrooms · {bathrooms} bathrooms
                  </p>
                  <Button type="button" onClick={() => go(0)}>
                    Edit details
                  </Button>
                </div>
                <div>
                  <span>LOCATION</span>
                  <strong>
                    {city}, {country}
                  </strong>
                  <p>
                    {street}
                    {zip ? ` · ${zip}` : ''}
                  </p>
                  <Button type="button" onClick={() => go(1)}>
                    Edit location
                  </Button>
                </div>
                <div>
                  <span>PRICE</span>
                  <strong>{displayedPrice}</strong>
                  <p>
                    {priceMode === 'starting'
                      ? 'Starting from'
                      : priceMode === 'range'
                        ? 'Price range'
                        : priceMode === 'fixed'
                          ? 'Fixed price'
                          : ''}
                  </p>
                  <Button type="button" onClick={() => go(2)}>
                    Edit price
                  </Button>
                </div>
                <div>
                  <span>GALLERY</span>
                  <strong>
                    {mediaOrder.length} file{mediaOrder.length === 1 ? '' : 's'}
                  </strong>
                  <p>At least one photograph required</p>
                  <Button type="button" onClick={() => go(3)}>
                    Edit gallery
                  </Button>
                </div>
              </div>
              <Button type="button" onClick={() => setPreviewOpen(true)}>
                Open full preview
              </Button>
              {!propertyId && (
                <p className="property-wizard-allowance" role={allowanceError ? 'alert' : 'status'}>
                  {allowanceLoading
                    ? 'Checking listing allowance…'
                    : allowance
                      ? `${allowance.remaining} of ${allowance.limit} listing slots available`
                      : allowanceError || 'Listing allowance unavailable'}
                </p>
              )}
              <p className="field-hint">
                Submission creates a pending listing. It becomes public only after approval.
              </p>
            </section>
          )}
          {progress && (
            <p role="status" aria-live="polite" className="property-wizard-progress">
              {progress}
            </p>
          )}
          <div className="property-wizard-actions">
            {step > 0 && (
              <Button type="button" disabled={busy} onClick={() => go((step - 1) as Step)}>
                Back
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              loading={busy || (step === 4 && allowanceLoading)}
              disabled={step === 4 && !propertyId && (!allowance || allowance.remaining < 1)}
            >
              {step === 4
                ? propertyId
                  ? 'Send changes for review'
                  : 'Submit property for review'
                : 'Continue'}
            </Button>
            {busy && (
              <Button type="button" onClick={() => abortRef.current?.abort()}>
                Cancel upload
              </Button>
            )}
          </div>
        </div>
        <aside className="property-wizard-aside">
          <span>YOUR SUBMISSION</span>
          <strong>{title || 'Your property'}</strong>
          <p>{city && country ? `${city}, ${country}` : 'Location to be added'}</p>
          <div className="property-wizard-aside-line" />
          <p>
            Stage {step + 1} of {steps.length}
          </p>
          <small>
            Your details stay on this page if a request fails. Media uploads can be retried.
          </small>
        </aside>
      </div>
      <Dialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Property preview"
        description="Review how your property details come together."
        className="property-preview-dialog"
      >
        <div className="property-preview-gallery">
          {mediaOrder.map((key) => {
            const file = files.find((item) => item.key === key);
            const attached = initial?.media.find((item) => item.id === key);
            return (
              <MediaPreview
                key={key}
                file={file?.file}
                url={attached?.url}
                kind={file?.file.type.startsWith('video/') ? 'video' : (attached?.kind ?? 'image')}
                label={file?.altText || attached?.altText || title || 'Property media'}
              />
            );
          })}
        </div>
        <div className="property-preview-content">
          <div className="property-preview-heading">
            <div>
              <span className="property-preview-kicker">
                {propertyType || 'PROPERTY'} · FOR SALE
              </span>
              <h3>{title || 'Untitled property'}</h3>
              <p>
                {[street, city, country, zip].filter(Boolean).join(', ') || 'Location not added'}
              </p>
            </div>
            <div className="property-preview-price">
              <span>
                {priceMode === 'starting'
                  ? 'STARTING FROM'
                  : priceMode === 'range'
                    ? 'PRICE RANGE'
                    : 'ASKING PRICE'}
              </span>
              <strong>{displayedPrice}</strong>
            </div>
          </div>
          <div className="property-preview-facts">
            <span>
              <strong>{bedrooms}</strong> Bedrooms
            </span>
            <span>
              <strong>{bathrooms}</strong> Bathrooms
            </span>
            <span>
              <strong>{propertyType || '—'}</strong> Property type
            </span>
          </div>
          <div className="property-preview-description">
            <h4>About this property</h4>
            <p>{description || 'No description yet.'}</p>
          </div>
          {features.trim() && (
            <div className="property-preview-description">
              <h4>Amenities</h4>
              <ul>
                {features
                  .split('\n')
                  .map((feature) => feature.trim())
                  .filter(Boolean)
                  .map((feature, index) => (
                    <li key={index}>{feature}</li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      </Dialog>
    </form>
  );
}
