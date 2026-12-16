'use client';

import Link from 'next/link';
import { StatCard, StatGrid } from '@/app/components/dashboard/handymen/stat-card';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { useHandymanDashboard } from '@/hooks/use-handyman';
import { formatEarnings, selectDashboard } from '@/lib/handyman-adapters';

/** What the API knows about a handyman's money: totals only, since customers pay them directly. */
export default function HandymanWalletPage() {
  const { data, isLoading, isError, error } = useHandymanDashboard();
  const dashboard = selectDashboard(data);

  return (
    <SurfaceCard title="Wallet">
      {isError ? (
        <p role="alert" className="font-ui text-destructive text-sm">
          {error?.message ?? 'Could not load your earnings.'}
        </p>
      ) : (
        <StatGrid>
          <StatCard
            label="Earnings"
            value={formatEarnings(dashboard.earnings)}
            isLoading={isLoading}
          />
          <StatCard
            label="Jobs Completed"
            value={String(dashboard.jobsCompleted)}
            isLoading={isLoading}
          />
        </StatGrid>
      )}
      <p className="font-ui text-body text-sm">
        Customers pay you directly, so there’s no balance to withdraw here. Agree the price before
        you start work.
      </p>
      <Link
        href="/handymen/services?tab=completed"
        className="font-ui text-brand focus-visible:ring-brand self-start rounded text-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none"
      >
        See completed jobs
      </Link>
    </SurfaceCard>
  );
}
