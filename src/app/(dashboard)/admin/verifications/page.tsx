'use client';

import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { FilterPills, Pager } from '@/app/components/dashboard/admin/list-controls';
import { PendingHandymanRow } from '@/app/components/dashboard/admin/pending-handyman-row';
import { usePendingHandymen } from '@/hooks/use-admin';
import { useListParams } from '@/hooks/use-list-params';
import { VerificationStatus } from '@/types/handyman';

const PAGE_SIZE = 10;
const STATUSES = [
  { value: '', label: 'Awaiting review' },
  { value: VerificationStatus.VERIFIED, label: 'Verified' },
  { value: VerificationStatus.REJECTED, label: 'Rejected' },
  { value: VerificationStatus.PROFILE_COMPLETE, label: 'No documents yet' },
  { value: VerificationStatus.UNVERIFIED, label: 'Profile not finished' },
];

export default function AdminVerificationsPage() {
  const { status, page, setFilter, setPage } = useListParams();
  const selected = STATUSES.find(({ value }) => value === status) ?? STATUSES[0];
  const query = usePendingHandymen({
    // Left out for the queue, so it keeps working on an API without the filter.
    status: (selected.value || undefined) as VerificationStatus | undefined,
    page,
    limit: PAGE_SIZE,
  });
  const profiles = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <SurfaceCard title="Handyman verification">
      <FilterPills
        label="Filter by status"
        options={STATUSES}
        value={selected.value}
        onChange={(value) => setFilter('status', value)}
      />
      {meta && (
        <p role="status" className="font-ui text-body -mt-2 text-sm">
          {meta.total} handyman profile{meta.total === 1 ? '' : 's'}, newest first.
        </p>
      )}

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={profiles.length === 0}
        emptyMessage={
          selected.value
            ? `No handymen under “${selected.label}”.`
            : 'No handymen are waiting for verification right now.'
        }
        onRetry={() => query.refetch()}
        skeletonRows={4}
        skeletonHeight="h-[72px]"
      >
        <div className="flex flex-col gap-3">
          {profiles.map((profile) => (
            <PendingHandymanRow key={profile.id} profile={profile} />
          ))}
        </div>
      </QueryState>

      <Pager page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </SurfaceCard>
  );
}
