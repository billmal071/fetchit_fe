'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { toast } from 'sonner';
import { ApplyDialog } from '@/app/components/dashboard/handymen/apply-dialog';
import { RequestCard } from '@/app/components/dashboard/handymen/request-card';
import { RequestTabs } from '@/app/components/dashboard/handymen/request-tab';
import { RequestDetailModal } from '@/app/components/dashboard/handymen/request-modal.detail';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { SearchNotice } from '@/app/components/dashboard/shell/search-notice';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import {
  useApplyToRequest,
  useAssignedRequests,
  useBrowseRequests,
  useCancelAssignedRequest,
  useCompleteRequest,
  useHandymanApplications,
  useHandymanProfile,
  useStartRequest,
  useWithdrawApplication,
} from '@/hooks/use-handyman';
import {
  applicationBadgeFor,
  declinedRequests as selectDeclinedRequests,
  findNewlyAcceptedApplication,
  hiddenRequestIds,
  markAcceptanceNoticeSeen,
  shouldRedirectToOngoing,
  toBannerStatus,
  toUiRequest,
  toUiRequests,
  wasAcceptanceNoticeSeen,
} from '@/lib/handyman-adapters';
import { matchesSearch, SEARCH_LIMIT } from '@/lib/search';
import type { Request } from '@/types/dashboard';
import type { ApplyPayload, ServiceRequest } from '@/types/handyman';
import { useCurrentUser } from '@/hooks/use-user';

const TABS = ['new', 'ongoing', 'completed'] as const;
const PAGE_SIZE = 20;

/** Statuses that still need PATCH .../start before they can be completed. */
const NEEDS_START = new Set(['ASSIGNED', 'ACCEPTED']);

