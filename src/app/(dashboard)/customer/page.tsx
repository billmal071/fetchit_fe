'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { StatCard, StatGrid } from '@/app/components/dashboard/handymen/stat-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { CustomerRequestCard } from '@/app/components/dashboard/customer/request-card';
import { useCurrentUser } from '@/hooks/use-user';
import { useCustomerRequestCount, useCustomerRequests } from '@/hooks/use-customer';

const PREVIEW_LIMIT = 4;

/** Local time of day drives the greeting, matching the handyman banner. */
function greetingFor(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export default function CustomerDashboardPage() {
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const recentQuery = useCustomerRequests({ limit: PREVIEW_LIMIT });

  // No customer stats endpoint exists yet, so each tile is the `meta.total`
  // of a one-row status-filtered list.
  const openCount = useCustomerRequestCount('OPEN');
  const assignedCount = useCustomerRequestCount('ASSIGNED');
  const inProgressCount = useCustomerRequestCount('IN_PROGRESS');
  const completedCount = useCustomerRequestCount('COMPLETED');
  const cancelledCount = useCustomerRequestCount('CANCELLED');

  const activeLoading = assignedCount.isLoading || inProgressCount.isLoading;
  const active = (assignedCount.data ?? 0) + (inProgressCount.data ?? 0);
  const recent = recentQuery.data?.data ?? [];
  const firstName = user?.username?.trim().split(/\s+/)[0];

  return (
    <div className="w-full">
      <div className="flex flex-col gap-5 sm:gap-6">
        <section
          className="relative overflow-hidden rounded-2xl bg-brand-tint bg-cover bg-center bg-no-repeat px-5 py-6 sm:px-8 sm:py-7"
          style={{ backgroundImage: "url('/banner-bg.png')" }}
        >
          <div aria-hidden className="absolute inset-0 bg-black/45" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h1 className="font-heading text-xl leading-tight font-bold text-white sm:text-2xl">
                {userLoading ? (
                  <span className="inline-block h-7 w-56 max-w-full animate-pulse rounded-md bg-white/20 align-middle" />
                ) : (
                  <>
                    {greetingFor()}
                    {firstName ? `, ${firstName}` : ''}
                  </>
                )}
              </h1>
              <p className="font-ui mt-2 max-w-xl text-sm text-white/85">
                Tell us what needs fixing and verified handymen can apply with their quotes.
              </p>
            </div>
            <Link
              href="/customer/requests/new"
              className="font-ui inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-white px-6 text-sm font-semibold text-brand transition-colors hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/40 focus-visible:outline-none lg:self-auto"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Post a job
            </Link>
          </div>
        </section>

        <SurfaceCard title="Overview">
          <StatGrid>
            <StatCard
              label="Waiting for handymen"
              value={String(openCount.data ?? 0)}
              isLoading={openCount.isLoading}
            />
            <StatCard label="Active jobs" value={String(active)} isLoading={activeLoading} />
            <StatCard
              label="Jobs completed"
              value={String(completedCount.data ?? 0)}
              isLoading={completedCount.isLoading}
            />
            <StatCard
              label="Cancelled"
              value={String(cancelledCount.data ?? 0)}
              isLoading={cancelledCount.isLoading}
            />
          </StatGrid>
          {(openCount.isError || completedCount.isError) && (
            <p className="font-ui text-xs text-destructive">
              {openCount.error?.message ?? completedCount.error?.message ?? 'Could not load your stats.'}
            </p>
          )}
        </SurfaceCard>

        <SurfaceCard
          title="Recent requests"
          action={
            <Link
              href="/customer/requests"
              className="font-ui shrink-0 text-sm font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
            >
              View All
            </Link>
          }
        >
          <QueryState
            isLoading={recentQuery.isLoading}
            isError={recentQuery.isError}
            error={recentQuery.error}
            isEmpty={recent.length === 0}
            emptyMessage="You haven’t posted a job yet. Post one and handymen near you can apply."
            onRetry={() => recentQuery.refetch()}
            skeletonRows={2}
          >
            <div className="flex flex-col gap-4">
              {recent.map((request) => (
                <CustomerRequestCard key={request.id} request={request} />
              ))}
            </div>
          </QueryState>
        </SurfaceCard>
      </div>
    </div>
  );
}
