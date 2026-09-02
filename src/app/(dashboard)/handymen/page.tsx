'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { GreetingBanner } from '@/app/components/dashboard/handymen/greeting-banner';
import { StatCard, StatGrid } from '@/app/components/dashboard/handymen/stat-card';
import { RequestRow } from '@/app/components/dashboard/handymen/request-row';
import { RequestDetailModal } from '@/app/components/dashboard/handymen/request-modal.detail';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import {
  useApplyToRequest,
  useBrowseRequests,
  useHandymanDashboard,
} from '@/hooks/use-handyman';
import { useCurrentUser } from '@/hooks/use-user';
import {
  formatEarnings,
  formatRating,
  selectDashboard,
  toBannerStatus,
  toUiRequests,
} from '@/lib/handyman-adapters';
import type { Request } from '@/types/dashboard';

const PREVIEW_LIMIT = 5;

export default function DashboardPage() {
  const router = useRouter();

  const [selectedRequest, setSelectedRequest] = useState<Request | null>(null);
  /**
   * "Decline" has no counterpart in the API — a handyman applies to jobs, they
   * are not offered one they must reject. Until such an endpoint exists a
   * decline just hides the row for this session.
   */
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const { data: user } = useCurrentUser();
  const {
    data: dashboardData,
    isLoading: isDashboardLoading,
    isError: isDashboardError,
    error: dashboardError,
  } = useHandymanDashboard();

  const dashboard = useMemo(() => selectDashboard(dashboardData), [dashboardData]);
  const bannerStatus = toBannerStatus(dashboard.verificationStatus);
  const isVerified = bannerStatus === 'verified';

  // The dashboard payload may already carry the new-request preview. Only reach
  // for /browse when it doesn't — and never before verification, which 403s.
  const dashboardHasRequests = dashboard.newRequests.length > 0;
  const { data: browsed, isLoading: isBrowseLoading } = useBrowseRequests(
    { limit: PREVIEW_LIMIT },
    { enabled: isVerified && !dashboardHasRequests && !isDashboardLoading }
  );

  const applyMutation = useApplyToRequest();

  const requests = useMemo(() => {
    const source = dashboardHasRequests ? dashboard.newRequests : (browsed?.data ?? []);
    return toUiRequests(source)
      .filter((request) => !dismissed.has(request.id))
      .slice(0, PREVIEW_LIMIT);
  }, [dashboard.newRequests, dashboardHasRequests, browsed?.data, dismissed]);

  const isRequestsLoading = isDashboardLoading || (isVerified && isBrowseLoading);

  const handleAccept = (request: Request) => {
    applyMutation.mutate(
      { id: request.id },
      {
        onSuccess: () => {
          toast.success('Application sent', {
            description: `${request.user.name} will be notified. You’ll start once they accept.`,
          });
          setSelectedRequest(null);
        },
        onError: (error) => {
          toast.error(error.message || 'Could not apply to this request');
        },
      }
    );
  };

  const handleDecline = (request: Request) => {
    setDismissed((prev) => new Set(prev).add(request.id));
    toast.info('Request hidden');
    setSelectedRequest(null);
  };

  const handleBannerAction = () => {
    router.push('/onboarding/personal-details?type=handyman');
  };

  return (
    <div className="w-full">
      <div className="flex flex-col gap-5 sm:gap-6">
        <GreetingBanner
          name={user?.username}
          status={bannerStatus}
          onAction={handleBannerAction}
          isLoading={!user && isDashboardLoading}
        />

        <SurfaceCard title="Overview">
          <StatGrid>
            <StatCard
              label="Active Jobs"
              value={String(dashboard.activeJobs)}
              isLoading={isDashboardLoading}
            />
            <StatCard
              label="Jobs Completed"
              value={String(dashboard.jobsCompleted)}
              isLoading={isDashboardLoading}
            />
            <StatCard
              label="Earnings"
              value={formatEarnings(dashboard.earnings)}
              isLoading={isDashboardLoading}
            />
            <StatCard
              label="Rating"
              value={formatRating(dashboard.rating)}
              isLoading={isDashboardLoading}
            />
          </StatGrid>

          {isDashboardError && (
            <p className="font-ui text-xs text-destructive">
              {dashboardError?.message ?? 'Could not load your stats.'}
            </p>
          )}
        </SurfaceCard>

        <SurfaceCard
          title="New Request"
          action={
            <Link
              href="/handymen/services"
              className="font-ui shrink-0 text-sm font-medium text-brand underline underline-offset-4 hover:text-brand-hover"
            >
              View All
            </Link>
          }
        >

          {isRequestsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, index) => (
                <div
                  key={index}
                  className="h-[76px] animate-pulse rounded-xl border border-hairline bg-surface-muted/60"
                />
              ))}
            </div>
          ) : !isVerified ? (
            <div className="py-6">
              <EmptyState
                message={
                  bannerStatus === 'pending'
                    ? 'Your verification is under review. Job requests unlock once it’s approved.'
                    : 'Complete your profile to start getting discovered by customers.'
                }
              />
            </div>
          ) : requests.length === 0 ? (
            <div className="py-6">
              <EmptyState message="No new requests yet" />
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((request) => (
                <RequestRow
                  key={request.id}
                  request={request}
                  isBusy={applyMutation.isPending}
                  onViewDetails={() => setSelectedRequest(request)}
                  onAccept={() => handleAccept(request)}
                  onDecline={() => handleDecline(request)}
                />
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>

      {selectedRequest && (
        <RequestDetailModal
          request={selectedRequest}
          onBack={() => setSelectedRequest(null)}
          onAccept={() => handleAccept(selectedRequest)}
          onDecline={() => handleDecline(selectedRequest)}
        />
      )}
    </div>
  );
}
