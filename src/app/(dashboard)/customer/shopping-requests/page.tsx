'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { parseAsInteger, parseAsString, useQueryState } from 'nuqs';
import { Plus } from 'lucide-react';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { ShoppingRequestCard } from '@/app/components/dashboard/customer/shopping-request-card';
import { SearchNotice } from '@/app/components/dashboard/shell/search-notice';
import { useCustomerShoppingRequests } from '@/hooks/use-shopping';
import { SHOPPING_TABS } from '@/lib/shopping-adapters';
import { matchesSearch, SEARCH_LIMIT } from '@/lib/search';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;
const PAGER =
  'font-ui border-hairline text-strong focus-visible:ring-brand rounded-full border px-4 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40';

function ShoppingRequestsContent() {
  const [tabId, setTabId] = useQueryState('status', parseAsString.withDefault('all'));
  const [page, setPage] = useQueryState('page', parseAsInteger.withDefault(1));

  const term = useSearchParams().get('q')?.trim() ?? '';

  const tab = SHOPPING_TABS.find((candidate) => candidate.id === tabId) ?? SHOPPING_TABS[0];
  const query = useCustomerShoppingRequests({
    status: tab.status,
    page: term ? 1 : page,
    limit: term ? SEARCH_LIMIT : PAGE_SIZE,
  });
  const requests = (query.data?.data ?? []).filter((request) =>
    matchesSearch(
      term,
      request.reference,
      request.shoppingLocation.name,
      ...request.items.map((item) => item.name)
    )
  );
  const totalPages = term ? 1 : (query.data?.meta?.totalPages ?? 1);

  return (
    <SurfaceCard
      title="My shopping lists"
      action={
        <Link
          href="/customer/requests/new?service=shopper"
          className="font-ui bg-brand hover:bg-brand-hover focus-visible:ring-brand inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New list
        </Link>
      }
    >
      <div
        role="group"
        aria-label="Filter shopping lists by status"
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
      >
        {SHOPPING_TABS.map((candidate) => {
          const selected = candidate.id === tab.id;
          return (
            <button
              key={candidate.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                void setTabId(candidate.id === 'all' ? null : candidate.id);
                void setPage(null);
              }}
              className={cn(
                'font-ui focus-visible:ring-brand shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none',
                selected
                  ? 'border-brand bg-brand text-white'
                  : 'border-hairline bg-surface text-body hover:border-brand/40'
              )}
            >
              {candidate.label}
            </button>
          );
        })}
      </div>

      <SearchNotice
        term={term}
        total={query.data?.meta?.total}
        other={{ href: '/customer/requests', label: 'Search handyman jobs instead' }}
      />

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={requests.length === 0}
        emptyMessage={
          term
            ? 'No shopping lists match your search.'
            : tab.status
              ? 'No shopping lists with this status.'
              : 'You haven’t posted a shopping list yet.'
        }
        onRetry={() => query.refetch()}
      >
        <div className="flex flex-col gap-4">
          {requests.map((request) => (
            <ShoppingRequestCard key={request.id} request={request} />
          ))}
        </div>
      </QueryState>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-4 pt-2">
          <button
            type="button"
            onClick={() => setPage(page <= 2 ? null : page - 1)}
            disabled={page <= 1}
            className={PAGER}
          >
            Previous
          </button>
          <span className="font-ui text-subtle text-xs">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage(page + 1)}
            disabled={page >= totalPages}
            className={PAGER}
          >
            Next
          </button>
        </nav>
      )}
    </SurfaceCard>
  );
}

export default function ShoppingRequestsPage() {
  // nuqs reads useSearchParams, so the route needs a Suspense boundary.
  return (
    <Suspense fallback={<div className="bg-surface-muted h-8 w-48 animate-pulse rounded-md" />}>
      <ShoppingRequestsContent />
    </Suspense>
  );
}
