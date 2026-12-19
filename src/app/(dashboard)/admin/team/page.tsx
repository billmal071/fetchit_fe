'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { Check, Loader2, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import { Field, FIELD } from '@/app/components/dashboard/customer/form-field';
import {
  useAddTeamMember,
  useAdminAccess,
  useAdminTeam,
  useChangeTeamRole,
  useRemoveTeamMember,
} from '@/hooks/use-admin-console';
import { PERMISSION_LABELS, adminRoleLabel, formatDateTime } from '@/lib/admin-console';
import { cn } from '@/lib/utils';
import { loginSchema } from '@/lib/validations/auth';
import type {
  AdminPermission,
  AdminRole,
  AdminRoleInfo,
  AdminTeamMember,
} from '@/types/admin-console';

const AVATAR_FALLBACK = '/images/settings/avatar-default.png';
const emailSchema = loginSchema.shape.email;

function MemberRow({
  member,
  roles,
  isSelf,
}: {
  member: AdminTeamMember;
  roles: AdminRoleInfo[];
  isSelf: boolean;
}) {
  const changeRole = useChangeTeamRole(member.id);
  const remove = useRemoveTeamMember(member.id);
  const [choice, setChoice] = useState<AdminRole | ''>(member.adminRole ?? '');
  const busy = changeRole.isPending || remove.isPending;

  return (
    <li className="border-hairline flex flex-col gap-4 rounded-xl border p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <Image
          src={member.avatar || AVATAR_FALLBACK}
          alt=""
          width={44}
          height={44}
          unoptimized={Boolean(member.avatar)}
          className="bg-surface-muted h-11 w-11 shrink-0 rounded-full object-cover"
        />
        <div className="min-w-0">
          <p className="font-heading-sans text-strong truncate text-sm font-bold sm:text-base">
            {member.username}
            {isSelf && <span className="text-subtle font-normal"> (you)</span>}
          </p>
          <p className="font-ui text-subtle truncate text-xs">{member.email}</p>
          <p className="font-ui text-subtle text-xs">
            Last signed in: {member.lastLoginAt ? formatDateTime(member.lastLoginAt) : 'never'}
          </p>
        </div>
      </div>

      {isSelf ? (
        <p className="font-ui text-body text-sm lg:text-right">
          {adminRoleLabel(member.adminRole)}. Another super admin has to change this.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-44">
            <select
              aria-label={`Admin role of ${member.username}`}
              value={choice}
              disabled={busy}
              onChange={(event) => setChoice(event.target.value as AdminRole)}
              className={FIELD}
            >
              {!member.adminRole && <option value="">No admin role</option>}
              {roles.map(({ role, label }) => (
                <option key={role} value={role}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <ConfirmAction
            trigger={
              <Button variant="outline" disabled={busy || !choice || choice === member.adminRole}>
                Change role
              </Button>
            }
            title={`Make ${member.username} ${choice === 'OPERATIONS' || choice === 'SUPPORT' ? `part of ${adminRoleLabel(choice)}` : `a ${adminRoleLabel(choice || null).toLowerCase()}`}?`}
            description={roles.find(({ role }) => role === choice)?.description ?? ''}
            confirmLabel="Change role"
            isPending={busy}
            onConfirm={() => choice && changeRole.mutate(choice)}
          />
          <ConfirmAction
            trigger={
              <Button variant="outline" disabled={busy}>
                Remove
              </Button>
            }
            title={`Remove ${member.username} from the admin team?`}
            description="They are signed out and their account goes back to being a customer’s. You can add them again later."
            confirmLabel="Remove"
            isPending={busy}
            destructive
            onConfirm={() => remove.mutate()}
          />
        </div>
      )}
    </li>
  );
}

function AddMember({ roles }: { roles: AdminRoleInfo[] }) {
  const add = useAddTeamMember();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('SUPPORT');
  const [error, setError] = useState<string>();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!emailSchema.safeParse(trimmed).success) {
      setError('Enter the email of their Fetchit account');
      return;
    }
    setError(undefined);
    add.mutate({ email: trimmed, adminRole: role }, { onSuccess: () => setEmail('') });
  };

  return (
    <SurfaceCard title="Add an admin">
      <p className="font-ui text-body -mt-2 text-sm">
        They need a Fetchit account with a verified email first. Use one kept for admin work: it
        stops being a customer account, and handyman and shopper accounts can’t be used.
      </p>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-4 sm:flex-row sm:items-start"
      >
        <div className="min-w-0 flex-1">
          <Field label="Email" htmlFor="admin-email" error={error}>
            <input
              id="admin-email"
              type="email"
              value={email}
              maxLength={255}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'admin-email-error' : undefined}
              className={FIELD}
            />
          </Field>
        </div>
        <Field label="Admin role" htmlFor="admin-role">
          <select
            id="admin-role"
            value={role}
            onChange={(event) => setRole(event.target.value as AdminRole)}
            className={cn(FIELD, 'sm:w-48')}
          >
            {roles.map(({ role: value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <button
          type="submit"
          disabled={add.isPending}
          className="font-ui bg-brand hover:bg-brand-hover focus-visible:ring-brand inline-flex h-11 shrink-0 items-center justify-center rounded-full px-6 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60 sm:mt-[22px]"
        >
          {add.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Add admin
        </button>
      </form>
    </SurfaceCard>
  );
}

function RolesTable({ roles }: { roles: AdminRoleInfo[] }) {
  return (
    <SurfaceCard title="What each role can do">
      <dl className="font-ui flex flex-col gap-2 text-sm">
        {roles.map(({ role, label, description }) => (
          <div key={role}>
            <dt className="text-strong inline font-semibold">{label}: </dt>
            <dd className="text-body inline">{description}</dd>
          </div>
        ))}
      </dl>
      <div className="overflow-x-auto">
        <table className="font-ui w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-subtle text-xs">
              <th scope="col" className="py-2 pr-4 text-left font-medium">
                Can
              </th>
              {roles.map(({ role, label }) => (
                <th key={role} scope="col" className="px-2 py-2 text-center font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(Object.entries(PERMISSION_LABELS) as Array<[AdminPermission, string]>).map(
              ([permission, label]) => (
                <tr key={permission} className="border-hairline border-t">
                  <th scope="row" className="text-body py-2.5 pr-4 text-left font-normal">
                    {label}
                  </th>
                  {roles.map(({ role, permissions }) => (
                    <td key={role} className="px-2 py-2.5">
                      {permissions.includes(permission) ? (
                        <Check className="text-brand mx-auto h-4 w-4" aria-label="Yes" />
                      ) : (
                        <Minus className="text-subtle mx-auto h-4 w-4 opacity-50" aria-label="No" />
                      )}
                    </td>
                  ))}
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
    </SurfaceCard>
  );
}

export default function AdminTeamPage() {
  const query = useAdminTeam();
  const { access } = useAdminAccess();
  const { members = [], roles = [] } = query.data ?? {};

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <SurfaceCard title="Admin team">
        <QueryState
          isLoading={query.isLoading}
          isError={query.isError}
          error={query.error}
          onRetry={() => query.refetch()}
          skeletonRows={3}
          skeletonHeight="h-[84px]"
        >
          <ul className="flex flex-col gap-3">
            {members.map((member) => (
              <MemberRow
                // Remounts after a change so the picker starts from the new role.
                key={`${member.id}-${member.adminRole}`}
                member={member}
                roles={roles}
                isSelf={member.id === access?.id}
              />
            ))}
          </ul>
        </QueryState>
      </SurfaceCard>
      {roles.length > 0 && (
        <>
          <AddMember roles={roles} />
          <RolesTable roles={roles} />
        </>
      )}
    </div>
  );
}
