import { cn } from '@/lib/utils';
import type { DocumentStatus, VerificationStatus } from '@/types/handyman';

const TONES: Record<string, { label: string; className: string }> = {
  PENDING: { label: 'Pending', className: 'bg-amber-100 text-amber-800' },
  DOCUMENTS_SUBMITTED: { label: 'Awaiting review', className: 'bg-amber-100 text-amber-800' },
  APPROVED: { label: 'Approved', className: 'bg-emerald-100 text-emerald-800' },
  VERIFIED: { label: 'Verified', className: 'bg-emerald-100 text-emerald-800' },
  VERIFICATION_PENDING: { label: 'Awaiting review', className: 'bg-amber-100 text-amber-800' },
  VERIFICATION_REQUIRES_UPDATE: { label: 'Update requested', className: 'bg-red-100 text-red-800' },
  SUSPENDED: { label: 'Suspended', className: 'bg-red-100 text-red-800' },
  REJECTED: { label: 'Rejected', className: 'bg-red-100 text-red-800' },
};

/** Status chip for verification and document states. Unknown values render as-is. */
export function StatusPill({ status }: { status: VerificationStatus | DocumentStatus | string }) {
  const tone = TONES[status] ?? {
    label: status.replace(/_/g, ' ').toLowerCase(),
    className: 'bg-surface-muted text-body',
  };
  return (
    <span
      className={cn(
        'font-ui inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize',
        tone.className
      )}
    >
      {tone.label}
    </span>
  );
}
