'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { StatCard, StatGrid } from '@/app/components/dashboard/handymen/stat-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { ActivityBars } from '@/app/components/dashboard/admin/activity-bars';
import { Detail, DetailGrid, FilterPills } from '@/app/components/dashboard/admin/list-controls';
import { PendingHandymanRow } from '@/app/components/dashboard/admin/pending-handyman-row';
import { usePendingHandymen } from '@/hooks/use-admin';
import { useAdminAccess, useAdminOverview } from '@/hooks/use-admin-console';
import { useCurrentUser } from '@/hooks/use-user';
import {
  accountRoleLabel,
  formatCount,
  formatDay,
  formatShare,
  jobChip,
  orderLabel,
  plural,
  shoppingListChip,
} from '@/lib/admin-console';
import { formatNaira } from '@/lib/customer-adapters';
import type { AdminOverview, AdminPermission, OverviewDays } from '@/types/admin-console';

const PREVIEW_LIMIT = 5;
const PERIODS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];
const VIEW_ALL =
  'font-ui hover:text-brand-hover text-brand shrink-0 text-sm font-medium underline underline-offset-4';

/** What is waiting on an admin right now, most urgent first. Empty when nothing is. */
function waitingItems(
  overview: AdminOverview
): Array<{ text: string; href: string; permission: AdminPermission }> {
  const { supply, jobs } = overview;
  const items: Array<{
    count: number;
    words: [string, string];
    href: string;
    permission: AdminPermission;
  }> = [
    {
      count: supply.handymenPending,
      words: ['handyman waiting for verification', 'handymen waiting for verification'],
      href: '/admin/verifications',
      permission: 'verifications.manage',
    },
    {
      count: supply.shoppersPending,
      words: ['shopper application to review', 'shopper applications to review'],
      href: '/admin/shoppers',
      permission: 'verifications.manage',
    },
    {
      count: jobs.openWithoutApplications,
      words: ['open job nobody has applied for', 'open jobs nobody has applied for'],
      href: '/admin/jobs?status=OPEN',
      permission: 'operations.view',
    },
  ];
  return items
    .filter((item) => item.count > 0)
    .map(({ count, words, href, permission }) => ({
      text: plural(count, words),
      href,
      permission,
    }));
}

