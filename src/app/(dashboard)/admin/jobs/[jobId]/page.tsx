'use client';

import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { Detail, DetailGrid } from '@/app/components/dashboard/admin/list-controls';
import { BackLink, PersonCard } from '@/app/components/dashboard/admin/person-card';
import { ReasonDialog } from '@/app/components/dashboard/admin/reason-dialog';
import { useAdminAccess, useAdminJob, useCancelJob } from '@/hooks/use-admin-console';
import { applicationChip, canAdminCancelJob, formatDateTime, jobChip } from '@/lib/admin-console';
import { formatBudget, formatDate, formatNaira } from '@/lib/customer-adapters';
import { toNumber } from '@/lib/handyman-adapters';

export default function AdminJobPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const query = useAdminJob(jobId);
  const cancel = useCancelJob(jobId);
  const { can } = useAdminAccess();
  const job = query.data;
  const chip = job && jobChip(job.status);

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <BackLink href="/admin/jobs">Back to jobs</BackLink>

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        skeletonRows={2}
        skeletonHeight="h-[220px]"
      >
        {job && chip && (
          <>
            <SurfaceCard
              title={job.title}
              action={<StateChip label={chip.label} tone={chip.tone} />}
            >
              <p className="font-ui text-body text-sm leading-relaxed whitespace-pre-wrap">
                {job.description}
              </p>
              <DetailGrid>
                <Detail label="Service">{job.category.name}</Detail>
                <Detail label="Place">{job.location}</Detail>
                <Detail label="Budget">
                  {formatBudget(toNumber(job.budgetMin), toNumber(job.budgetMax))}
                </Detail>
                <Detail label="Posted">{formatDateTime(job.createdAt)}</Detail>
                {job.completedAt && (
                  <Detail label="Completed">{formatDateTime(job.completedAt)}</Detail>
                )}
                {job.cancelledAt && (
                  <Detail label="Cancelled">{formatDateTime(job.cancelledAt)}</Detail>
                )}
              </DetailGrid>
              <div className="grid gap-3 sm:grid-cols-2">
                <PersonCard label="Customer" person={job.customer} />
                <PersonCard
                  label="Handyman"
                  person={job.assignedHandyman?.user}
                  empty="Nobody hired"
                />
              </div>
            </SurfaceCard>

            <SurfaceCard title={`Applications (${job.applications.length})`}>
              {job.applications.length === 0 ? (
                <p className="font-ui text-subtle text-sm">Nobody has applied yet.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {job.applications.map((application) => {
                    const state = applicationChip(application.status);
                    return (
                      <li
                        key={application.id}
                        className="border-hairline flex flex-col gap-2 rounded-xl border p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-heading-sans text-strong min-w-0 truncate text-sm font-bold">
                            {application.handymanProfile.user.username}
                          </p>
                          <StateChip label={state.label} tone={state.tone} />
                        </div>
                        <p className="font-ui text-subtle text-xs">
                          {application.proposedRate != null
                            ? `Asked for ${formatNaira(toNumber(application.proposedRate))}`
                            : 'No price given'}{' '}
                          · {formatDate(application.createdAt)}
                        </p>
                        {application.coverMessage && (
                          <p className="font-ui text-body text-sm whitespace-pre-wrap">
                            {application.coverMessage}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </SurfaceCard>

            {can('operations.manage') && canAdminCancelJob(job.status) && (
              <SurfaceCard title="Cancel this job">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-ui text-body text-sm">
                    For unsafe, fake or disputed jobs. It can’t be undone.
                  </p>
                  <ReasonDialog
                    trigger={
                      <Button variant="outline" className="shrink-0">
                        Cancel job
                      </Button>
                    }
                    title="Cancel this job?"
                    description="The customer and the hired handyman are notified and see this reason."
                    confirmLabel="Yes, cancel it"
                    placeholder="e.g. The customer and handyman agreed to stop."
                    maxLength={500}
                    onConfirm={(reason) => cancel.mutateAsync(reason)}
                  />
                </div>
              </SurfaceCard>
            )}
          </>
        )}
      </QueryState>
    </div>
  );
}
