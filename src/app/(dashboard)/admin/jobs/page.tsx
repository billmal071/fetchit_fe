'use client';

import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import {
  AdminRow,
  FilterPills,
  Pager,
  SearchField,
} from '@/app/components/dashboard/admin/list-controls';
import { UserFilterNotice } from '@/app/components/dashboard/admin/user-filter-notice';
import { useAdminJobs } from '@/hooks/use-admin-console';
import { useListParams } from '@/hooks/use-list-params';
import { JOB_FILTERS, jobChip, plural } from '@/lib/admin-console';
import { formatDate } from '@/lib/customer-adapters';

const PAGE_SIZE = 20;

export default function AdminJobsPage() {
  const { q, status, user, page, setFilter, setPage } = useListParams({ status: JOB_FILTERS });
  const query = useAdminJobs({ q, status, userId: user, page, limit: PAGE_SIZE });
  const jobs = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <SurfaceCard title="Handyman jobs">
      <FilterPills
        label="Filter by status"
        options={JOB_FILTERS}
        value={status}
        onChange={(value) => setFilter('status', value)}
      />
      <SearchField
        value={q}
        placeholder="Job, place, service, customer or handyman"
        onSearch={(term) => setFilter('q', term)}
      />
      <UserFilterNotice userId={user} onClear={() => setFilter('user', '')} />
      {meta && (
        <p role="status" className="font-ui text-body -mt-1 text-sm">
          {plural(meta.total, ['job', 'jobs'])}, newest first.
        </p>
      )}

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={jobs.length === 0}
        emptyMessage="No jobs match this."
        onRetry={() => query.refetch()}
        skeletonRows={5}
        skeletonHeight="h-[72px]"
      >
        <div className="flex flex-col gap-3">
          {jobs.map((job) => (
            <AdminRow
              key={job.id}
              href={`/admin/jobs/${job.id}`}
              title={job.title}
              subtitle={[
                job.category.name,
                job.location,
                job.assignedHandyman
                  ? `${job.assignedHandyman.user.username} hired`
                  : plural(job._count.applications, ['applicant', 'applicants']),
              ].join(' · ')}
              chip={jobChip(job.status)}
              note={`${job.customer.username}, ${formatDate(job.createdAt)}`}
            />
          ))}
        </div>
      </QueryState>

      <Pager page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </SurfaceCard>
  );
}
