'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { toast } from 'sonner';
import { RequestCard } from '@/app/components/dashboard/handymen/request-card';
import { RequestTabs } from '@/app/components/dashboard/handymen/request-tab';
import { RequestDetailModal } from '@/app/components/dashboard/handymen/request-modal.detail';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import {
  useApplyToRequest,
  useAssignedRequests,
  useBrowseRequests,
  useCompleteRequest,
  useHandymanApplications,
  useHandymanProfile,
  useStartRequest,
} from '@/hooks/use-handyman';
import { toBannerStatus, toUiRequests } from '@/lib/handyman-adapters';
import type { Request } from '@/types/dashboard';
import type { ServiceRequest } from '@/types/handyman';

const TABS = ['new', 'ongoing', 'completed'] as const;
const PAGE_SIZE = 20;

/** Statuses that still need PATCH .../start before they can be completed. */
const NEEDS_START = new Set(['ASSIGNED', 'ACCEPTED']);

function JobsPageContent() {
  const router = useRouter();

  const [tab, setTab] = useQueryState(
    'tab',
    parseAsStringLiteral(TABS).withDefault('new')
  );
  const [selectedRequest, setSelectedRequest] = useState<Request | null>(null);
  /** Decline / delete have no API counterpart; they hide the row locally. */
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const { data: profile } = useHandymanProfile();
  const isVerified = toBannerStatus(profile?.verificationStatus) === 'verified';

  const browseQuery = useBrowseRequests(
    { limit: PAGE_SIZE },
    { enabled: tab === 'new' && isVerified }
  );
  const ongoingQuery = useAssignedRequests(
    { filter: 'ongoing', limit: PAGE_SIZE },
    { enabled: tab === 'ongoing' }
  );
  const completedQuery = useAssignedRequests(
    { filter: 'completed', limit: PAGE_SIZE },
    { enabled: tab === 'completed' }
  );
  // Powers the design's "Cancel Request" pill: a job you've already applied to.
  const { data: applications } = useHandymanApplications();

  const applyMutation = useApplyToRequest();
  const startMutation = useStartRequest();
  const completeMutation = useCompleteRequest();
  const isBusy =
    applyMutation.isPending || startMutation.isPending || completeMutation.isPending;

  const activeQuery =
    tab === 'new' ? browseQuery : tab === 'ongoing' ? ongoingQuery : completedQuery;

  /** Raw DTOs kept alongside the UI shape so we can read the real status. */
  const rawById = useMemo(() => {
    const map = new Map<string, ServiceRequest>();
    for (const request of activeQuery.data?.data ?? []) map.set(request.id, request);
    return map;
  }, [activeQuery.data?.data]);

  const appliedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const application of applications ?? []) {
      if (String(application.status).toUpperCase() === 'PENDING') {
        ids.add(application.serviceRequestId);
      }
    }
    return ids;
  }, [applications]);

  const requests = useMemo(
    () => toUiRequests(activeQuery.data?.data).filter((r) => !dismissed.has(r.id)),
    [activeQuery.data?.data, dismissed]
  );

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
      onSuccess: () => toast.success('Job marked complete'),
      onError: (error) => toast.error(error.message || 'Could not complete this job'),
    });
  };

  const hide = (request: Request, message: string) => {
    setDismissed((prev) => new Set(prev).add(request.id));
    toast.info(message);
    setSelectedRequest(null);
  };

  const emptyMessage = !isVerified
    ? 'Complete your profile to start getting discovered by customers.'
    : tab === 'new'
      ? 'No new requests yet'
      : tab === 'ongoing'
        ? 'No ongoing jobs'
        : 'No completed jobs';

  return (
    <div className="w-full">
      <SurfaceCard title="Job Requests" flush>
        <div className="px-4 sm:px-5">
          <RequestTabs activeTab={tab} onTabChange={(next) => setTab(next)} />
        </div>

        <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-5">
          {activeQuery.isLoading ? (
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
              const hasApplied = tab === 'new' && appliedIds.has(request.id);
              const needsStart =
                tab === 'ongoing' && NEEDS_START.has(String(raw?.status ?? '').toUpperCase());

              return (
                <RequestCard
                  key={request.id}
                  request={request}
                  tabType={tab}
                  isBusy={isBusy}
                  onViewDetails={() => setSelectedRequest(request)}
                  onAccept={() => handleAccept(request)}
                  onDecline={() => hide(request, 'Request hidden')}
                  onStart={needsStart ? () => handleStart(request) : undefined}
                  onComplete={() => handleComplete(request)}
                  onChat={() => router.push('/handymen/chat')}
                  onDelete={() => hide(request, 'Removed from your list')}
                  onCancel={
                    hasApplied
                      ? () =>
                          toast.info('Withdrawing an application isn’t supported yet', {
                            description:
                              'The customer can still decline it, or you can message them.',
                          })
                      : undefined
                  }
                />
              );
            })
          )}
        </div>
      </SurfaceCard>

      {selectedRequest && (
        <RequestDetailModal
          request={selectedRequest}
          onBack={() => setSelectedRequest(null)}
          onAccept={() => handleAccept(selectedRequest)}
          onDecline={() => hide(selectedRequest, 'Request hidden')}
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
