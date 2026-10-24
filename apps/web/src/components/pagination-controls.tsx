'use client';

import { Button } from './ui';

export function PaginationControls({
  page,
  limit,
  total,
  onPageChange,
  label,
}: {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  label: string;
}) {
  const pageCount = Math.ceil(total / limit);
  if (pageCount <= 1) return null;
  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <nav className="pagination results-pagination" aria-label={`${label} pages`}>
      <p role="status">
        Showing {start}–{end} of {total} {label}
      </p>
      <div className="results-pagination-actions">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <span aria-live="polite">
          Page {page} of {pageCount}
        </span>
        <Button
          variant="secondary"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
