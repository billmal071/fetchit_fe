'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ProfileHeader } from '@/app/components/dashboard/handymen/profile-header';
import { StatCard, StatGrid } from '@/app/components/dashboard/handymen/stat-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import { FIELD } from '@/app/components/dashboard/customer/form-field';
import { AuditList } from '@/app/components/dashboard/admin/audit-list';
import { Detail, DetailGrid } from '@/app/components/dashboard/admin/list-controls';
import { ADMIN_LINK, BackLink } from '@/app/components/dashboard/admin/person-card';
import { ReasonDialog } from '@/app/components/dashboard/admin/reason-dialog';
import { StatusPill } from '@/app/components/dashboard/admin/status-pill';
import {
  useAdminAccess,
  useAdminUser,
  useAuditLogs,
  useChangeUserRole,
  useCloseUser,
  useReactivateUser,
  useRestoreUser,
  useSuspendUser,
} from '@/hooks/use-admin-console';
import {
  ACCOUNT_ROLE_LABELS,
  accountChip,
  accountRoleLabel,
  adminRoleLabel,
  formatCount,
  formatDateTime,
  plural,
} from '@/lib/admin-console';
import { cn } from '@/lib/utils';
import type { AccountRole, AdminUserDetail } from '@/types/admin-console';

const MAX_REASON = 500;

function Action({
  title,
  children,
  control,
}: {
  title: string;
  children: React.ReactNode;
  control: React.ReactNode;
}) {
  return (
    <div className="border-hairline flex flex-col gap-4 border-b pb-5 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="font-ui text-strong text-sm font-semibold">{title}</h3>
        <p className="font-ui text-body text-sm">{children}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">{control}</div>
    </div>
  );
}