function JobsPageContent() {
  const term = useSearchParams().get('q')?.trim() ?? '';
  const limit = term ? SEARCH_LIMIT : PAGE_SIZE;

  const [tab, setTab] = useQueryState(
    'tab',
    parseAsStringLiteral(TABS).withDefault('new')
  );
  const [selectedRequest, setSelectedRequest] = useState<Request | null>(null);
  /** The job whose apply dialog is open. */
  const [applyingTo, setApplyingTo] = useState<Request | null>(null);
  /** Decline / hide have no API counterpart; they hide the row locally. */
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const { data: profile } = useHandymanProfile();
  const { data: user } = useCurrentUser();
  const isVerified = toBannerStatus(profile?.verificationStatus) === 'verified';

  const browseQuery = useBrowseRequests(
    { limit },
    { enabled: tab === 'new' && isVerified }
  );
  const ongoingQuery = useAssignedRequests(
    { filter: 'ongoing', limit },
    { enabled: tab === 'ongoing' }
  );
  const completedQuery = useAssignedRequests(
    { filter: 'completed', limit },
    { enabled: tab === 'completed' }
  );
  // Powers the design's "Cancel Request" pill: a job you've already applied to.
  const applicationsQuery = useHandymanApplications();
  const applications = useMemo(() => applicationsQuery.data ?? [], [applicationsQuery.data]);

  const applyMutation = useApplyToRequest();
  const startMutation = useStartRequest();
  const completeMutation = useCompleteRequest();
  const cancelJobMutation = useCancelAssignedRequest();
  const withdrawMutation = useWithdrawApplication();
  const isBusy =
    applyMutation.isPending ||
    startMutation.isPending ||
    completeMutation.isPending ||
    cancelJobMutation.isPending ||
    withdrawMutation.isPending;

  const activeQuery =
    tab === 'new' ? browseQuery : tab === 'ongoing' ? ongoingQuery : completedQuery;

  const applicationsByRequestId = useMemo(
    () => new Map(applications.map((application) => [application.serviceRequestId, application])),
    [applications]
  );
  const newlyAcceptedApplication = useMemo(
    () => findNewlyAcceptedApplication(applications, user?.lastLoginAt),
    [applications, user?.lastLoginAt]
  );

  // Once per acceptance. Without the seen check this re-ran whenever the tab
  // changed, so a handyman with an accepted job that hadn't started was bounced
  // back to Ongoing every time they opened "New requests".
  useEffect(() => {
    if (
      !newlyAcceptedApplication ||
      !shouldRedirectToOngoing({
        tab,
        application: newlyAcceptedApplication,
        seen: wasAcceptanceNoticeSeen,
      })
    )
      return;
    markAcceptanceNoticeSeen(newlyAcceptedApplication.id);
    setTab('ongoing');
    toast.success('Customer accepted your application', {
      description: 'The job is now in your Ongoing requests.',
    });
  }, [newlyAcceptedApplication, setTab, tab]);

  /** Raw DTOs kept alongside the UI shape so we can read the real status. */
  const rawById = useMemo(() => {
    const map = new Map<string, ServiceRequest>();
    for (const request of activeQuery.data?.data ?? []) map.set(request.id, request);
    return map;
  }, [activeQuery.data?.data]);

  /** Request id → id of this handyman's PENDING application to it (what withdraw takes). */
  const pendingApplicationIds = useMemo(() => {
    const ids = new Map<string, string>();
    for (const application of applications) {
      if (String(application.status).toUpperCase() === 'PENDING') {
        ids.set(application.serviceRequestId, application.id);
      }
    }
    return ids;
  }, [applications]);

  const requests = useMemo(
    () => {
      const declinedRequests =
        tab === 'new' ? selectDeclinedRequests(applications, user?.lastLoginAt) : [];
      const declinedIds = new Set(declinedRequests.map((request) => request.id));
      const hiddenApplicationIds = tab === 'new' ? hiddenRequestIds(applications) : new Set<string>();
      const availableRequests = (activeQuery.data?.data ?? []).filter(
        (request) => !hiddenApplicationIds.has(request.id) && !declinedIds.has(request.id)
      );

      return [...declinedRequests.map(toUiRequest), ...toUiRequests(availableRequests)].filter(
        (request) =>
          !dismissed.has(request.id) &&
          matchesSearch(
            term,
            request.user.name,
            request.user.role,
            request.user.location,
            request.jobDescription
          )
      );
    },
    [activeQuery.data?.data, applications, user?.lastLoginAt, dismissed, tab, term]
  );

  const openApply = (request: Request) => {
    setSelectedRequest(null);
    setApplyingTo(request);
  };

  const handleApply = (request: Request, data: ApplyPayload) => {
    applyMutation.mutate(
      { id: request.id, data },
      {
        onSuccess: () => {
          toast.success('Application sent', {
            description: `You’ll see the job in Ongoing once ${request.user.name} accepts.`,
          });
          setApplyingTo(null);
        },
        onError: (error) => toast.error(error.message || 'Could not apply to this request'),
      }
    );
  };

  const handleStart = (request: Request) => {
    startMutation.mutate(request.id, {
      onSuccess: () => toast.success('Job started'),
      onError: (error) => toast.error(error.message || 'Could not start this job'),
    });
  };

  const handleComplete = (request: Request) => {
    completeMutation.mutate(request.id, {
      onSuccess: () =>
        toast.success('Job marked complete', {
          description: `${request.user.name} will be asked to confirm it’s done.`,
        }),
      onError: (error) => toast.error(error.message || 'Could not complete this job'),
    });
  };

  const handleCancelJob = (request: Request) => {
    cancelJobMutation.mutate(request.id, {
      onSuccess: () => toast.success('Job cancelled', {
        description: `Let ${request.user.name} know if you haven’t already.`,
      }),
      onError: (error) => toast.error(error.message || 'Could not cancel this job'),
    });
  };

  const handleWithdraw = (applicationId: string) => {
    withdrawMutation.mutate(applicationId, {
      onSuccess: () => toast.success('Application withdrawn'),
      onError: (error) => toast.error(error.message || 'Could not withdraw this application'),
    });
  };

  const hide = (request: Request, message: string) => {
    setDismissed((prev) => new Set(prev).add(request.id));
    toast.info(message);
    setSelectedRequest(null);
  };

  const emptyMessage = !isVerified
    ? 'Complete your profile to start getting discovered by customers.'
    : term
      ? 'No jobs match your search.'
      : tab === 'new'
        ? 'No new requests yet'
        : tab === 'ongoing'
          ? 'No ongoing jobs'
          : 'No completed jobs';
  const selectedApplication =
    selectedRequest && applicationsByRequestId.get(selectedRequest.id);
  const selectedApplicationStatus = applicationBadgeFor(
    selectedApplication,
    user?.lastLoginAt
  );

  return (
    <div className="w-full">
      <SurfaceCard title="Job Requests" flush>
        <div className="px-4 sm:px-5">
          <RequestTabs activeTab={tab} onTabChange={(next) => setTab(next)} />
        </div>

        <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-5">
          <SearchNotice term={term} total={activeQuery.data?.meta?.total} />
          {activeQuery.isLoading || (tab === 'new' && applicationsQuery.isLoading) ? (
            Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-[120px] animate-pulse rounded-xl border border-hairline bg-surface-muted/60"
              />
            ))
          ) : activeQuery.isError ? (
            <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
              <p className="font-ui text-sm text-destructive">
                {activeQuery.error?.statusCode === 403
                  ? 'Browsing open jobs unlocks once your verification is approved.'
                  : (activeQuery.error?.message ?? 'Could not load job requests.')}
              </p>
              <button
                type="button"
                onClick={() => activeQuery.refetch()}
                className="font-ui text-sm font-medium text-brand underline underline-offset-4"
              >
                Try again
              </button>
            </div>
          ) : requests.length === 0 ? (
            <div className="flex min-h-[40vh] items-center justify-center">
              <EmptyState message={emptyMessage} />
            </div>
          ) : (
            requests.map((request) => {
              const raw = rawById.get(request.id);
              const rawStatus = String(raw?.status ?? '').toUpperCase();
              const pendingApplicationId =
                tab === 'new' ? pendingApplicationIds.get(request.id) : undefined;
              const application = applicationsByRequestId.get(request.id);
              const applicationStatus =
                tab === 'new' ? applicationBadgeFor(application, user?.lastLoginAt) : undefined;
              const needsStart = tab === 'ongoing' && NEEDS_START.has(rawStatus);

              return (
                <RequestCard
                  key={request.id}
                  request={request}
                  tabType={tab}
                  applicationStatus={applicationStatus}
                  isBusy={isBusy}
                  onViewDetails={() => setSelectedRequest(request)}
                  onAccept={() => openApply(request)}
                  onDecline={() => hide(request, 'Request hidden')}
                  onStart={needsStart ? () => handleStart(request) : undefined}
                  // The API only lets a handyman back out before work starts.
                  onCancelJob={
                    tab === 'ongoing' && rawStatus === 'ASSIGNED'
                      ? () => handleCancelJob(request)
                      : undefined
                  }
                  awaitingConfirmation={rawStatus === 'AWAITING_CONFIRMATION'}
                  onComplete={() => handleComplete(request)}
                  customerPhone={raw?.customer?.phone}
                  onHide={() => hide(request, 'Hidden until you reload')}
                  onCancel={
                    pendingApplicationId ? () => handleWithdraw(pendingApplicationId) : undefined
                  }
                />
              );
            })
          )}
        </div>
      </SurfaceCard>

      <ApplyDialog
        request={applyingTo}
        isPending={applyMutation.isPending}
        onClose={() => setApplyingTo(null)}
        onSubmit={handleApply}
      />

      {selectedRequest && (tab !== 'new' || selectedApplicationStatus !== 'ACCEPTED') && (
        <RequestDetailModal
          request={selectedRequest}
          onBack={() => setSelectedRequest(null)}
          onAccept={() => openApply(selectedRequest)}
          onDecline={() => hide(selectedRequest, 'Request hidden')}
          applicationStatus={tab === 'new' ? selectedApplicationStatus : undefined}
          readOnly={tab !== 'new'}
        />
      )}
    </div>
  );
}

/**
 * The active tab lives in the URL via nuqs, which reads useSearchParams — that
 * needs a Suspense boundary or the route can't be prerendered.
 */
export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full">
          <div className="h-8 w-48 animate-pulse rounded-md bg-surface-muted" />
        </div>
      }
    >
      <JobsPageContent />
    </Suspense>
  );
}
