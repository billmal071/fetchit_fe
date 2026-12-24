'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CalendarDays, MapPin, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { ApplicationCard } from '@/app/components/dashboard/customer/application-card';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import {
  useAcceptApplication,
  useCancelRequest,
  useConfirmCompletion,
  useCustomerRequest,
  useRejectApplication,
  useRequestApplications,
} from '@/hooks/use-customer';
import {
  canCancel,
  canConfirmCompletion,
  canEdit,
  canHire,
  formatBudget,
  formatDate,
  requestStatusLabel,
  requestStatusTone,
  showsHandymanContact,
} from '@/lib/customer-adapters';

const SECONDARY_BUTTON =
  'font-ui inline-flex h-10 items-center justify-center rounded-full border border-hairline px-5 text-sm font-semibold text-strong transition-colors hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-60';
const PRIMARY_BUTTON =
  'font-ui inline-flex h-10 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60';

export default function CustomerRequestDetailPage() {
  const params = useParams<{ requestId: string }>();
  const requestId = params?.requestId ?? '';
  const requestQuery = useCustomerRequest(requestId);
  const request = requestQuery.data;

  // Applicants only matter until someone is hired; after that the list is history.
  const applicationsQuery = useRequestApplications(requestId, Boolean(request));
  const applications = applicationsQuery.data ?? [];

  const cancelRequest = useCancelRequest(requestId);
  const confirmCompletion = useConfirmCompletion(requestId);
  const acceptApplication = useAcceptApplication(requestId);
  const rejectApplication = useRejectApplication(requestId);
  const deciding = acceptApplication.isPending || rejectApplication.isPending;

  const handyman = request?.assignedHandyman;
  const handymanName = handyman?.user?.username ?? 'Your handyman';

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 sm:gap-6">
      <Link
        href="/customer/requests"
        className="font-ui inline-flex items-center gap-2 self-start text-sm text-body hover:text-strong focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        My handyman jobs
      </Link>

      <QueryState
        isLoading={requestQuery.isLoading}
        isError={requestQuery.isError}
        error={requestQuery.error}
        onRetry={() => requestQuery.refetch()}
        skeletonRows={2}
        skeletonHeight="h-40"
      >
        {request && (
          <>
            <SurfaceCard>
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h1 className="font-heading text-lg leading-tight font-bold text-strong sm:text-xl">
                      {request.title}
                    </h1>
                    {request.category?.name && (
                      <p className="font-ui mt-1 text-sm text-subtle">{request.category.name}</p>
                    )}
                  </div>
                  <StateChip
                    label={requestStatusLabel(request.status)}
                    tone={requestStatusTone(request.status)}
                  />
                </div>

                <p className="font-ui text-sm leading-relaxed whitespace-pre-line text-body">
                  {request.description}
                </p>

                <dl className="font-ui grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                  <Detail label="Location">
                    <span className="inline-flex items-start gap-1.5">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                      {request.location}
                    </span>
                  </Detail>
                  <Detail label="Budget">{formatBudget(request.budgetMin, request.budgetMax)}</Detail>
                  <Detail label="Posted">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {formatDate(request.createdAt)}
                    </span>
                  </Detail>
                </dl>

                {(canEdit(request.status) || canCancel(request.status)) && (
                  <div className="flex flex-col-reverse gap-3 border-t border-hairline pt-4 sm:flex-row sm:justify-end">
                    {canCancel(request.status) && (
                      <ConfirmAction
                        trigger={
                          <button type="button" disabled={cancelRequest.isPending} className={SECONDARY_BUTTON}>
                            {cancelRequest.isPending ? 'Cancelling…' : 'Cancel request'}
                          </button>
                        }
                        title="Cancel this request?"
                        description={
                          request.status === 'ASSIGNED'
                            ? `${handymanName} has already been hired. Let them know before you cancel. You can’t undo this.`
                            : 'Handymen will no longer be able to apply. You can’t undo this.'
                        }
                        confirmLabel="Cancel request"
                        cancelLabel="Keep request"
                        destructive
                        onConfirm={() =>
                          cancelRequest.mutate(undefined, {
                            onSuccess: () => toast.success('Request cancelled'),
                            onError: (error) => toast.error(error.message || 'Could not cancel'),
                          })
                        }
                      />
                    )}
                    {canEdit(request.status) && (
                      <Link href={`/customer/requests/${request.id}/edit`} className={PRIMARY_BUTTON}>
                        Edit request
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </SurfaceCard>

            {handyman && showsHandymanContact(request.status) && (
              <SurfaceCard title="Your handyman">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-heading-sans text-base font-semibold text-strong">{handymanName}</p>
                    {handyman.user?.phone && request.status !== 'COMPLETED' && (
                      <a
                        href={`tel:${handyman.user.phone}`}
                        className="font-ui mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-brand underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                      >
                        <Phone className="h-4 w-4" aria-hidden />
                        {handyman.user.phone}
                      </a>
                    )}
                    <p className="font-ui mt-2 text-xs text-subtle">
                      {request.status === 'ASSIGNED' &&
                        'Call to arrange a visit. The job shows “In progress” once they start.'}
                      {request.status === 'IN_PROGRESS' &&
                        'Work has started. You’ll be asked to confirm once they mark the job done.'}
                      {request.status === 'AWAITING_CONFIRMATION' &&
                        `${handymanName} says the job is done. Check the work, then confirm it.`}
                      {request.status === 'COMPLETED' &&
                        `Completed${request.completedAt ? ` on ${formatDate(request.completedAt)}` : ''}.`}
                    </p>
                  </div>

                  {canConfirmCompletion(request.status) && (
                    <ConfirmAction
                      trigger={
                        <button type="button" disabled={confirmCompletion.isPending} className={PRIMARY_BUTTON}>
                          {confirmCompletion.isPending ? 'Confirming…' : 'Confirm job is done'}
                        </button>
                      }
                      title="Is the job finished?"
                      description="Only confirm once the work is complete and you’re happy with it. This closes the job."
                      confirmLabel="Yes, it’s done"
                      cancelLabel="Not yet"
                      onConfirm={() =>
                        confirmCompletion.mutate(undefined, {
                          onSuccess: () => toast.success('Job marked as completed'),
                          onError: (error) => toast.error(error.message || 'Could not confirm completion'),
                        })
                      }
                    />
                  )}
                </div>
                <p className="font-ui text-xs text-subtle">
                  Payment is between you and the handyman. Agree the price before work starts.
                </p>
              </SurfaceCard>
            )}

            {request.status !== 'CANCELLED' && (
              <SurfaceCard
                title="Applicants"
                action={
                  applications.length > 0 ? (
                    <span className="font-ui shrink-0 text-xs text-subtle">{applications.length}</span>
                  ) : undefined
                }
              >
                <QueryState
                  isLoading={applicationsQuery.isLoading}
                  isError={applicationsQuery.isError}
                  error={applicationsQuery.error}
                  isEmpty={applications.length === 0}
                  emptyMessage={
                    request.status === 'OPEN'
                      ? 'No applications yet. Verified handymen can see your job and apply with a quote.'
                      : 'No applications.'
                  }
                  onRetry={() => applicationsQuery.refetch()}
                  skeletonRows={2}
                >
                  <div className="flex flex-col gap-4">
                    {applications.map((application) => (
                      <ApplicationCard
                        key={application.id}
                        application={application}
                        canDecide={canHire(request.status) && application.status === 'PENDING'}
                        isBusy={deciding}
                        onAccept={() =>
                          acceptApplication.mutate(application.id, {
                            onSuccess: () => toast.success('Handyman hired'),
                            onError: (error) => toast.error(error.message || 'Could not hire this handyman'),
                          })
                        }
                        onReject={() =>
                          rejectApplication.mutate(application.id, {
                            onSuccess: () => toast.success('Application declined'),
                            onError: (error) => toast.error(error.message || 'Could not decline'),
                          })
                        }
                      />
                    ))}
                  </div>
                </QueryState>
              </SurfaceCard>
            )}
          </>
        )}
      </QueryState>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-hairline bg-surface-subtle px-4 py-3">
      <dt className="text-[11px] font-medium text-subtle">{label}</dt>
      <dd className="mt-1 font-medium break-words text-strong">{children}</dd>
    </div>
  );
}
