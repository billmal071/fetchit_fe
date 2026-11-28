'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ProfileHeader } from '@/app/components/dashboard/handymen/profile-header';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import { ReasonDialog } from '@/app/components/dashboard/admin/reason-dialog';
import { StatusPill } from '@/app/components/dashboard/admin/status-pill';
import { formatDate } from '@/app/components/dashboard/admin/pending-handyman-row';
import { useApproveShopper, useRejectShopper, useShopperApplication } from '@/hooks/use-admin';
import {
  MAX_REJECT_REASON_LENGTH,
  decisionVersion,
  formatAvailability,
  formatLocation,
  isApplicationChangedError,
} from '@/lib/admin-shoppers';

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="font-ui text-subtle text-xs font-semibold tracking-wider uppercase">{label}</p>
      <p className="font-ui text-strong truncate text-sm font-medium">{value}</p>
    </div>
  );
}

function Chips({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0)
    return <span className="font-ui text-subtle text-sm italic">{empty}</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span
          key={item}
          className="border-brand/20 bg-brand/10 text-brand rounded-full border px-3 py-1 text-xs font-semibold"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-ui text-subtle text-xs font-semibold tracking-wider uppercase">{title}</p>
      {children}
    </div>
  );
}

export default function AdminShopperReviewPage() {
  const { profileId } = useParams<{ profileId: string }>();
  const router = useRouter();
  const query = useShopperApplication(profileId);
  const approve = useApproveShopper(profileId);
  const reject = useRejectShopper(profileId);

  const application = query.data;
  // The version the reviewer loaded; the API rejects the decision if it has changed since.
  const loadedVersion = decisionVersion(application);
  const canDecide = loadedVersion !== null;
  const isDeciding = approve.isPending || reject.isPending;
  const availability = formatAvailability(application?.availability);

  /** Resubmitted since it was loaded, or already decided by another admin: show the server's message and load the current version. */
  const handleStale = async (error: unknown) => {
    toast.error(errorMessage(error, 'This application changed since you opened it.'));
    await query.refetch();
  };

  const handleApprove = async () => {
    if (!loadedVersion) return;
    try {
      await approve.mutateAsync({ submittedAt: loadedVersion });
      toast.success('Shopper approved. They can now go online.');
      router.push('/admin/shoppers');
    } catch (error) {
      if (isApplicationChangedError(error)) await handleStale(error);
      else toast.error(errorMessage(error, 'Could not approve this shopper.'));
    }
  };

  const handleReject = async (reason: string) => {
    if (!loadedVersion) return;
    try {
      await reject.mutateAsync({ reason, submittedAt: loadedVersion });
      toast.success('Sent back to the shopper. They can update and resubmit.');
      router.push('/admin/shoppers');
    } catch (error) {
      if (isApplicationChangedError(error)) {
        // The reason was written for a version that is gone: close the dialog (resolve) so the
        // reviewer re-reads the refreshed application instead of resending it blindly.
        await handleStale(error);
        return;
      }
      toast.error(errorMessage(error, 'Could not send this application back.'));
      throw error;
    }
  };

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <Link
        href="/admin/shoppers"
        className="font-ui text-subtle hover:text-brand flex w-fit items-center text-sm font-medium transition-colors"
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        Back to applications
      </Link>

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        skeletonRows={2}
        skeletonHeight="h-[220px]"
      >
        {application && (
          <>
            <SurfaceCard title="Applicant">
              <ProfileHeader
                name={application.displayName || application.user?.username}
                subtitle={application.user?.email}
                avatarUrl={application.avatarUrl}
                action={<StatusPill status={application.accountState} />}
              />
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Detail label="Username" value={application.user?.username || '—'} />
                <Detail label="Phone" value={application.user?.phone || '—'} />
                <Detail
                  label="Experience"
                  value={
                    application.yearsOfExperience != null
                      ? `${application.yearsOfExperience} years`
                      : '—'
                  }
                />
                <Detail label="Submitted" value={formatDate(application.submittedAt)} />
                <Detail label="Last reviewed" value={formatDate(application.reviewedAt)} />
                <Detail
                  label="Payout account"
                  value={application.payoutAccountVerified ? 'Verified' : 'Not verified'}
                />
              </div>
              <Section title="Bio">
                <p className="font-ui text-body text-sm leading-relaxed whitespace-pre-wrap">
                  {application.bio || <span className="text-subtle italic">No bio provided.</span>}
                </p>
              </Section>
              {application.rejectionReason && (
                <p className="font-ui text-destructive text-sm">
                  Previous feedback: {application.rejectionReason}
                </p>
              )}
            </SurfaceCard>

            <SurfaceCard title="Shopping profile">
              <Section title="Categories">
                <Chips
                  items={(application.categories ?? []).map((c) => c.name)}
                  empty="None selected"
                />
              </Section>
              <Section title="Markets">
                <Chips
                  items={(application.locations ?? []).map(formatLocation)}
                  empty="None selected"
                />
              </Section>
              <Section title="Extra services">
                <Chips
                  items={(application.services ?? []).map((s) => s.name)}
                  empty="None selected"
                />
              </Section>
              <Section title="Availability">
                {availability.length === 0 ? (
                  <span className="font-ui text-subtle text-sm italic">No availability set</span>
                ) : (
                  <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {availability.map((slot) => (
                      <li
                        key={slot.weekday}
                        className="border-hairline font-ui flex justify-between rounded-lg border px-3 py-2 text-sm"
                      >
                        <span className="text-strong font-medium">{slot.day}</span>
                        <span className="text-body">{slot.hours}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </SurfaceCard>

            <SurfaceCard title="Decision">
              {canDecide ? (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-ui text-body text-sm">
                    Approving lets this shopper go online and see the request feed. Sending it back
                    lets them update and resubmit.
                  </p>
                  <div className="flex shrink-0 gap-3">
                    <ReasonDialog
                      trigger={
                        <Button variant="outline" disabled={isDeciding}>
                          Reject
                        </Button>
                      }
                      title="Send application back"
                      description="Tell the shopper what to fix. They see this reason and can resubmit."
                      confirmLabel="Send back"
                      placeholder="e.g. Please add at least one market you know well."
                      maxLength={MAX_REJECT_REASON_LENGTH}
                      onConfirm={handleReject}
                    />
                    <ConfirmAction
                      trigger={
                        <Button
                          className="bg-brand hover:bg-brand-hover text-white"
                          disabled={isDeciding}
                        >
                          {approve.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Approve shopper
                        </Button>
                      }
                      title="Approve this shopper?"
                      description="They will be able to go online and see incoming requests."
                      confirmLabel="Approve"
                      onConfirm={() => void handleApprove()}
                    />
                  </div>
                </div>
              ) : (
                <p className="font-ui text-body text-sm">
                  {application.accountState === 'VERIFICATION_PENDING'
                    ? "This application has no submission date, so it can't be approved or rejected."
                    : "This application is not awaiting review, so it can't be approved or rejected right now."}
                </p>
              )}
            </SurfaceCard>
          </>
        )}
      </QueryState>
    </div>
  );
}
