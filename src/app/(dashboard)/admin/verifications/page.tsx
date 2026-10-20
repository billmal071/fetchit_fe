'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { PendingHandymanRow } from '@/app/components/dashboard/admin/pending-handyman-row';
import { usePendingHandymen } from '@/hooks/use-admin';

const PAGE_SIZE = 10;

export default function AdminVerificationsPage() {
  const [page, setPage] = useState(1);
  const pendingQuery = usePendingHandymen({ page, limit: PAGE_SIZE });
  const pending = pendingQuery.data?.data ?? [];
  const meta = pendingQuery.data?.meta;
  const totalPages = Math.max(meta?.totalPages ?? 1, 1);

  return (
    <SurfaceCard title="Handyman verification">
      <p className="font-ui text-body -mt-2 text-sm">
        {meta
          ? `${meta.total} handyman profile${meta.total === 1 ? '' : 's'} waiting for review, newest first.`
          : 'Handymen who have submitted their documents, newest first.'}
      </p>

      <QueryState
        isLoading={pendingQuery.isLoading}
        isError={pendingQuery.isError}
        error={pendingQuery.error}
        isEmpty={pending.length === 0}
        emptyMessage="No handymen are waiting for verification right now."
        onRetry={() => pendingQuery.refetch()}
        skeletonRows={4}
        skeletonHeight="h-[72px]"
      >
        <div className="flex flex-col gap-3">
          {pending.map((profile) => (
            <PendingHandymanRow key={profile.id} profile={profile} />
          ))}
        </div>
      </QueryState>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            disabled={page <= 1 || pendingQuery.isFetching}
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
            disabled={page >= totalPages || pendingQuery.isFetching}
          >
            Next
          </Button>
        </div>
      )}
    </SurfaceCard>
  );
}
