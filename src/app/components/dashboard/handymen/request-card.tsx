'use client';

import type { ComponentProps } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import { Request } from '@/types/dashboard';
import { ArrowRight, EyeOff, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { KnownApplicationStatus } from '@/types/handyman';

interface RequestCardProps {
  request: Request;
  tabType: 'new' | 'ongoing' | 'completed';
  onViewDetails?: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  onComplete?: () => void;
  /** Only known once the customer has hired this handyman. */
  customerPhone?: string;
  /** Hides a finished job from the list on this page. */
  onHide?: () => void;
  /**
   * Renders the design's "Cancel Request" pill (Jobs page, node 3440:468):
   * withdraws a pending application, after a confirmation step.
   */
  onCancel?: () => void;
  /**
   * Shown instead of "Complete" while the job is still assigned — the API
   * requires PATCH .../start before .../complete will accept it.
   */
  onStart?: () => void;
  /** Backs out of an assigned job that hasn't started, after a confirmation step. */
  onCancelJob?: () => void;
  /** The handyman marked it done; the customer hasn't confirmed yet. */
  awaitingConfirmation?: boolean;
  /** Current application state for a request in the new tab. */
  applicationStatus?: KnownApplicationStatus;
  /** Disables every pill while a mutation for this card is in flight. */
  isBusy?: boolean;
}

type PillVariant = 'accept' | 'neutral' | 'danger';

const PILL_VARIANTS: Record<PillVariant, string> = {
  accept: 'bg-brand text-white hover:bg-brand-hover',
  neutral: 'bg-surface-muted text-strong hover:bg-surface-muted',
  danger: 'bg-[rgba(255,22,22,0.06)] text-destructive hover:bg-[rgba(255,22,22,0.12)]',
};

const PILL = cn(
  'font-ui flex shrink-0 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors sm:px-6 sm:py-3 sm:text-base',
  'focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none',
  'disabled:cursor-not-allowed disabled:opacity-50'
);

/**
 * Design pill. The mock draws these at 20px text with 40x20 padding, which
 * dwarfs the card on a laptop, so the top step is capped well below that.
 */
function ActionPill({
  variant,
  className,
  ...props
}: ComponentProps<'button'> & { variant: PillVariant }) {
  // Spreads the rest so it can sit inside a dialog trigger (`asChild`).
  return (
    <button
      type="button"
      {...props}
      className={cn(PILL, PILL_VARIANTS[variant], className)}
    />
  );
}

export function RequestCard({
  request,
  tabType,
  onViewDetails,
  onAccept,
  onDecline,
  onComplete,
  customerPhone,
  onHide,
  onCancel,
  onStart,
  onCancelJob,
  awaitingConfirmation,
  isBusy,
  applicationStatus,
}: RequestCardProps) {
  const { user } = request;
  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div className="w-full overflow-hidden rounded-xl border border-hairline bg-surface-subtle p-4 transition-colors hover:border-brand/30 sm:p-5">
      <div className="flex w-full flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Left - user info */}
        <div className="flex min-w-0 items-center gap-[15px]">
          <Avatar
            className={cn(
              'h-14 w-14 shrink-0 border-2 sm:h-16 sm:w-16',
              user.isOnline ? 'border-[#00FF00]' : 'border-hairline'
            )}
          >
            <AvatarImage src={user.avatar} alt={user.name} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>

          <div className="flex min-w-0 flex-col gap-2 lg:gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="font-heading-sans truncate text-base leading-normal font-semibold text-strong sm:text-lg">
                {user.name}
              </h3>
              <p className="font-ui text-xs leading-normal font-medium text-body">
                Service requested:{' '}
                <span className="text-strong">{user.role}</span>
              </p>
            </div>

            <div className="font-ui flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-normal text-body">
              <span>{user.location}</span>
              <span aria-hidden className="h-[3.5px] w-[3.5px] rounded-full bg-subtle" />
              <span>
                {new Date(request.createdAt).toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: '2-digit',
                  year: '2-digit',
                })}
              </span>
              {user.distance && (
                <>
                  <span aria-hidden className="h-[3.5px] w-[3.5px] rounded-full bg-subtle" />
                  <span>{user.distance}km away</span>
                </>
              )}

              {onViewDetails && (
                <button
                  type="button"
                  onClick={onViewDetails}
                  className="ml-2 flex items-center gap-1 text-brand transition-colors hover:text-brand-hover"
                >
                  View details <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right - actions */}
        <div className="flex shrink-0 flex-wrap items-center gap-3 lg:gap-4">
          {applicationStatus === 'PENDING' && (
            <span className="font-ui rounded-full bg-accent-yellow-soft px-4 py-2.5 text-sm font-semibold text-accent-yellow-foreground">
              Waiting for customer approval
            </span>
          )}
          {applicationStatus === 'ACCEPTED' && (
            <span className="font-ui rounded-full bg-brand/10 px-4 py-2.5 text-sm font-semibold text-brand">
              Accepted — in Ongoing
            </span>
          )}
          {applicationStatus === 'REJECTED' && (
            <span className="font-ui rounded-full bg-surface-muted px-4 py-2.5 text-sm font-semibold text-body">
              Customer declined
            </span>
          )}

          {applicationStatus === 'PENDING' && onCancel ? (
            <ConfirmAction
              trigger={
                <ActionPill variant="danger" disabled={isBusy}>
                  Withdraw application
                </ActionPill>
              }
              title="Withdraw your application?"
              description={`${user.name} will no longer see your application, and you can apply again while the job is still open.`}
              confirmLabel="Withdraw"
              cancelLabel="Keep it"
              destructive
              onConfirm={onCancel}
            />
          ) : null}

          {!applicationStatus && tabType === 'new' && (
            <>
              <ActionPill variant="neutral" onClick={onDecline} disabled={isBusy}>
                Decline
              </ActionPill>
              <ActionPill variant="accept" onClick={onAccept} disabled={isBusy}>
                Apply
              </ActionPill>
            </>
          )}

          {!onCancel && tabType === 'ongoing' && (
            <>
              {customerPhone && (
                <a
                  href={`tel:${customerPhone}`}
                  aria-label={`Call ${user.name}`}
                  className={cn(PILL, PILL_VARIANTS.neutral)}
                >
                  <Phone className="h-4 w-4" aria-hidden />
                  Call
                </a>
              )}
              {onCancelJob && (
                <ConfirmAction
                  trigger={
                    <ActionPill variant="danger" disabled={isBusy}>
                      Cancel Job
                    </ActionPill>
                  }
                  title="Back out of this job?"
                  description={`The job reopens and ${user.name} may choose someone else. Let them know why before you cancel. You can apply again while it’s open.`}
                  confirmLabel="Cancel job"
                  cancelLabel="Keep job"
                  destructive
                  onConfirm={onCancelJob}
                />
              )}
              {/* A job has to be started before the API will complete it,
                  and the customer has to confirm it once it's marked done. */}
              {awaitingConfirmation ? (
                <span className="font-ui flex shrink-0 items-center rounded-full bg-accent-yellow-soft px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-accent-yellow-foreground sm:px-6 sm:py-3 sm:text-base">
                  Awaiting customer
                </span>
              ) : onStart ? (
                <ActionPill variant="accept" onClick={onStart} disabled={isBusy}>
                  Start Job
                </ActionPill>
              ) : (
                <ActionPill variant="accept" onClick={onComplete} disabled={isBusy}>
                  Complete
                </ActionPill>
              )}
            </>
          )}

          {!onCancel && tabType === 'completed' && (
            <ActionPill variant="neutral" onClick={onHide} disabled={isBusy}>
              <EyeOff className="h-4 w-4" aria-hidden />
              Hide
            </ActionPill>
          )}
        </div>
      </div>
    </div>
  );
}
