'use client';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { auth } from './auth-provider';
import { Button, Input, Select, Textarea, ErrorState, Card } from './ui';
import { CityPicker } from './city-picker';
import type { CityLocation } from '@luxora/contracts';
type Row = {
  id: string;
  name?: string;
  reference?: string;
  organizationId?: string;
  developmentId?: string;
  country?: string;
  city?: string;
};
type Inventory = {
  organizations: Row[];
  developments: Row[];
  buildings: Row[];
  unitTypes: Row[];
  assets: Row[];
  offices: Row[];
};
const empty: Inventory = {
  organizations: [],
  developments: [],
  buildings: [],
  unitTypes: [],
  assets: [],
  offices: [],
};
export function InventoryWorkspace() {
  const [inventory, setInventory] = useState<Inventory>(empty);
  const [kind, setKind] = useState('organizations');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formVersion, setFormVersion] = useState(0);
  const [message, setMessage] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [developmentId, setDevelopmentId] = useState('');
  const [locationCity, setLocationCity] = useState<CityLocation | null>(null);
  const [cityText, setCityText] = useState('');
  async function load() {
    const response = await auth.request('/inventory');
    const body = await response.json();
    if (!response.ok) throw new Error(body.error?.message ?? 'Inventory unavailable.');
    setInventory({
      organizations: body.data.organizations,
      developments: body.data.developments,
      buildings: body.data.buildings,
      unitTypes: body.data.unitTypes,
      assets: body.data.assets,
      offices: body.data.offices,
    });
  }
  useEffect(() => {
    queueMicrotask(
      () =>
        void load()
          .catch((reason) =>
            setError(reason instanceof Error ? reason.message : 'Inventory unavailable.'),
          )
          .finally(() => setLoading(false)),
    );
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    let input: Record<string, unknown>;
    if (kind === 'organizations')
      input = {
        name: values.name,
        legalName: values.legalName,
        countryCode: String(values.countryCode).toUpperCase(),
        ...(values.website ? { website: values.website } : {}),
      };
    else if (kind === 'developments')
      input = {
        organizationId,
        name: values.name,
        country: values.country,
        city: values.city,
        description: values.description,
        status: values.status,
        amenities: String(values.amenities ?? '')
          .split('\n')
          .map((value) => value.trim())
          .filter(Boolean),
      };
    else if (kind === 'offices')
      input = {
        organizationId,
        name: values.name,
        country: values.country,
        city: values.city,
        ...(values.address ? { address: values.address } : {}),
        ...(values.phone ? { phone: values.phone } : {}),
      };
    else if (kind === 'buildings')
      input = {
        developmentId,
        name: values.name,
        ...(values.totalFloors ? { totalFloors: Number(values.totalFloors) } : {}),
      };
    else if (kind === 'unit-types')
      input = {
        developmentId,
        name: values.name,
        bedrooms: Number(values.bedrooms),
        bathrooms: Number(values.bathrooms),
        areas: values.area
          ? [{ amount: values.area, unit: values.areaUnit, basis: values.areaBasis }]
          : [],
      };
    else
      input = {
        organizationId,
        ...(developmentId ? { developmentId } : {}),
        ...(values.buildingId ? { buildingId: values.buildingId } : {}),
        ...(values.unitTypeId ? { unitTypeId: values.unitTypeId } : {}),
        kind: values.kind,
        reference: values.reference,
        country: values.country,
        city: values.city,
        specifications: { areas: [], addressVisibility: 'exact', verificationStatus: 'unverified' },
      };
    try {
      if (['developments', 'assets', 'offices'].includes(kind)) {
        if (!locationCity)
          throw new Error('Select a city, region and country from the suggestions.');
        input = {
          ...input,
          city: locationCity.name,
          country: locationCity.country,
          cityId: locationCity.id,
        };
      }
      const response = await auth.request(`/inventory/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? 'Record could not be saved.');
      form.reset();
      setLocationCity(null);
      setCityText('');
      setDevelopmentId('');
      setFormVersion((value) => value + 1);
      setMessage('Record saved.');
      try {
        await load();
      } catch {
        setError(
          'Your record was saved, but the inventory could not be refreshed. Retry loading before adding it again.',
        );
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  }
  const projects = inventory.developments.filter((item) => item.organizationId === organizationId);
  return (
    <section className="inventory-workspace">
      <div className="section-heading">
        <div>
          <p>
            Start with an organization, then add its developments, buildings and units. Link this
            inventory when submitting a listing.
          </p>
        </div>
        <Link href="/sell" className="button button-primary">
          Create listing
        </Link>
      </div>
      {error && (
        <ErrorState>
          {error}
          <Button
            disabled={busy || loading}
            onClick={() => {
              setError('');
              setLoading(true);
              void load()
                .catch((reason) =>
                  setError(reason instanceof Error ? reason.message : 'Inventory unavailable.'),
                )
                .finally(() => setLoading(false));
            }}
          >
            Retry loading
          </Button>
        </ErrorState>
      )}
      {message && (
        <p role="status" className="inventory-success">
          {message}
        </p>
      )}
      {loading && <p role="status">Loading inventory…</p>}
      <div className="inventory-layout">
        <section className="inventory-records" aria-label="Your inventory">
          <h2>Your inventory</h2>
          {Object.entries(inventory).map(([key, items]) => (
            <section className="inventory-group" key={key}>
              <h3>
                {key === 'unitTypes'
                  ? 'Unit configurations'
                  : key.charAt(0).toUpperCase() + key.slice(1)}
              </h3>
              {items.length ? (
                <ul>
                  {items.map((item) => (
                    <li key={item.id}>
                      <strong>{item.name ?? item.reference}</strong>
                      {item.city && (
                        <span>
                          {item.city}, {item.country}
                        </span>
                      )}
                      <details className="inventory-reference">
                        <summary>Record reference</summary>
                        <code>{item.id}</code>
                      </details>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No records yet.</p>
              )}
            </section>
          ))}
        </section>
        <Card className="inventory-editor">
          <form
            key={`${kind}:${organizationId}:${developmentId}:${formVersion}`}
            className="inventory-form"
            onSubmit={(event) => void submit(event)}
          >
            <h2>Add inventory</h2>
            <p className="muted">
              Choose a record type. Required fields must be completed before saving.
            </p>
            <fieldset disabled={busy || loading}>
              <Select
                label="Record type"
                value={kind}
                onChange={(event) => {
                  setKind(event.target.value);
                  setMessage('');
                  setError('');
                  setDevelopmentId('');
                }}
              >
                {[
                  ['organizations', 'Organization'],
                  ['developments', 'Development'],
                  ['buildings', 'Building / tower'],
                  ['unit-types', 'Unit configuration'],
                  ['assets', 'Individual asset'],
                  ['offices', 'Office / branch'],
                ].map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              {kind !== 'organizations' && inventory.organizations.length === 0 && !loading && (
                <p className="inventory-guidance">
                  Create an organization first to add this record type.
                </p>
              )}
              {['buildings', 'unit-types'].includes(kind) &&
                organizationId &&
                projects.length === 0 && (
                  <p className="inventory-guidance">
                    Add a development to this organization first.
                  </p>
                )}
              {kind !== 'organizations' && (
                <Select
                  label="Organization"
                  required
                  value={organizationId}
                  onChange={(event) => {
                    setOrganizationId(event.target.value);
                    setDevelopmentId('');
                  }}
                >
                  <option value="">Choose organization</option>
                  {inventory.organizations.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              )}
              {['buildings', 'unit-types', 'assets'].includes(kind) && (
                <Select
                  label="Development"
                  required={kind !== 'assets'}
                  value={developmentId}
                  onChange={(event) => setDevelopmentId(event.target.value)}
                >
                  <option value="">
                    {kind === 'assets' ? 'Standalone asset' : 'Choose development'}
                  </option>
                  {projects.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </Select>
              )}
              {kind !== 'assets' && (
                <Input
                  label="Name"
                  name="name"
                  required
                  minLength={kind === 'organizations' || kind === 'developments' ? 2 : 1}
                  maxLength={kind === 'developments' ? 200 : 160}
                />
              )}
              {kind === 'organizations' && (
                <>
                  <Input
                    label="Legal name"
                    name="legalName"
                    required
                    minLength={2}
                    maxLength={200}
                  />
                  <Input
                    label="Country code"
                    name="countryCode"
                    hint="Two-letter ISO code, such as IN, US, GB or AE."
                    pattern="[A-Za-z]{2}"
                    maxLength={2}
                    required
                  />
                  <Input label="Website" name="website" type="url" />
                </>
              )}
              {['developments', 'assets', 'offices'].includes(kind) && (
                <>
                  <CityPicker
                    required
                    value={cityText}
                    cityId={locationCity?.id}
                    onTextChange={(value) => {
                      setCityText(value);
                      setLocationCity(null);
                    }}
                    onSelect={(value) => {
                      setCityText(value.name);
                      setLocationCity(value);
                    }}
                  />
                  {locationCity && (
                    <p className="field-hint">
                      {locationCity.region}, {locationCity.country}
                    </p>
                  )}
                </>
              )}
              {kind === 'offices' && (
                <>
                  <Input label="Office address" name="address" maxLength={500} />
                  <Input label="Office phone" name="phone" maxLength={40} />
                </>
              )}
              {kind === 'developments' && (
                <>
                  <Textarea label="Description" name="description" required maxLength={10000} />
                  <Select label="Construction status" name="status">
                    <option value="planned">Planned</option>
                    <option value="under_construction">Under construction</option>
                    <option value="ready">Ready</option>
                  </Select>
                  <Textarea label="Amenities" name="amenities" hint="One per line" />
                </>
              )}
              {kind === 'buildings' && (
                <Input label="Total floors" name="totalFloors" type="number" min="1" step="1" />
              )}
              {kind === 'unit-types' && (
                <>
                  <Input label="Bedrooms" name="bedrooms" type="number" min="0" step="1" required />
                  <Input
                    label="Bathrooms"
                    name="bathrooms"
                    type="number"
                    min="0"
                    step="1"
                    required
                  />
                  <Input label="Area" name="area" type="number" min="0.0001" step="0.0001" />
                  <Select label="Area unit" name="areaUnit">
                    {['sqft', 'sqm', 'acre', 'hectare'].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </Select>
                  <Select label="Area basis" name="areaBasis">
                    {['carpet', 'built_up', 'saleable', 'plot'].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </Select>
                </>
              )}
              {kind === 'assets' && (
                <>
                  <Input label="Unique asset reference" name="reference" required />
                  <Select label="Asset type" name="kind">
                    {['apartment', 'house', 'land', 'other'].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </Select>
                  {developmentId && (
                    <>
                      <Select label="Building (optional)" name="buildingId">
                        <option value="">Not specified</option>
                        {inventory.buildings
                          .filter((item) => item.developmentId === developmentId)
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                      </Select>
                      <Select label="Unit configuration (optional)" name="unitTypeId">
                        <option value="">Not specified</option>
                        {inventory.unitTypes
                          .filter((item) => item.developmentId === developmentId)
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                      </Select>
                    </>
                  )}
                </>
              )}
            </fieldset>
            <div className="inventory-form-actions">
              <Button
                type="submit"
                variant="primary"
                loading={busy}
                disabled={
                  loading ||
                  (kind !== 'organizations' && !organizationId) ||
                  (['buildings', 'unit-types'].includes(kind) && !developmentId)
                }
              >
                Save record
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </section>
  );
}
