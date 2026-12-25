'use client';

import { useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, Check, ExternalLink, FileText, Loader2, Lock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ProfileHeader } from '@/app/components/dashboard/handymen/profile-header';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import { ReasonDialog } from '@/app/components/dashboard/admin/reason-dialog';
import { useAdminAccess } from '@/app/components/dashboard/admin/admin-access';
import { StatusPill } from '@/app/components/dashboard/admin/status-pill';
import { formatDate } from '@/app/components/dashboard/admin/pending-handyman-row';
import {
  useApproveHandyman,
  useHandymanForReview,
  useRejectHandyman,
  useReviewDocument,
} from '@/hooks/use-admin';
import { isApplicationChangedError } from '@/lib/admin-shoppers';
import type { AdminHandymanDocument } from '@/types/admin';
import type { DocumentType } from '@/types/handyman';

const DOCUMENT_LABELS: Record<DocumentType, string> = {
  GOVERNMENT_ID: 'Government ID',
  SELFIE: 'Selfie',
  PROOF_OF_ADDRESS: 'Proof of address',
};

const STALE_MESSAGE = 'This submission changed since you opened it. Review it again.';
const NO_VERSION_MESSAGE = 'Could not tell which version you reviewed. Reload the page and try again.';

const IMAGE_FILE = /\.(png|jpe?g|webp|gif|avif)(\?|$)/i;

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

interface DocumentRowProps {
  document: AdminHandymanDocument;
  canReview: boolean;
  isBusy: boolean;
  onApprove: () => void;
  /** Called when the reject dialog opens, so the decision binds to the version on screen. */
  onOpenReject: () => void;
  /** The profile version on screen; a reject reason drafted for another version is dropped. */
  version?: string;
  onReject: (reason: string) => Promise<unknown>;
}