function Breakdown({
  title,
  counts,
  label,
}: {
  title: string;
  counts: Record<string, number>;
  label: (key: string) => string;
}) {
  const rows = Object.entries(counts).sort(([, a], [, b]) => b - a);
  return (
    <div className="border-hairline flex min-w-0 flex-col gap-2 rounded-xl border p-4">
      <h3 className="font-ui text-body text-sm font-medium">{title}</h3>
      {rows.length === 0 ? (
        <p className="font-ui text-subtle text-sm">None yet</p>
      ) : (
        <dl className="flex flex-col">
          {rows.map(([key, count]) => (
            <div key={key} className="font-ui flex justify-between gap-4 py-1 text-sm">
              <dt className="text-body">{label(key)}</dt>
              <dd className="text-strong font-medium tabular-nums">{formatCount(count)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function VerificationQueue() {
  const pendingQuery = usePendingHandymen({ limit: PREVIEW_LIMIT });
  const pending = pendingQuery.data?.data ?? [];
  return (
    <SurfaceCard
      title="Verification queue"
      action={
        <Link href="/admin/verifications" className={VIEW_ALL}>
          View All
        </Link>
      }
    >
      <QueryState
        isLoading={pendingQuery.isLoading}
        isError={pendingQuery.isError}
        error={pendingQuery.error}
        isEmpty={pending.length === 0}
        emptyMessage="No handymen are waiting for verification right now."
        onRetry={() => pendingQuery.refetch()}
        skeletonRows={3}
        skeletonHeight="h-[72px]"
      >
        <div className="flex flex-col gap-3">
          {pending.map((profile) => (
            <PendingHandymanRow key={profile.id} profile={profile} />
          ))}
        </div>
      </QueryState>
    </SurfaceCard>
  );
}

export default function AdminDashboardPage() {
  const { data: user } = useCurrentUser();
  const { can } = useAdminAccess();
  const [days, setDays] = useState<OverviewDays>(30);
  const query = useAdminOverview(days);
  const overview = query.data;
  const firstName = user?.username?.trim().split(/\s+/)[0];
  const waiting = overview ? waitingItems(overview) : [];

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-heading text-strong text-xl font-bold sm:text-2xl">
            Welcome back{firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="font-ui text-body mt-2 text-sm">
            How Fetchit is doing, and what needs you.
          </p>
        </div>
        <FilterPills
          label="Period"
          options={PERIODS}
          value={String(days)}
          onChange={(value) => setDays(Number(value) as OverviewDays)}
        />
      </header>

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        skeletonRows={3}
        skeletonHeight="h-[180px]"
      >
        {overview && (
          <>
            {waiting.length > 0 && (
              <SurfaceCard title="Needs attention">
                <ul className="flex flex-col gap-3">
                  {waiting.map(({ text, href, permission }) => (
                    <li key={href}>
                      {can(permission) ? (
                        <Link
                          href={href}
                          className="border-hairline hover:border-brand focus-visible:ring-brand font-ui text-strong flex items-center justify-between gap-3 rounded-xl border p-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
                        >
                          {text}
                          <ChevronRight className="text-subtle h-5 w-5 shrink-0" aria-hidden />
                        </Link>
                      ) : (
                        <p className="border-hairline font-ui text-strong rounded-xl border p-4 text-sm font-medium">
                          {text}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </SurfaceCard>
            )}

            <SurfaceCard title={`Last ${overview.days} days`}>
              <StatGrid>
                <StatCard label="New users" value={formatCount(overview.users.new)} />
                <StatCard label="Users who signed in" value={formatCount(overview.users.active)} />
                <StatCard label="Jobs posted" value={formatCount(overview.jobs.created)} />
                <StatCard label="Jobs completed" value={formatCount(overview.jobs.completed)} />
                <StatCard
                  label="Shopping lists posted"
                  value={formatCount(overview.shopping.created)}
                />
                <StatCard label="Shopping orders" value={formatCount(overview.shopping.orders)} />
                <StatCard label="Order value" value={formatNaira(overview.shopping.orderValue)} />
                <StatCard
                  label="Service charge"
                  value={formatNaira(overview.shopping.serviceCharge)}
                />
              </StatGrid>
              <p className="font-ui text-subtle -mt-2 text-xs">
                Order value and service charge are the quoted totals of orders that weren’t
                cancelled. No payments are taken yet.
              </p>

              <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
                <ActivityBars
                  title="Sign-ups"
                  days={overview.daily.map((day) => ({ date: day.date, count: day.signups }))}
                />
                <ActivityBars
                  title="Jobs posted"
                  days={overview.daily.map((day) => ({ date: day.date, count: day.jobs }))}
                />
                <ActivityBars
                  title="Shopping lists"
                  days={overview.daily.map((day) => ({
                    date: day.date,
                    count: day.shoppingRequests,
                  }))}
                />
              </div>

              <details className="font-ui text-sm">
                <summary className="text-brand focus-visible:ring-brand w-fit cursor-pointer rounded font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none">
                  See the daily numbers
                </summary>
                <div className="mt-3 max-h-80 overflow-auto">
                  <table className="w-full text-left">
                    <thead className="text-subtle bg-surface sticky top-0 text-xs">
                      <tr>
                        <th scope="col" className="py-2 pr-4 font-medium">
                          Day
                        </th>
                        <th scope="col" className="py-2 pr-4 text-right font-medium">
                          Sign-ups
                        </th>
                        <th scope="col" className="py-2 pr-4 text-right font-medium">
                          Jobs
                        </th>
                        <th scope="col" className="py-2 text-right font-medium">
                          Shopping lists
                        </th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {[...overview.daily].reverse().map((day) => (
                        <tr key={day.date} className="border-hairline border-t">
                          <td className="text-body py-2 pr-4">{formatDay(day.date)}</td>
                          <td className="text-strong py-2 pr-4 text-right">{day.signups}</td>
                          <td className="text-strong py-2 pr-4 text-right">{day.jobs}</td>
                          <td className="text-strong py-2 text-right">{day.shoppingRequests}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </SurfaceCard>

            <SurfaceCard title="Is the marketplace working?">
              <DetailGrid>
                <Detail label="Jobs that got a handyman">
                  {formatShare(overview.jobs.hired, overview.jobs.created)}
                </Detail>
                <Detail label="Lists that got an offer">
                  {formatShare(overview.shopping.withOffers, overview.shopping.created)}
                </Detail>
                <Detail label="Customers who came back">
                  {formatShare(overview.customers.repeat, overview.customers.posting)}
                </Detail>
              </DetailGrid>
              <p className="font-ui text-subtle -mt-2 text-xs">
                For jobs and lists posted in this period. A customer came back if they posted more
                than once.
              </p>
            </SurfaceCard>

            <SurfaceCard title="Right now">
              <StatGrid>
                <StatCard label="All users" value={formatCount(overview.users.total)} />
                <StatCard
                  label="Verified handymen"
                  value={formatCount(overview.supply.handymenVerified)}
                />
                <StatCard
                  label="Approved shoppers"
                  value={formatCount(overview.supply.shoppersApproved)}
                />
                <StatCard
                  label="Shoppers online"
                  value={formatCount(overview.supply.shoppersOnline)}
                />
                <StatCard label="Suspended users" value={formatCount(overview.users.suspended)} />
                <StatCard label="On the waitlist" value={formatCount(overview.waitlist.total)} />
              </StatGrid>
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
                <Breakdown
                  title="Users by role"
                  counts={overview.users.byRole}
                  label={accountRoleLabel}
                />
                <Breakdown
                  title="Jobs by status"
                  counts={overview.jobs.byStatus}
                  label={(status) => jobChip(status).label}
                />
                <Breakdown
                  title="Shopping lists by status"
                  counts={overview.shopping.requestsByStatus}
                  label={(status) => shoppingListChip(status).label}
                />
                <Breakdown
                  title="Orders by stage"
                  counts={overview.shopping.ordersByState}
                  label={orderLabel}
                />
              </div>
            </SurfaceCard>
          </>
        )}
      </QueryState>

      {can('verifications.manage') && <VerificationQueue />}
    </div>
  );
}
