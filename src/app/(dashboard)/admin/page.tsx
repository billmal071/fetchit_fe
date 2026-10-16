'use client';

import Link from 'next/link';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { StatCard, StatGrid } from '@/app/components/dashboard/handymen/stat-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { PendingHandymanRow } from '@/app/components/dashboard/admin/pending-handyman-row';
import { usePendingHandymen } from '@/hooks/use-admin';
import { useCurrentUser } from '@/hooks/use-user';

const PREVIEW_LIMIT = 5;

export default function AdminDashboardPage() {
  const { data: user } = useCurrentUser();
  const pendingQuery = usePendingHandymen({ limit: PREVIEW_LIMIT });
  const pending = pendingQuery.data?.data ?? [];
  const firstName = user?.username?.trim().split(/\s+/)[0];

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <header>
        <h1 className="font-heading text-strong text-xl font-bold sm:text-2xl">
          Welcome back{firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="font-ui text-body mt-2 text-sm">
          Review handymen who have submitted their documents for verification.
        </p>
      </header>

      <SurfaceCard title="Overview">
        <StatGrid>
          <StatCard
            label="Awaiting verification"
            value={String(pendingQuery.data?.meta.total ?? 0)}
            isLoading={pendingQuery.isLoading}
          />
        </StatGrid>
      </SurfaceCard>

      <SurfaceCard
        title="Verification queue"
        action={
          <Link
            href="/admin/verifications"
            className="font-ui hover:text-brand-hover text-brand shrink-0 text-sm font-medium underline underline-offset-4"
          >
            View All
          </Link>
        }
      >
        <QueryState
          isLoading={pendingQuery.isLoading}
          isError={pendingQuery.isError}
          error={pendingQuery.error}
          isEmpty={pending.length === 0}
          emptyMessage="No handymen are waiting for verification right now."
          onRetry={() => pendingQuery.refetch()}
          skeletonRows={3}
          skeletonHeight="h-[72px]"
        >
          <div className="flex flex-col gap-3">
            {pending.map((profile) => (
              <PendingHandymanRow key={profile.id} profile={profile} />
            ))}
          </div>
        </QueryState>
      </SurfaceCard>
    </div>
  );
}
