'use client';

import { Suspense } from 'react';
import { parseAsString, useQueryState } from 'nuqs';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ShopperRequestCard } from '@/app/components/dashboard/shopper/request-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import {
  useShoppingCategories,
  useShoppingLocations,
  useShoppingRequests,
} from '@/hooks/use-shopper';

const PAGE_SIZE = 20;

function RequestsContent() {
  const [locationId, setLocationId] = useQueryState('location', parseAsString.withDefault(''));
  const [categoryId, setCategoryId] = useQueryState('category', parseAsString.withDefault(''));

  const { data: locations = [] } = useShoppingLocations();
  const { data: categories = [] } = useShoppingCategories();

  // Matching itself is server-side (PRD §7); these only narrow the feed.
  const requestsQuery = useShoppingRequests({
    limit: PAGE_SIZE,
    locationId: locationId || undefined,
    categoryId: categoryId || undefined,
  });

  const requests = requestsQuery.data?.data ?? [];
  const total = requestsQuery.data?.meta?.total;

  return (
    <div className="w-full">
      <SurfaceCard
        title="Shopping Requests"
        action={
          typeof total === 'number' ? (
            <span className="font-ui shrink-0 text-xs text-subtle">{total} open</span>
          ) : undefined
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

        <QueryState
          isLoading={requestsQuery.isLoading}
          isError={requestsQuery.isError}
          error={requestsQuery.error}
          isEmpty={requests.length === 0}
          emptyMessage="No requests match your categories and markets right now."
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
