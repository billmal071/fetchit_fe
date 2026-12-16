'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight, Search } from 'lucide-react';
import { FIELD } from '@/app/components/dashboard/customer/form-field';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import type { Chip, FilterOption } from '@/lib/admin-console';
import { cn } from '@/lib/utils';

const RING = 'focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none';
const AVATAR_FALLBACK = '/images/settings/avatar-default.png';

interface FilterPillsProps {
  label: string;
  options: ReadonlyArray<FilterOption>;
  value: string;
  onChange: (value: string) => void;
}

/** The same pill tabs as the customer's request lists. */
export function FilterPills({ label, options, value, onChange }: FilterPillsProps) {
  return (
    <div role="group" aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'font-ui shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors',
              RING,
              selected
                ? 'border-brand bg-brand text-white'
                : 'border-hairline bg-surface text-body hover:border-brand/40'
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** A filter with too many choices for pills. */
export function FilterSelect({ label, options, value, onChange }: FilterPillsProps) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={cn(FIELD, 'sm:w-56 sm:shrink-0')}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** Searches on Enter; emptying the field and submitting clears it. */
export function SearchField({
  value,
  placeholder,
  onSearch,
}: {
  value: string;
  placeholder: string;
  onSearch: (term: string) => void;
}) {
  return (
    <form
      role="search"
      // Remounts when the term changes elsewhere (the header search, Clear search).
      key={value}
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(String(new FormData(event.currentTarget).get('q') ?? '').trim());
      }}
      className="relative w-full"
    >
      <input
        type="search"
        name="q"
        defaultValue={value}
        maxLength={100}
        aria-label={placeholder}
        placeholder={placeholder}
        className={cn(FIELD, 'placeholder:text-subtle pr-12')}
      />
      <button
        type="submit"
        aria-label="Search"
        className={cn(
          'text-subtle hover:text-brand absolute top-0 right-0 flex h-11 w-11 items-center justify-center rounded-lg',
          RING
        )}
      >
        <Search className="h-4 w-4" aria-hidden />
      </button>
    </form>
  );
}

export function Pager({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1 && page <= 1) return null;
  const button = cn(
    'font-ui rounded-full border border-hairline px-4 py-2 text-sm font-medium text-strong disabled:opacity-40',
    RING
  );
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 pt-2">
      <button
        type="button"
        // A page past the end (a stale link) goes back to the last real one.
        onClick={() => onChange(Math.min(page - 1, totalPages))}
        disabled={page <= 1}
        className={button}
      >
        Previous
      </button>
      <span className="font-ui text-subtle text-xs">
        Page {page} of {Math.max(totalPages, 1)}
      </span>
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className={button}
      >
        Next
      </button>
    </nav>
  );
}

interface AdminRowProps {
  href: string;
  title: string;
  subtitle: string;
  chip?: Chip;
  /** Small line under the chip, e.g. a date. */
  note?: string;
  /** Pass null for the placeholder photo; leave out for rows that aren't people. */
  avatar?: string | null;
}

/** One record in an admin list; the whole row opens it. */
export function AdminRow({ href, title, subtitle, chip, note, avatar }: AdminRowProps) {
  return (
    <Link
      href={href}
      className={cn(
        'border-hairline hover:border-brand flex items-center gap-3 rounded-xl border p-3 transition-colors sm:gap-4 sm:p-4',
        RING
      )}
    >
      {avatar !== undefined && (
        <Image
          src={avatar || AVATAR_FALLBACK}
          alt=""
          width={44}
          height={44}
          unoptimized={Boolean(avatar)}
          className="bg-surface-muted h-11 w-11 shrink-0 rounded-full object-cover"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-heading-sans text-strong truncate text-sm font-bold sm:text-base">
          {title}
        </p>
        <p className="font-ui text-subtle truncate text-xs">{subtitle}</p>
      </div>
      <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-1">
        {chip && <StateChip label={chip.label} tone={chip.tone} />}
        {note && <span className="font-ui text-subtle hidden text-xs sm:block">{note}</span>}
      </div>
      <ChevronRight className="text-subtle h-5 w-5 shrink-0" aria-hidden />
    </Link>
  );
}

/** Label over value, as on the review pages. */
export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="font-ui text-subtle text-xs font-semibold tracking-wider uppercase">
        {label}
      </dt>
      <dd className="font-ui text-strong text-sm font-medium break-words">{children}</dd>
    </div>
  );
}

export function DetailGrid({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">{children}</dl>;
}
