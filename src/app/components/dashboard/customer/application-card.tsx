'use client';

import { BadgeCheck, Briefcase } from 'lucide-react';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import {
  applicationStatusLabel,
  applicationStatusTone,
  formatDate,
  formatNaira,
} from '@/lib/customer-adapters';
import type { CustomerApplication } from '@/types/customer';

interface ApplicationCardProps {
  application: CustomerApplication;
  /** True while the request is OPEN and this application is still PENDING. */
  canDecide: boolean;
  isBusy?: boolean;
  onAccept: () => void;
  onReject: () => void;
}

/**
 * One handyman's application. Contact details are deliberately not shown here,
 * even though the API currently returns them: the customer gets the phone
 * number of the handyman they hire, not of everyone who applied.
 */
export function ApplicationCard({
  application,
  canDecide,
  isBusy,
  onAccept,
  onReject,
}: ApplicationCardProps) {
  const profile = application.handymanProfile;
  const name = profile?.user?.username ?? 'Handyman';
  const initial = name.charAt(0).toUpperCase();
  const isVerified = profile?.verificationStatus === 'VERIFIED';

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-hairline bg-surface-subtle p-4 sm:p-5">
      <div className="flex items-start gap-3">
        {profile?.user?.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatars come from arbitrary storage hosts
          <img
            src={profile.user.avatar}
            alt={`${name}'s profile photo`}
            className="h-11 w-11 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="font-heading flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand/10 text-base font-bold text-brand"
          >
            {initial}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="font-heading-sans wrap-anywhere text-sm font-semibold text-strong sm:text-base">
              {name}
            </p>
            {isVerified && (
              <span className="font-ui inline-flex items-center gap-1 text-[11px] font-medium text-green-600 dark:text-green-400">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                ID verified
              </span>
            )}
            <StateChip
              label={applicationStatusLabel(application.status)}
              tone={applicationStatusTone(application.status)}
            />
          </div>
          <div className="font-ui mt-1 flex flex-wrap wrap-anywhere gap-x-4 gap-y-1 text-[11px] text-body">
            {typeof profile?.yearsOfExperience === 'number' && profile.yearsOfExperience > 0 && (
              <span className="inline-flex items-center gap-1">
                <Briefcase className="h-3 w-3" aria-hidden />
                {profile.yearsOfExperience} {profile.yearsOfExperience === 1 ? 'year' : 'years'} experience
              </span>
            )}
            {typeof profile?.hourlyRate === 'number' && (
              <span>Usual rate: {formatNaira(profile.hourlyRate)}</span>
            )}
            {profile?.location && <span>{profile.location}</span>}
            {application.createdAt && <span>Applied {formatDate(application.createdAt)}</span>}
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p className="font-ui text-[11px] font-medium text-subtle">Quote</p>
          <p className="font-heading-sans text-sm font-semibold text-strong sm:text-base">
            {formatNaira(application.proposedRate)}
          </p>
        </div>
      </div>

      {application.coverMessage && (
        <p className="font-ui text-sm leading-relaxed whitespace-pre-line text-body">
          {application.coverMessage}
        </p>
      )}

      {profile?.bio && !application.coverMessage && (
        <p className="font-ui text-sm leading-relaxed text-body">{profile.bio}</p>
      )}

      {canDecide && (
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <ConfirmAction
            trigger={
              <button
                type="button"
                disabled={isBusy}
                className="font-ui h-10 rounded-full border border-hairline px-5 text-sm font-semibold text-strong transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-60"
              >
                Decline
              </button>
            }
            title={`Decline ${name}?`}
            description="Their application will be marked as declined. You can’t undo this."
            confirmLabel="Decline"
            onConfirm={onReject}
          />
          <ConfirmAction
            trigger={
              <button
                type="button"
                disabled={isBusy}
                className="font-ui min-h-10 wrap-anywhere rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
              >
                Hire {name}
              </button>
            }
            title={`Hire ${name}?`}
            description={`${name} will be assigned to this job and the other applicants will be declined. You’ll get their phone number to arrange the visit, and you pay them directly.`}
            confirmLabel="Hire"
            onConfirm={onAccept}
          />
        </div>
      )}
    </article>
  );
}
