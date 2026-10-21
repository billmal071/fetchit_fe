'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { StatCard, StatGrid } from '@/app/components/dashboard/handymen/stat-card';
import { GreetingBanner } from '@/app/components/dashboard/handymen/greeting-banner';
import { ToggleSwitch } from '@/app/components/shared/toggle-switch';
import { ShopperRequestCard } from '@/app/components/dashboard/shopper/request-card';
import { ShopperOrderCard } from '@/app/components/dashboard/shopper/order-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { useSetAvailability, useShopperDashboard } from '@/hooks/use-shopper';
import { useCurrentUser } from '@/hooks/use-user';
import {
  accountStateMessage,
  canAcceptWork,
  formatNaira,
  formatRating,
  selectShopperDashboard,
} from '@/lib/shopper-adapters';

const PREVIEW_LIMIT = 4;

export default function ShopperDashboardPage() {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const dashboardQuery = useShopperDashboard();
  const setAvailability = useSetAvailability();

  const dashboard = useMemo(
    () => selectShopperDashboard(dashboardQuery.data),
    [dashboardQuery.data]
  );

  const approved = canAcceptWork(dashboard.accountState);
  const requests = dashboard.matchingRequests.slice(0, PREVIEW_LIMIT);

  const handleAvailabilityChange = (next: boolean) => {
    setAvailability.mutate(next, {
      onSuccess: () =>
        toast.success(next ? 'You’re online' : 'You’re offline', {
          description: next
            ? 'You’ll start receiving matching shopping requests.'
            : 'You won’t be matched to new requests.',
        }),
      onError: (error) => toast.error(error.message || 'Could not change your availability'),
    });
  };

  return (
    <div className="w-full">
      <div className="flex flex-col gap-5 sm:gap-6">
        {/* Reuses the handyman banner: verification status maps onto the same
            three states, so the copy and CTA behave identically. */}
        <GreetingBanner
          name={user?.username}
          status={
            approved
              ? 'verified'
              : dashboard.accountState === 'VERIFICATION_PENDING'
                ? 'pending'
                : 'unverified'
          }
          onAction={() => router.push('/shopper/onboarding')}
          isLoading={!user && dashboardQuery.isLoading}
        />

        <SurfaceCard title="Availability">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="font-ui text-sm font-medium text-strong">
                {dashboard.isOnline ? 'Online — accepting requests' : 'Offline'}
              </p>
              <p className="font-ui mt-1 text-xs text-body">
                {accountStateMessage(dashboard.accountState)}
              </p>
            </div>
            <ToggleSwitch
              checked={dashboard.isOnline}
              onCheckedChange={handleAvailabilityChange}
              aria-label="Toggle availability"
              // Matching is server-owned, so this is disabled until approved.
              disabled={!approved || setAvailability.isPending}
            />
          </div>
        </SurfaceCard>

        <SurfaceCard title="Overview">
          <StatGrid>
            <StatCard
              label="Today's Earnings"
              value={formatNaira(dashboard.todayEarnings)}
              isLoading={dashboardQuery.isLoading}
            />
            <StatCard
              label="Pending Earnings"
              value={formatNaira(dashboard.pendingEarnings)}
              isLoading={dashboardQuery.isLoading}
            />
            <StatCard
              label="Active Orders"
              value={String(dashboard.activeOrders)}
              isLoading={dashboardQuery.isLoading}
            />
            <StatCard
              label="Rating"
              value={formatRating(dashboard.rating)}
              isLoading={dashboardQuery.isLoading}
            />
          </StatGrid>

          {dashboardQuery.isError && (
            <p className="font-ui text-xs text-destructive">
              {dashboardQuery.error?.statusCode === 404
                ? 'GET /shopper/dashboard isn’t available on the API yet.'
                : (dashboardQuery.error?.message ?? 'Could not load your stats.')}
            </p>
          )}
        </SurfaceCard>

        {dashboard.activeOrder && (
          <SurfaceCard
            title="Active Order"
            action={
              <Link
                href={`/shopper/orders/${dashboard.activeOrder.id}`}
                className="font-ui shrink-0 text-sm font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
              >
                Open
              </Link>
            }
          >
            <ShopperOrderCard order={dashboard.activeOrder} />
          </SurfaceCard>
        )}

        <SurfaceCard
          title="Matching Requests"
          action={
            <Link
              href="/shopper/requests"
              className="font-ui shrink-0 text-sm font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
            >
              View All
            </Link>
          }
        >
          <QueryState
            isLoading={dashboardQuery.isLoading}
            isError={dashboardQuery.isError}
            error={dashboardQuery.error}
            isEmpty={requests.length === 0}
            emptyMessage={
              approved
                ? 'No matching requests right now. Stay online and we’ll notify you.'
                : 'Requests unlock once your shopper account is approved.'
            }
            onRetry={() => dashboardQuery.refetch()}
            skeletonRows={2}
          >
            <div className="flex flex-col gap-4">
              {requests.map((request) => (
                <ShopperRequestCard key={request.id} request={request} />
              ))}
            </div>
          </QueryState>
        </SurfaceCard>
      </div>
    </div>
  );
}
