'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { ShopperApplicationRow } from '@/app/components/dashboard/admin/shopper-application-row';
import { useShopperApplications } from '@/hooks/use-admin';
import {
  APPLICATION_STATE_OPTIONS,
  DEFAULT_APPLICATION_STATE,
  stateLabel,
} from '@/lib/admin-shoppers';
import type { ShopperAccountState } from '@/types/shopper';

const PAGE_SIZE = 10;

export default function AdminShopperApplicationsPage() {
  const [state, setState] = useState<ShopperAccountState>(DEFAULT_APPLICATION_STATE);
  const [page, setPage] = useState(1);
  const query = useShopperApplications({ state, page, limit: PAGE_SIZE });
  const applications = query.data?.data ?? [];
  const meta = query.data?.meta;
  const totalPages = Math.max(meta?.totalPages ?? 1, 1);

  return (
    <SurfaceCard title="Shopper applications">
      <div className="-mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-ui text-body text-sm">
          {meta
            ? `${meta.total} application${meta.total === 1 ? '' : 's'} · ${stateLabel(state)}, oldest first.`
            : 'Shopper applications, oldest first.'}
        </p>
        <label className="font-ui text-subtle flex items-center gap-2 text-xs font-semibold">
          Status
          <select
            value={state}
            onChange={(event) => {
              setState(event.target.value as ShopperAccountState);
              setPage(1);
            }}
            className="border-input bg-background text-strong focus-visible:ring-ring h-9 rounded-md border px-2 text-sm font-normal focus-visible:ring-2 focus-visible:outline-none"
          >
            {APPLICATION_STATE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={applications.length === 0}
        emptyMessage={`No applications with status "${stateLabel(state)}".`}
        onRetry={() => query.refetch()}
        skeletonRows={4}
        skeletonHeight="h-[72px]"
      >
        <div className="flex flex-col gap-3">
          {applications.map((application) => (
            <ShopperApplicationRow key={application.id} application={application} />
          ))}
        </div>
      </QueryState>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            disabled={page <= 1 || query.isFetching}
          >
            Previous
          </Button>
          <span className="font-ui text-subtle text-xs">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            disabled={page >= totalPages || query.isFetching}
          >
            Next
          </Button>
        </div>
      )}
    </SurfaceCard>
  );
}
