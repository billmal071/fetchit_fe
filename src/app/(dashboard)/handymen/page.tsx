'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { GreetingBanner } from '@/app/components/dashboard/handymen/greeting-banner';
import { StatCard, StatGrid } from '@/app/components/dashboard/handymen/stat-card';
import { RequestRow } from '@/app/components/dashboard/handymen/request-row';
import { RequestDetailModal } from '@/app/components/dashboard/handymen/request-modal.detail';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ErrorState } from '@/app/components/dashboard/shell/error-state';
import { handymanBanner } from '@/lib/banner';
import {
  useApplyToRequest,
  useBrowseRequests,
  useHandymanDashboard,
  useHandymanApplications,
} from '@/hooks/use-handyman';
import { useCurrentUser } from '@/hooks/use-user';
import {
  applicationBadgeFor,
  declinedRequests,
  findNewlyAcceptedApplication,
  formatEarnings,
  hiddenRequestIds,
  ongoingApplicationCount,
  shouldRedirectToOngoing,
  formatRating,
  markAcceptanceNoticeSeen,
  selectDashboard,
  toBannerStatus,
  toUiRequests,
  wasAcceptanceNoticeSeen,
} from '@/lib/handyman-adapters';
import { isFeatureDisabledError } from '@/lib/feature-flags';
import type { Request } from '@/types/dashboard';
import type { ServiceRequest } from '@/types/handyman';

const PREVIEW_LIMIT = 5;

export default function DashboardPage() {
  const router = useRouter();

  const [selectedRequest, setSelectedRequest] = useState<Request | null>(null);
  /**
   * "Hide" has no counterpart in the API — a handyman applies to jobs, they
   * are not offered one they must reject. Until such an endpoint exists it
   * just hides the row for this session.
   */
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const { data: user } = useCurrentUser();
  const {
    data: dashboardData,
    isLoading: isDashboardLoading,
    isError: isDashboardError,
    error: dashboardError,
    refetch: refetchDashboard,
  } = useHandymanDashboard();

  const dashboard = useMemo(() => selectDashboard(dashboardData), [dashboardData]);
  const bannerStatus = toBannerStatus(dashboard.verificationStatus);
  const isVerified = bannerStatus === 'verified';
  const applicationsQuery = useHandymanApplications({ enabled: isVerified });
  const applications = useMemo(() => applicationsQuery.data ?? [], [applicationsQuery.data]);

  // The dashboard payload may already carry the new-request preview. Only reach
  // for /browse when it doesn't — and never before verification, which 403s.
  const dashboardHasRequests = dashboard.newRequests.length > 0;
  const { data: browsed, isLoading: isBrowseLoading } = useBrowseRequests(
    { limit: PREVIEW_LIMIT },
    { enabled: isVerified && !dashboardHasRequests && !isDashboardLoading }
  );

  const applyMutation = useApplyToRequest();

  const applicationsByRequestId = useMemo(
    () => new Map(applications.map((application) => [application.serviceRequestId, application])),
    [applications]
  );
  const applicationStatusForRequest = (requestId: string) =>
    applicationBadgeFor(applicationsByRequestId.get(requestId), user?.lastLoginAt);
  const newlyAcceptedApplication = useMemo(
    () => findNewlyAcceptedApplication(applications, user?.lastLoginAt),
    [applications, user?.lastLoginAt]
  );

  useEffect(() => {
    if (
      !newlyAcceptedApplication ||
      !shouldRedirectToOngoing({
        application: newlyAcceptedApplication,
        seen: wasAcceptanceNoticeSeen,
      })
    )
      return;
    markAcceptanceNoticeSeen(newlyAcceptedApplication.id);
    toast.success('Customer accepted your application', {
      description: 'Your job is now in Ongoing requests.',
    });
    router.push('/handymen/services?tab=ongoing');
  }, [newlyAcceptedApplication, router]);

  const requests = useMemo(() => {
    const source = dashboardHasRequests ? dashboard.newRequests : (browsed?.data ?? []);
    const hiddenIds = hiddenRequestIds(applications);
    const rejectedRequests = declinedRequests(applications, user?.lastLoginAt);
    const declinedIds = new Set(rejectedRequests.map((request) => request.id));
    const availableRequests = source.filter(
      (request) => !hiddenIds.has(request.id) && !declinedIds.has(request.id)
    );
    const unique = new Map<string, ServiceRequest>();
    for (const request of [...rejectedRequests, ...availableRequests]) {
      unique.set(request.id, request);
    }

    return toUiRequests([...unique.values()])
      .filter((request) => !dismissed.has(request.id))
      .slice(0, PREVIEW_LIMIT);
  }, [
    applications,
    user?.lastLoginAt,
    dashboard.newRequests,
    dashboardHasRequests,
    browsed?.data,
    dismissed,
  ]);

  const isRequestsLoading =
    isDashboardLoading ||
    (isVerified && (isBrowseLoading || applicationsQuery.isLoading));
  const ongoingApplicationsCount = ongoingApplicationCount(applications);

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
    toast.info('Request hidden', {
      description: 'Only on this page: it comes back when you reload. The customer isn’t told.',
    });
    setSelectedRequest(null);
  };

  // Without the dashboard the status and totals are unknown, so claim neither.
  // A 404 means no profile yet: the banner is the way into onboarding.
  const profileMissing =
    dashboardError?.statusCode === 404 && !isFeatureDisabledError(dashboardError);
  if (isDashboardError && !dashboardData && !profileMissing) {
    return (
      <ErrorState
        title="We couldn’t load your dashboard"
        error={dashboardError}
        onRetry={() => refetchDashboard()}
      />
    );
  }

  return (
    <div className="w-full">
      <div className="flex flex-col gap-5 sm:gap-6">
        <GreetingBanner
          name={user?.username}
          content={handymanBanner(
            dashboard.verificationStatus,
            dashboard.profile?.rejectionReason
          )}
          onAction={(href) => router.push(href)}
          isLoading={isDashboardLoading}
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
          {ongoingApplicationsCount > 0 && (
            <Link
              href="/handymen/services?tab=ongoing"
              className="font-ui mb-4 flex items-center justify-between rounded-lg bg-brand/10 px-4 py-3 text-sm font-medium text-brand hover:bg-brand/15"
            >
              {ongoingApplicationsCount === 1
                ? '1 accepted job is in Ongoing requests'
                : `${ongoingApplicationsCount} accepted jobs are in Ongoing requests`}
              <span aria-hidden>→</span>
            </Link>
          )}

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
                    : dashboard.verificationStatus === 'REJECTED'
                      ? 'Job requests unlock once you resubmit your verification and it’s approved.'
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
                  applicationStatus={applicationStatusForRequest(request.id)}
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
          applicationStatus={applicationStatusForRequest(selectedRequest.id)}
        />
      )}
    </div>
  );
}