function DocumentRow({
  document,
  canReview,
  isBusy,
  onApprove,
  onOpenReject,
  version,
  onReject,
}: DocumentRowProps) {
  const label = DOCUMENT_LABELS[document.type] ?? document.type;
  const isImage = IMAGE_FILE.test(document.fileUrl) || IMAGE_FILE.test(document.fileName ?? '');
  // The document links are signed URLs that open without another admin API
  // call, so they are only offered while the latest role check has succeeded.
  const access = useAdminAccess();

  return (
    <div className="border-hairline flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
      {access.isVerified ? (
        <a
          href={document.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-surface-muted relative flex h-20 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg sm:w-28"
          aria-label={`Open ${label}`}
        >
          {isImage ? (
            <Image
              src={document.fileUrl}
              alt=""
              fill
              unoptimized
              sizes="112px"
              className="object-cover"
            />
          ) : (
            <FileText className="text-subtle h-8 w-8" aria-hidden />
          )}
        </a>
      ) : (
        <div
          className="bg-surface-muted flex h-20 w-full shrink-0 items-center justify-center rounded-lg sm:w-28"
          aria-hidden
        >
          <Lock className="text-subtle h-6 w-6" />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-heading-sans text-strong text-sm font-bold">{label}</p>
          <StatusPill status={document.status} />
        </div>
        {access.isVerified ? (
          <a
            href={document.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-ui text-brand inline-flex min-w-0 items-center gap-1 text-xs hover:underline"
          >
            <span className="truncate">{document.fileName || 'Open file'}</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
          </a>
        ) : access.isError ? (
          <p className="font-ui text-subtle text-xs">
            Couldn&apos;t verify your access.{' '}
            <button
              type="button"
              onClick={access.retry}
              className="text-brand font-semibold hover:underline"
            >
              Retry
            </button>
          </p>
        ) : (
          <p className="font-ui text-subtle text-xs" role="status">
            Re-verifying access…
          </p>
        )}
        {document.status === 'REJECTED' && document.rejectionReason && (
          <p className="font-ui text-destructive text-xs">Reason: {document.rejectionReason}</p>
        )}
      </div>

      {canReview && (
        <div className="flex shrink-0 gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onApprove}
            disabled={isBusy || document.status === 'APPROVED'}
          >
            <Check className="mr-1 h-4 w-4" />
            Approve
          </Button>
          <ReasonDialog
            trigger={
              <Button
                size="sm"
                variant="outline"
                onClick={onOpenReject}
                disabled={isBusy || document.status === 'REJECTED'}
              >
                <X className="mr-1 h-4 w-4" />
                Reject
              </Button>
            }
            title={`Reject ${label.toLowerCase()}`}
            description="The handyman sees this reason and can upload a replacement."
            confirmLabel="Reject document"
            placeholder="e.g. The photo is blurry. Please upload a clear image."
            draftKey={version}
            onConfirm={onReject}
          />
        </div>
      )}
    </div>
  );
}

export default function AdminHandymanReviewPage() {
  const { profileId } = useParams<{ profileId: string }>();
  const router = useRouter();
  const reviewQuery = useHandymanForReview(profileId);
  const approve = useApproveHandyman(profileId);
  const reject = useRejectHandyman(profileId);
  const reviewDocument = useReviewDocument(profileId);

  const profile = reviewQuery.data;
  const documents = profile?.documents ?? [];
  // The API only accepts a decision while the profile is DOCUMENTS_SUBMITTED.
  const canDecide = profile?.verificationStatus === 'DOCUMENTS_SUBMITTED';
  const isDeciding = approve.isPending || reject.isPending;
  // The version the reviewer loaded; the API rejects a decision if the profile changed since.
  const reviewedUpdatedAt = profile?.updatedAt;
  // A background refetch can advance `reviewedUpdatedAt` while a confirm dialog is open. Bind the
  // decision to the version on screen when the dialog opened, so the API's stale check (409) still
  // fires if the submission changed in between.
  const decisionVersion = useRef<string | undefined>(undefined);
  const captureVersion = () => {
    decisionVersion.current = reviewedUpdatedAt;
  };

  /** Changed since it was loaded (or already decided): tell the admin and load the current version. */
  const handleStale = async () => {
    toast.error(STALE_MESSAGE);
    await reviewQuery.refetch();
  };

  /** No captured version means the decision can't be bound to what was reviewed: say so, send nothing. */
  const refuseWithoutVersion = () => {
    toast.error(NO_VERSION_MESSAGE);
    return new Error(NO_VERSION_MESSAGE);
  };

  const handleApprove = async () => {
    const version = decisionVersion.current;
    if (!version) {
      refuseWithoutVersion();
      return;
    }
    try {
      await approve.mutateAsync({ reviewedUpdatedAt: version });
      toast.success('Handyman approved. They have been notified by email.');
      router.push('/admin/verifications');
    } catch (error) {
      if (isApplicationChangedError(error)) await handleStale();
      else toast.error(errorMessage(error, 'Could not approve this handyman.'));
    }
  };

  const handleReject = async (reason: string) => {
    const version = decisionVersion.current;
    // Thrown so the dialog stays open instead of closing as if the rejection went through.
    if (!version) throw refuseWithoutVersion();
    try {
      await reject.mutateAsync({ reason, reviewedUpdatedAt: version });
      toast.success('Handyman rejected. They can fix the issues and resubmit.');
      router.push('/admin/verifications');
    } catch (error) {
      if (isApplicationChangedError(error)) {
        // The reason was written for a version that is gone: close the dialog so the admin re-reads.
        await handleStale();
        return;
      }
      toast.error(errorMessage(error, 'Could not reject this handyman.'));
      throw error;
    }
  };

  const handleDocument = async (
    documentId: string,
    status: 'APPROVED' | 'REJECTED',
    rejectionReason?: string
  ) => {
    const version = decisionVersion.current;
    if (!version) throw refuseWithoutVersion();
    try {
      await reviewDocument.mutateAsync({
        documentId,
        status,
        rejectionReason,
        reviewedUpdatedAt: version,
      });
      toast.success(status === 'APPROVED' ? 'Document approved.' : 'Document rejected.');
    } catch (error) {
      if (isApplicationChangedError(error)) {
        await handleStale();
        return;
      }
      toast.error(errorMessage(error, 'Could not update this document.'));
      throw error;
    }
  };

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <Link
        href="/admin/verifications"
        className="font-ui text-subtle hover:text-brand flex w-fit items-center text-sm font-medium transition-colors"
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        Back to queue
      </Link>

      <QueryState
        isLoading={reviewQuery.isLoading}
        isError={reviewQuery.isError}
        error={reviewQuery.error}
        onRetry={() => reviewQuery.refetch()}
        skeletonRows={2}
        skeletonHeight="h-[220px]"
      >
        {profile && (
          <>
            <SurfaceCard title="Handyman details">
              <ProfileHeader
                name={profile.user?.username}
                subtitle={profile.user?.email}
                avatarUrl={profile.user?.avatar}
                action={<StatusPill status={profile.verificationStatus} />}
              />

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Detail label="Phone" value={profile.user?.phone || '—'} />
                <Detail label="Location" value={profile.location || '—'} />
                <Detail
                  label="Hourly rate"
                  value={profile.hourlyRate ? `₦${profile.hourlyRate.toLocaleString()}` : '—'}
                />
                <Detail
                  label="Experience"
                  value={
                    profile.yearsOfExperience != null ? `${profile.yearsOfExperience} years` : '—'
                  }
                />
                <Detail label="Joined" value={formatDate(profile.createdAt)} />
              </div>

              <div className="flex flex-col gap-2">
                <p className="font-ui text-subtle text-xs font-semibold tracking-wider uppercase">
                  Bio
                </p>
                <p className="font-ui text-body text-sm leading-relaxed whitespace-pre-wrap">
                  {profile.bio || <span className="text-subtle italic">No bio provided.</span>}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <p className="font-ui text-subtle text-xs font-semibold tracking-wider uppercase">
                  Service categories
                </p>
                <div className="flex flex-wrap gap-2">
                  {profile.categories?.length ? (
                    profile.categories.map((category) => (
                      <span
                        key={category.id}
                        className="border-brand/20 bg-brand/10 text-brand rounded-full border px-3 py-1 text-xs font-semibold"
                      >
                        {category.name}
                      </span>
                    ))
                  ) : (
                    <span className="font-ui text-subtle text-sm italic">None selected</span>
                  )}
                </div>
              </div>

              {profile.verificationStatus === 'REJECTED' && profile.rejectionReason && (
                <p className="font-ui text-destructive text-sm">
                  Previously rejected: {profile.rejectionReason}
                </p>
              )}
            </SurfaceCard>

            <SurfaceCard title="Documents">
              {documents.length === 0 ? (
                <p className="font-ui text-subtle py-2 text-sm">
                  This handyman has not uploaded any documents.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {documents.map((document) => (
                    <DocumentRow
                      key={document.id}
                      document={document}
                      canReview={canDecide && Boolean(reviewedUpdatedAt)}
                      isBusy={reviewDocument.isPending || isDeciding}
                      onApprove={() => {
                        captureVersion();
                        void handleDocument(document.id, 'APPROVED').catch(() => {});
                      }}
                      onOpenReject={captureVersion}
                      version={reviewedUpdatedAt}
                      onReject={(reason) => handleDocument(document.id, 'REJECTED', reason)}
                    />
                  ))}
                </div>
              )}
            </SurfaceCard>

            <SurfaceCard title="Decision">
              {canDecide ? (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-ui text-body text-sm">
                    Approving lets this handyman browse and apply for jobs. Both outcomes email
                    them.
                  </p>
                  <div className="flex shrink-0 gap-3">
                    <ReasonDialog
                      trigger={
                        <Button
                          variant="outline"
                          onClick={captureVersion}
                          disabled={isDeciding || reviewDocument.isPending || !reviewedUpdatedAt}
                        >
                          Reject
                        </Button>
                      }
                      title="Reject verification"
                      description="Tell the handyman what to fix. They can update their documents and resubmit."
                      confirmLabel="Reject handyman"
                      placeholder="e.g. Your ID has expired. Please upload a valid government ID."
                      draftKey={reviewedUpdatedAt}
                      onConfirm={handleReject}
                    />
                    <ConfirmAction
                      trigger={
                        <Button
                          className="bg-brand hover:bg-brand-hover text-white"
                          onClick={captureVersion}
                          disabled={isDeciding || reviewDocument.isPending || !reviewedUpdatedAt}
                        >
                          {approve.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Approve handyman
                        </Button>
                      }
                      title="Approve this handyman?"
                      description="They will be marked as verified and can start applying for jobs."
                      confirmLabel="Approve"
                      onConfirm={() => void handleApprove()}
                    />
                  </div>
                </div>
              ) : (
                <p className="font-ui text-body text-sm">
                  This profile is not awaiting review, so it can&apos;t be approved or rejected
                  right now.
                </p>
              )}
            </SurfaceCard>
          </>
        )}
      </QueryState>
    </div>
  );
}