function RoleAction({ user }: { user: AdminUserDetail }) {
  const changeRole = useChangeUserRole(user.id);
  const [choice, setChoice] = useState<AccountRole>(user.role);
  const blocked = user.openWork > 0;

  return (
    <Action
      title="Role"
      control={
        <>
          <div className="w-44">
            <select
              aria-label="New role"
              value={choice}
              disabled={blocked}
              onChange={(event) => setChoice(event.target.value as AccountRole)}
              className={cn(FIELD, 'disabled:opacity-60')}
            >
              {(['CUSTOMER', 'HANDYMAN', 'PERSONAL_SHOPPER'] as const).map((role) => (
                <option key={role} value={role}>
                  {ACCOUNT_ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>
          <ConfirmAction
            trigger={
              <Button
                variant="outline"
                disabled={blocked || choice === user.role || changeRole.isPending}
              >
                Change role
              </Button>
            }
            title={`Make ${user.username} a ${accountRoleLabel(choice).toLowerCase()}?`}
            description="They will see that dashboard the next time they open Fetchit. Anything they did in their old role is kept."
            confirmLabel="Change role"
            isPending={changeRole.isPending}
            onConfirm={() => changeRole.mutate(choice)}
          />
        </>
      }
    >
      {blocked
        ? `They still have work in progress (${user.openWork}), so their role can’t change yet.`
        : 'Switches which side of Fetchit they use. New handymen and shoppers still have to be verified.'}
    </Action>
  );
}

function AccountActions({ user }: { user: AdminUserDetail }) {
  const suspend = useSuspendUser(user.id);
  const reactivate = useReactivateUser(user.id);
  const close = useCloseUser(user.id);
  const restore = useRestoreUser(user.id);

  if (user.deletedAt) {
    return (
      <Action
        title="This account is closed"
        control={
          <ConfirmAction
            trigger={
              <Button variant="outline" disabled={restore.isPending}>
                Reopen account
              </Button>
            }
            title={`Reopen ${user.username}’s account?`}
            description="They can sign in again and find everything as it was."
            confirmLabel="Reopen"
            isPending={restore.isPending}
            onConfirm={() => restore.mutate()}
          />
        }
      >
        Closed on {formatDateTime(user.deletedAt)}. Their records are kept.
      </Action>
    );
  }

  const stopped = user.status === 'SUSPENDED' || user.status === 'INACTIVE';
  return (
    <>
      {/* Remounts after a change so the picker starts from the new role. */}
      <RoleAction key={user.role} user={user} />
      {stopped ? (
        <Action
          title="Lift the suspension"
          control={
            <ConfirmAction
              trigger={
                <Button variant="outline" disabled={reactivate.isPending}>
                  Reactivate
                </Button>
              }
              title={`Let ${user.username} back in?`}
              description="They can sign in and use Fetchit again."
              confirmLabel="Reactivate"
              isPending={reactivate.isPending}
              onConfirm={() => reactivate.mutate()}
            />
          }
        >
          They can’t sign in at the moment.
        </Action>
      ) : (
        <Action
          title="Suspend"
          control={
            <ReasonDialog
              trigger={<Button variant="outline">Suspend</Button>}
              title={`Suspend ${user.username}?`}
              description="They are signed out everywhere and can’t sign in. The reason is kept in the activity log; they don’t see it."
              confirmLabel="Suspend"
              placeholder="e.g. Reported by two customers for not turning up."
              maxLength={MAX_REASON}
              onConfirm={(reason) => suspend.mutateAsync(reason)}
            />
          }
        >
          Signs them out and stops them signing in.
          {user.openWork > 0 &&
            ` Their work in progress (${user.openWork}) stays open, so check it too.`}
        </Action>
      )}
      <Action
        title="Close account"
        control={
          <ReasonDialog
            trigger={
              <Button variant="outline" disabled={user.openWork > 0}>
                Close account
              </Button>
            }
            title={`Close ${user.username}’s account?`}
            description="They can’t sign in and no longer show up in lists. You can reopen it later."
            confirmLabel="Close account"
            placeholder="e.g. They asked us to close it."
            maxLength={MAX_REASON}
            onConfirm={(reason) => close.mutateAsync(reason)}
          />
        }
      >
        {user.openWork > 0
          ? `They still have work in progress (${user.openWork}), so the account can’t be closed yet.`
          : 'For someone who is leaving Fetchit.'}
      </Action>
    </>
  );
}

function UserActivity({ userId }: { userId: string }) {
  const query = useAuditLogs({ q: userId, actor: 'ADMIN', limit: 10 });
  const entries = query.data?.data ?? [];
  return (
    <SurfaceCard title="Admin activity on this account">
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        skeletonRows={2}
        skeletonHeight="h-[56px]"
      >
        {entries.length > 0 ? (
          <AuditList entries={entries} linkToSubject={false} />
        ) : (
          <p className="font-ui text-subtle text-sm">No admin has changed this account.</p>
        )}
      </QueryState>
    </SurfaceCard>
  );
}

export default function AdminUserPage() {
  const { userId } = useParams<{ userId: string }>();
  const query = useAdminUser(userId);
  const { can } = useAdminAccess();
  const user = query.data;
  const chip = user && accountChip(user);
  const { handymanProfile: handyman, shopperProfile: shopper } = user ?? {};

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <BackLink href="/admin/users">Back to users</BackLink>

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        skeletonRows={2}
        skeletonHeight="h-[220px]"
      >
        {user && chip && (
          <>
            <SurfaceCard title="Account">
              <ProfileHeader
                name={user.username}
                subtitle={user.email}
                avatarUrl={user.avatar ?? undefined}
                action={<StateChip label={chip.label} tone={chip.tone} />}
              />
              <DetailGrid>
                <Detail label="Role">{accountRoleLabel(user.role)}</Detail>
                <Detail label="Phone">{user.phone || '—'}</Detail>
                <Detail label="Signs in with">
                  {user.provider === 'GOOGLE' ? 'Google' : 'Email and password'}
                </Detail>
                <Detail label="Email verified">{user.emailVerified ? 'Yes' : 'No'}</Detail>
                <Detail label="Joined">{formatDateTime(user.createdAt)}</Detail>
                <Detail label="Last signed in">
                  {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Never'}
                </Detail>
              </DetailGrid>
            </SurfaceCard>

            <SurfaceCard title="What they’ve done">
              <StatGrid>
                <StatCard
                  label="Jobs posted"
                  value={formatCount(user._count.customerServiceRequests)}
                />
                <StatCard
                  label="Shopping lists"
                  value={formatCount(user._count.shoppingRequests)}
                />
                <StatCard
                  label="Orders placed"
                  value={formatCount(user._count.shopperOrdersAsCustomer)}
                />
                <StatCard label="In progress now" value={formatCount(user.openWork)} />
              </StatGrid>

              {handyman && (
                <div className="border-hairline flex flex-col gap-3 rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-ui text-strong text-sm font-semibold">Handyman profile</h3>
                    <StatusPill status={handyman.verificationStatus} />
                  </div>
                  <p className="font-ui text-body text-sm">
                    {[
                      handyman.location,
                      `hired for ${plural(handyman._count.assignedRequests, ['job', 'jobs'])}`,
                      `applied ${plural(handyman._count.applications, ['time', 'times'])}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {can('verifications.manage') && (
                    <Link
                      href={`/admin/verifications/${handyman.id}`}
                      className={cn(ADMIN_LINK, 'w-fit text-sm')}
                    >
                      Open their documents
                    </Link>
                  )}
                </div>
              )}

              {shopper && (
                <div className="border-hairline flex flex-col gap-3 rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-ui text-strong text-sm font-semibold">Shopper profile</h3>
                    <StatusPill status={shopper.accountState} />
                  </div>
                  <p className="font-ui text-body text-sm">
                    {[
                      shopper.displayName,
                      shopper.isOnline ? 'online now' : 'offline',
                      plural(shopper._count.offers, ['offer made', 'offers made']),
                      plural(shopper._count.orders, ['order', 'orders']),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {can('verifications.manage') && (
                    <Link
                      href={`/admin/shoppers/${shopper.id}`}
                      className={cn(ADMIN_LINK, 'w-fit text-sm')}
                    >
                      Open their application
                    </Link>
                  )}
                </div>
              )}

              {can('operations.view') && (
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  <Link href={`/admin/jobs?user=${user.id}`} className={ADMIN_LINK}>
                    See their jobs
                  </Link>
                  <Link href={`/admin/shopping?user=${user.id}`} className={ADMIN_LINK}>
                    See their shopping orders
                  </Link>
                  <Link href={`/admin/shopping/lists?user=${user.id}`} className={ADMIN_LINK}>
                    See their shopping lists
                  </Link>
                </div>
              )}
            </SurfaceCard>

            {user.role === 'ADMIN' ? (
              <SurfaceCard title="Admin access">
                <p className="font-ui text-body text-sm">
                  This is an admin account ({adminRoleLabel(user.adminRole)}).{' '}
                  {can('team.manage') ? (
                    <Link href="/admin/team" className={ADMIN_LINK}>
                      Manage it on the admin team page
                    </Link>
                  ) : (
                    'Only a super admin can change it.'
                  )}
                </p>
              </SurfaceCard>
            ) : (
              can('users.manage') && (
                <SurfaceCard title="Manage account">
                  <AccountActions user={user} />
                </SurfaceCard>
              )
            )}

            {can('audit.view') && <UserActivity userId={user.id} />}
          </>
        )}
      </QueryState>
    </div>
  );
}
