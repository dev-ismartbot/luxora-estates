'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { PublicBuilder } from '@luxora/contracts';
import type { PropertyCard } from '../lib/discovery';
import { builderListingsPage, getBuilder } from '../lib/discovery';
import { PropertyCards } from './property-cards';
import { Button, ErrorState } from './ui';
import { PublicBuilderAvatar } from './public-builder-avatar';
import { Phone } from 'lucide-react';
import { PaginationControls } from './pagination-controls';

const PAGE_SIZE = 9;

export function AgencyProfilePage({ id }: { id: string }) {
  const [builder, setBuilder] = useState<PublicBuilder | null>(null);
  const [properties, setProperties] = useState<PropertyCard[]>([]);
  const [propertiesTotal, setPropertiesTotal] = useState(0);
  const [propertiesPage, setPropertiesPage] = useState(1);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [listingsError, setListingsError] = useState('');
  const [listingsId, setListingsId] = useState<string | null>(null);
  const [profileReload, setProfileReload] = useState(0);
  const [listingsReload, setListingsReload] = useState(0);
  const listingsHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let active = true;
    void getBuilder(id)
      .then((profile) => {
        if (active) {
          setBuilder(profile);
          setError('');
          setLoadedId(id);
        }
      })
      .catch((reason) => {
        if (active) {
          setError(
            reason instanceof Error ? reason.message : 'This builder profile is unavailable.',
          );
          setLoadedId(id);
        }
      });
    return () => {
      active = false;
    };
  }, [id, profileReload]);
  useEffect(() => {
    let active = true;
    void builderListingsPage(id, propertiesPage, PAGE_SIZE)
      .then((result) => {
        if (active) {
          const lastPage = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
          if (propertiesPage > lastPage) {
            setPropertiesPage(lastPage);
            return;
          }
          setProperties(result.items);
          setPropertiesTotal(result.total);
          setListingsError('');
          setListingsId(id);
        }
      })
      .catch((reason) => {
        if (active) {
          setProperties([]);
          setListingsError(
            reason instanceof Error ? reason.message : 'Listings could not be loaded.',
          );
          setListingsId(id);
        }
      });
    return () => {
      active = false;
    };
  }, [id, listingsReload, propertiesPage]);

  function changePropertiesPage(nextPage: number) {
    setListingsId(null);
    setPropertiesPage(nextPage);
    requestAnimationFrame(() => listingsHeading.current?.focus());
  }
  if (loadedId !== id)
    return (
      <main className="container discovery-page agency-profile-page">
        <p role="status">Loading builder profile…</p>
      </main>
    );
  if (error || !builder)
    return (
      <main className="container discovery-page agency-profile-page">
        <ErrorState title="Builder profile unavailable">
          {error || 'This builder profile could not be found.'}
          <Button
            onClick={() => {
              setLoadedId(null);
              setProfileReload((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </ErrorState>
        <Link href="/agencies" className="text-link">
          Return to builders
        </Link>
      </main>
    );
  return (
    <main className="container discovery-page agency-profile-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link href="/agencies">Builders</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{builder.company?.trim() || builder.name}</span>
      </nav>
      <section className="agency-profile-card">
        <PublicBuilderAvatar builder={builder} large />
        <div>
          <p className="eyebrow">Builder profile</p>
          <h1>{builder.company?.trim() || builder.name}</h1>
          <p>{builder.bio || 'This builder has not added a profile description.'}</p>
          {builder.specializations.length > 0 && (
            <ul className="feature-list">
              {builder.specializations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {builder.phone && (
            <a
              className="button button-secondary agency-phone"
              href={`tel:${builder.phone.replace(/[^+\d]/g, '')}`}
            >
              <Phone size={16} aria-hidden="true" />
              {builder.phone}
            </a>
          )}
        </div>
      </section>
      <section className="discovery-section" aria-labelledby="agency-listings-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Approved collection</p>
            <h2 id="agency-listings-title" ref={listingsHeading} tabIndex={-1}>
              Available properties
            </h2>
            {listingsId === id && !listingsError && (
              <p role="status">
                {propertiesTotal} {propertiesTotal === 1 ? 'listing' : 'listings'}
              </p>
            )}
          </div>
        </div>
        {listingsId !== id ? (
          <p role="status">Loading available properties…</p>
        ) : listingsError ? (
          <ErrorState title="Properties could not be loaded">
            {listingsError}
            <Button
              onClick={() => {
                setListingsId(null);
                setListingsReload((value) => value + 1);
              }}
            >
              Retry properties
            </Button>
          </ErrorState>
        ) : (
          <PropertyCards
            properties={properties}
            emptyMessage="This builder has no approved properties available right now."
          />
        )}
        {listingsId === id && !listingsError && (
          <PaginationControls
            page={propertiesPage}
            limit={PAGE_SIZE}
            total={propertiesTotal}
            label="properties"
            onPageChange={changePropertiesPage}
          />
        )}
      </section>
    </main>
  );
}
