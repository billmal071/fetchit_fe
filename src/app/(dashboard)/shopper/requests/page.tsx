'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { parseAsString, useQueryState } from 'nuqs';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ShopperRequestCard } from '@/app/components/dashboard/shopper/request-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import {
  useShoppingCategories,
  useShoppingLocations,
  useShoppingRequests,
} from '@/hooks/use-shopper';

import { SearchNotice } from '@/app/components/dashboard/shell/search-notice';
import { matchesSearch, SEARCH_LIMIT } from '@/lib/search';

const PAGE_SIZE = 20;

function RequestsContent() {
  const [locationId, setLocationId] = useQueryState('location', parseAsString.withDefault(''));
  const [categoryId, setCategoryId] = useQueryState('category', parseAsString.withDefault(''));

  const term = useSearchParams().get('q')?.trim() ?? '';

  const { data: locations = [] } = useShoppingLocations();
  const { data: categories = [] } = useShoppingCategories();

  // Matching itself is server-side (PRD §7); these only narrow the feed.
  const requestsQuery = useShoppingRequests({
    limit: term ? SEARCH_LIMIT : PAGE_SIZE,
    locationId: locationId || undefined,
    categoryId: categoryId || undefined,
  });

  const requests = (requestsQuery.data?.data ?? []).filter((request) =>
    matchesSearch(
      term,
      request.reference,
      request.shoppingLocation?.name,
      request.handoffArea,
      ...(request.categories ?? []).map((category) => category.name)
    )
  );
  const total = requestsQuery.data?.meta?.total;

  return (
    <div className="w-full">
      <SurfaceCard
        title="Shopping Requests"
        action={
          <span className="font-ui flex shrink-0 items-center gap-4 text-xs text-subtle">
            {typeof total === 'number' && !term && `${total} open`}
            <Link
              href="/shopper/offers"
              className="text-sm font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
            >
              My offers
            </Link>
          </span>
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <Select
            label="Market"
            value={locationId}
            onChange={setLocationId}
            options={locations.map((l) => ({ value: l.id, label: l.name }))}
            allLabel="All markets"
          />
          <Select
            label="Category"
            value={categoryId}
            onChange={setCategoryId}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            allLabel="All categories"
          />
        </div>

        <SearchNotice term={term} total={requestsQuery.data?.meta?.total} />

        <QueryState
          isLoading={requestsQuery.isLoading}
          isError={requestsQuery.isError}
          error={requestsQuery.error}
          isEmpty={requests.length === 0}
          emptyMessage={
            term
              ? 'No requests match your search.'
              : 'No requests match your categories and markets right now.'
          }
          onRetry={() => requestsQuery.refetch()}
        >
          <div className="flex flex-col gap-4">
            {requests.map((request) => (
              <ShopperRequestCard key={request.id} request={request} />
            ))}
          </div>
        </QueryState>
      </SurfaceCard>
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  allLabel,
}: {
  label: string;
  value: string;
  onChange: (next: string | null) => void;
  options: Array<{ value: string; label: string }>;
  allLabel: string;
}) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="font-ui text-[11px] font-medium text-subtle">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value || null)}
        className="h-10 w-full rounded-lg border border-hairline bg-surface px-3 text-sm text-strong focus:ring-2 focus:ring-brand focus:outline-none"
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function RequestsPage() {
  // nuqs reads useSearchParams, so the route needs a Suspense boundary.
  return (
    <Suspense fallback={<div className="h-8 w-48 animate-pulse rounded-md bg-surface-muted" />}>
      <RequestsContent />
    </Suspense>
  );
}
