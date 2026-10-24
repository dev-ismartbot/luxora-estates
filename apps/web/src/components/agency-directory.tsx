'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { listBuilderPage } from '../lib/discovery';
import type { PublicBuilder } from '@luxora/contracts';
import { Button, ErrorState } from './ui';
import { Input } from './ui/input';
import { Search, ArrowUpRight } from 'lucide-react';
import { PublicBuilderAvatar } from './public-builder-avatar';
import { Skeleton } from './ui/skeleton';
import { PaginationControls } from './pagination-controls';

const PAGE_SIZE = 9;

export function AgencyDirectory() {
  const [builders, setBuilders] = useState<PublicBuilder[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(
      () => {
        setLoading(true);
        setError('');
        void listBuilderPage(page, PAGE_SIZE, query)
          .then((result) => {
            if (active) {
              const lastPage = Math.max(1, Math.ceil(result.pagination.total / PAGE_SIZE));
              if (page > lastPage) {
                setPage(lastPage);
                return;
              }
              setBuilders(result.items);
              setTotal(result.pagination.total);
            }
          })
          .catch(
            (reason: unknown) =>
              active &&
              setError(
                reason instanceof Error ? reason.message : 'Builder profiles could not be loaded.',
              ),
          )
          .finally(() => active && setLoading(false));
      },
      query.trim() ? 220 : 0,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [reload, page, query]);

  function changePage(nextPage: number) {
    setPage(nextPage);
    requestAnimationFrame(() => resultsHeading.current?.focus());
  }
  return (
    <main className="container discovery-page agency-directory-page">
      <div className="page-heading">
        <p className="eyebrow">People and places</p>
        <h1>The people behind exceptional properties.</h1>
        <p>Explore builder profiles and the properties they have brought to market.</p>
      </div>
      <div className="agency-directory-toolbar">
        <div className="agency-search-control">
          <label className="sr-only" htmlFor="agency-search">
            Search companies or people
          </label>
          <Search size={18} aria-hidden="true" />
          <Input
            id="agency-search"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
              setLoading(true);
              setError('');
            }}
            placeholder="Search companies or people"
          />
          {query && (
            <Button
              variant="quiet"
              onClick={() => {
                setQuery('');
                setPage(1);
                setLoading(true);
                setError('');
              }}
            >
              Clear
            </Button>
          )}
        </div>
        {!loading && !error && (
          <p role="status">
            {total} {total === 1 ? 'profile' : 'profiles'}
            {query.trim() ? ' found' : ' available'}
          </p>
        )}
      </div>
      <h2 className="sr-only" id="agency-results-title" ref={resultsHeading} tabIndex={-1}>
        Builder profiles
      </h2>
      {loading ? (
        <div role="status">
          <span className="sr-only">Loading builder profiles…</span>
          <div className="agency-grid">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="agency-card-skeleton" />
            ))}
          </div>
        </div>
      ) : error ? (
        <ErrorState title="Builder profiles unavailable">
          {error}
          <Button
            onClick={() => {
              setLoading(true);
              setError('');
              setReload((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </ErrorState>
      ) : total === 0 ? (
        <div className="agency-empty-state">
          <h2>{query.trim() ? 'No matching profiles' : 'No profiles available yet'}</h2>
          <p>
            {query.trim()
              ? 'No builder profiles match your search.'
              : 'No builder profiles are available yet.'}
          </p>
          {query && (
            <Button
              onClick={() => {
                setQuery('');
                setPage(1);
                setLoading(true);
                setError('');
              }}
            >
              Clear search
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="builder-grid agency-grid" aria-labelledby="agency-results-title">
            {builders.map((builder) => (
              <Link
                href={`/agencies/${builder.id}`}
                className="agency-directory-card"
                key={builder.id}
              >
                <PublicBuilderAvatar builder={builder} />
                <div className="agency-card-content">
                  <strong>{builder.company?.trim() || builder.name}</strong>
                  <small>{builder.specializations.join(' · ') || 'Property builder'}</small>
                  {builder.bio && <p className="agency-card-bio">{builder.bio}</p>}
                  <span className="agency-card-cta">
                    View profile <ArrowUpRight size={16} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <PaginationControls
            page={page}
            limit={PAGE_SIZE}
            total={total}
            label="builder profiles"
            onPageChange={changePage}
          />
        </>
      )}
    </main>
  );
}
