'use client';
import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  DataTable,
  Dialog,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from './ui';
import { CurrencySelect, Price } from './currency';
import { WorkspaceShell } from './site-shell';
import { formatPrice, type DisplayPrice } from '../lib/price';
import type { PropertyCard } from '@luxora/contracts';
import { PropertyCards } from './property-cards';

const cardFixture: PropertyCard = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Example courtyard residence',
  propertyType: 'Villa',
  listingType: 'sale',
  city: 'Bengaluru',
  country: 'India',
  bedrooms: 4,
  bathrooms: 3,
  price: { mode: 'fixed', currency: 'INR', amount: '24500000' },
  legacyPriceText: null,
  coverMedia: {
    id: '00000000-0000-4000-8000-000000000011',
    url: 'http://127.0.0.1:3000/luxora-editorial-hero.webp',
    kind: 'image',
    displayOrder: 0,
    altText: 'Illustrative architectural artwork for this design example',
  },
  builder: {
    id: '00000000-0000-4000-8000-000000000021',
    name: 'Example builder',
    company: 'Example Estates',
    phone: null,
    photoUrl: null,
    bio: null,
    specializations: [],
    createdAt: '2026-01-01T00:00:00Z',
  },
  createdAt: '2026-01-01T00:00:00Z',
};

const samples = [
  { kind: 'fixed', currency: 'INR', amount: '12500000' },
  { kind: 'starting', currency: 'USD', amount: '250000.50' },
  { kind: 'range', currency: 'EUR', minimum: '400000', maximum: '600000' },
  { kind: 'contact', currency: 'GBP' },
  { kind: 'legacy', text: 'Price on application (legacy display text)' },
] as const satisfies readonly DisplayPrice[];
export function DesignPreview() {
  const [dialog, setDialog] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [validated, setValidated] = useState(false);
  const [message, setMessage] = useState('');
  const [selectResult, setSelectResult] = useState('');
  const toast = useToast();
  return (
    <main className="preview container">
      <p className="eyebrow">INTERNAL / DEVELOPMENT ONLY</p>
      <h1 className="page-title">The Luxora design system</h1>
      <p className="muted">
        Component fixtures for review. All records, prices and actions below are examples, not
        inventory or commercial terms.
      </p>
      <section className="preview-section" aria-labelledby="listing-cards-title">
        <h2 id="listing-cards-title">Property card examples</h2>
        <p className="muted">
          Fictional design fixtures. The image is illustrative artwork; these are not available
          properties.
        </p>
        <PropertyCards
          properties={[
            cardFixture,
            {
              ...cardFixture,
              id: '00000000-0000-4000-8000-000000000002',
              title: 'Example apartment with a longer title to review two-line wrapping',
              propertyType: 'Apartment',
              coverMedia: null,
              bedrooms: 2,
              bathrooms: 2,
              price: { mode: 'contact', currency: 'INR' },
            },
            {
              ...cardFixture,
              id: '00000000-0000-4000-8000-000000000003',
              title: 'Example penthouse',
              propertyType: 'Penthouse',
              coverMedia: {
                ...cardFixture.coverMedia!,
                url: 'http://127.0.0.1:3000/design-fixture-missing-photo.webp',
              },
              price: { mode: 'range', currency: 'INR', minimum: '35000000', maximum: '48000000' },
            },
          ]}
        />
      </section>
      <section className="preview-section" aria-labelledby="select-check-title">
        <h2 id="select-check-title">Dropdown form check</h2>
        <p>
          This local fixture does not save data. Check keyboard selection, required validation,
          submitted values and Reset.
        </p>
        <form
          className="stacked-form"
          onSubmit={(event) => {
            event.preventDefault();
            setSelectResult(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
          }}
        >
          <Select label="Required selection" name="requiredChoice" required defaultValue="">
            <option value="" disabled>
              Choose an option
            </option>
            <option value="a">Option A</option>
            <option value="b">Option B</option>
          </Select>
          <Select label="Reset to second option" name="resetChoice" defaultValue="second">
            <option value="first">First option</option>
            <option value="second">Second option</option>
          </Select>
          <Select label="Disabled selection" name="disabledChoice" disabled defaultValue="disabled">
            <option value="disabled">Unavailable</option>
          </Select>
          <div>
            <Button type="submit">Check values</Button>
            <Button type="reset" onClick={() => setSelectResult('')}>
              Reset
            </Button>
          </div>
          <output aria-live="polite">{selectResult}</output>
        </form>
      </section>
      <section className="preview-section" aria-labelledby="tokens-title">
        <h2 id="tokens-title">Material & typography</h2>
        <div className="preview-grid">
          {[
            ['Limestone', '#F5F2EC'],
            ['Secondary', '#FBF9F5'],
            ['Panel', '#FFFDFA'],
            ['Raised', '#EEE9E1'],
            ['Ink', '#181A18'],
            ['Bronze', '#8B684B'],
          ].map(([label, color]) => (
            <div key={label}>
              <div className="swatch" style={{ background: color }} />
              <p>
                {label} <span className="muted">{color}</span>
              </p>
            </div>
          ))}
        </div>
        <h3>Editorial headings / Georgia</h3>
        <p>Interface text / Geist. Readable details, clear choices. 0123456789</p>
      </section>
      <section className="preview-section" aria-labelledby="controls-title">
        <h2 id="controls-title">Controls & states</h2>
        <div className="preview-row">
          <Button variant="primary" onClick={() => toast('Example action completed.')}>
            Primary action
          </Button>
          <Button onClick={() => toast('Example secondary action completed.')}>
            Secondary action
          </Button>
          <Button variant="quiet" onClick={() => toast('Example quiet action completed.')}>
            Quiet action
          </Button>
          <Button variant="danger" onClick={() => setDialog(true)}>
            Remove example
          </Button>
          <Button disabled>Unavailable</Button>
          <Button loading>Saving example…</Button>
        </div>
        <div className="preview-row">
          <Badge>Unavailable</Badge>
          <Badge tone="pending">Pending review</Badge>
          <Badge tone="success">Approved</Badge>
          <Badge tone="error">Rejected</Badge>
        </div>
        <form
          className="preview-form"
          onSubmit={(event) => {
            event.preventDefault();
            setValidated(true);
          }}
          noValidate
        >
          <Input
            label="Example name"
            placeholder="Enter a name"
            hint="A persistent label remains above the input."
            required
            error={validated ? 'This example demonstrates an inline validation error.' : undefined}
          />
          <Input label="Read-only example" readOnly value="Value retained" />
          <Select label="Example selection" defaultValue="all">
            <option value="all">All examples</option>
            <option value="one">One example</option>
          </Select>
          <Input label="Disabled example" disabled value="Unavailable" />
          <Textarea label="Example notes" hint="No information is submitted or saved." />
          <div>
            <Checkbox label="Example preference" />
            <Checkbox label="Disabled preference" disabled />
            <Button type="submit">Show validation state</Button>
          </div>
        </form>
      </section>
      <section className="preview-section" aria-labelledby="overlays-title">
        <h2 id="overlays-title">Dialogs, drawers & feedback</h2>
        <div className="preview-row">
          <Button onClick={() => setDialog(true)}>Open confirmation</Button>
          <Button onClick={() => setDrawer(true)}>Open drawer</Button>
          <Button onClick={() => toast('Example saved. No data was changed.')}>
            Success toast
          </Button>
          <Button onClick={() => toast('Example failed. Your input is retained.', 'error')}>
            Error toast
          </Button>
        </div>
        <p role="status">{message}</p>
        <Dialog
          open={dialog}
          onClose={() => setDialog(false)}
          title="Remove example item?"
          description="This is a confirmation fixture. No listing, account or stored record will be removed."
        >
          <p>The confirmation names its target and returns focus to the button that opened it.</p>
          <div className="dialog-actions">
            <Button onClick={() => setDialog(false)}>Keep example</Button>
            <Button
              variant="danger"
              onClick={() => {
                setDialog(false);
                setMessage('Example action confirmed. No data was changed.');
              }}
            >
              Remove example item
            </Button>
          </div>
        </Dialog>
        <Drawer open={drawer} onClose={() => setDrawer(false)} title="Example filters">
          <div className="field">
            <Select label="Example category">
              <option>All categories</option>
              <option>Category A</option>
            </Select>
            <Checkbox label="Example filter" />
            <Button
              variant="primary"
              onClick={() => {
                setDrawer(false);
                setMessage('Example filters applied.');
              }}
            >
              Apply example filters
            </Button>
          </div>
        </Drawer>
      </section>
      <section className="preview-section" aria-labelledby="cards-title">
        <h2 id="cards-title">Cards & asynchronous states</h2>
        <div className="preview-grid">
          <Card className="card-interactive">
            <Badge tone="pending">Example card</Badge>
            <h3>A clear hierarchy</h3>
            <p className="muted">
              A reusable panel for later property and account content. No sample property is
              published.
            </p>
            <Button onClick={() => toast('Example card action completed.')}>Example action</Button>
          </Card>
          <Card>
            <h3>Loading example</h3>
            <Skeleton label="Loading example records" />
          </Card>
          <EmptyState title="No examples found">Adjust your selection and try again.</EmptyState>
          <ErrorState
            title="Examples unavailable"
            onRetry={() => toast('Example retry requested.')}
          >
            A persistent error remains available alongside the toast.
          </ErrorState>
        </div>
      </section>
      <section className="preview-section" aria-labelledby="table-title">
        <h2 id="table-title">Responsive table</h2>
        <DataTable
          caption="Fixture records — not application data"
          rowKey={(row) => row.id}
          columns={[
            { key: 'name', label: 'Name', render: (row) => row.name },
            {
              key: 'status',
              label: 'Status',
              render: (row) => (
                <Badge tone={row.status === 'Approved' ? 'success' : 'pending'}>{row.status}</Badge>
              ),
            },
            {
              key: 'amount',
              label: 'Example price',
              render: (row) => <span className="price">{row.amount}</span>,
            },
          ]}
          rows={[
            {
              id: 'a',
              name: 'Example item A',
              status: 'Approved',
              amount: formatPrice(samples[0]),
            },
            { id: 'b', name: 'Example item B', status: 'Pending', amount: 'Contact for price' },
          ]}
        />
      </section>
      <section className="preview-section" aria-labelledby="price-title">
        <h2 id="price-title">Currency & price formatting</h2>
        <p className="muted">
          Select a display currency. Conversion uses the shared exchange-rate service; original
          prices remain visible when a rate is unavailable.
        </p>
        <CurrencySelect />
        <div className="preview-grid">
          {samples.map((price, index) => (
            <Card key={index}>
              <p className="eyebrow">{price.kind} / fixture</p>
              <p>{formatPrice(price)}</p>
              <p className="muted">
                Selected display: <Price price={price} />
              </p>
            </Card>
          ))}
        </div>
      </section>
      <section className="preview-section" aria-labelledby="shell-title">
        <h2 id="shell-title">Workspace shell fixtures</h2>
        <WorkspaceShell embedded kind="account" title="Account layout">
          <Card>Account layout fixture. Open your profile to manage your account.</Card>
        </WorkspaceShell>
        <WorkspaceShell embedded kind="admin" title="Administration layout">
          <Card>Admin content area. No dashboard statistics or domain actions are simulated.</Card>
        </WorkspaceShell>
      </section>
    </main>
  );
}
