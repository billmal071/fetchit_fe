'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { parseAsInteger, parseAsString, useQueryState } from 'nuqs';
import { Plus } from 'lucide-react';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { CustomerRequestCard } from '@/app/components/dashboard/customer/request-card';
import { SearchNotice } from '@/app/components/dashboard/shell/search-notice';
import { useCustomerRequests } from '@/hooks/use-customer';
import { REQUEST_TABS } from '@/lib/customer-adapters';
import { matchesSearch, SEARCH_LIMIT } from '@/lib/search';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;

function RequestsContent() {
  const [tabId, setTabId] = useQueryState('status', parseAsString.withDefault('all'));
  const [page, setPage] = useQueryState('page', parseAsInteger.withDefault(1));

  const term = useSearchParams().get('q')?.trim() ?? '';

  const tab = REQUEST_TABS.find((candidate) => candidate.id === tabId) ?? REQUEST_TABS[0];
  const requestsQuery = useCustomerRequests({
    status: tab.status,
    page: term ? 1 : page,
    limit: term ? SEARCH_LIMIT : PAGE_SIZE,
  });

  const requests = (requestsQuery.data?.data ?? []).filter((request) =>
    matchesSearch(term, request.title, request.description, request.location, request.category?.name)
  );
  const meta = requestsQuery.data?.meta;
  const totalPages = term ? 1 : (meta?.totalPages ?? 1);

  const selectTab = (id: string) => {
    void setTabId(id === 'all' ? null : id);
    void setPage(null);
  };

  return (
    <div className="w-full">
      <SurfaceCard
        title="My handyman jobs"
        action={
          <Link
            href="/customer/requests/new"
            className="font-ui inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Post a job
          </Link>
        }
      >
        <div
          role="tablist"
          aria-label="Filter requests by status"
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
        >
          {REQUEST_TABS.map((candidate) => {
            const selected = candidate.id === tab.id;
            return (
              <button
                key={candidate.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(candidate.id)}
                className={cn(
                  'font-ui shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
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
          total={requestsQuery.data?.meta?.total}
          other={{ href: '/customer/shopping-requests', label: 'Search shopping lists instead' }}
        />

        <QueryState
          isLoading={requestsQuery.isLoading}
          isError={requestsQuery.isError}
          error={requestsQuery.error}
          isEmpty={requests.length === 0}
          emptyMessage={
            term
              ? 'No jobs match your search.'
              : tab.status
                ? 'No requests with this status.'
                : 'You haven’t posted a job yet.'
          }
          onRetry={() => requestsQuery.refetch()}
        >
          <div className="flex flex-col gap-4">
            {requests.map((request) => (
              <CustomerRequestCard key={request.id} request={request} />
            ))}
          </div>
        </QueryState>

        {totalPages > 1 && (
          <nav aria-label="Pagination" className="flex items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => setPage(page - 1 <= 1 ? null : page - 1)}
              disabled={page <= 1}
              className="font-ui rounded-full border border-hairline px-4 py-2 text-sm font-medium text-strong focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-40"
            >
              Previous
            </button>
            <span className="font-ui text-xs text-subtle">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages}
              className="font-ui rounded-full border border-hairline px-4 py-2 text-sm font-medium text-strong focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        )}
      </SurfaceCard>
    </div>
  );
}

export default function CustomerRequestsPage() {
  // nuqs reads useSearchParams, so the route needs a Suspense boundary.
  return (
    <Suspense fallback={<div className="h-8 w-48 animate-pulse rounded-md bg-surface-muted" />}>
      <RequestsContent />
    </Suspense>
  );
}
