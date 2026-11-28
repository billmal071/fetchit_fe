import type { ServiceRequestStatus } from '@/types/handyman';
import type { ApplicationStatus, CustomerRequestFilter } from '@/types/customer';

const NGN = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
});

export function formatNaira(value: number | undefined): string {
  return typeof value === 'number' ? NGN.format(value) : '—';
}

/** "₦5,000 – ₦8,000", "From ₦5,000", "Up to ₦8,000", or "Not specified". */
export function formatBudget(min: number | undefined, max: number | undefined): string {
  if (typeof min === 'number' && typeof max === 'number') {
    return min === max ? formatNaira(min) : `${formatNaira(min)} – ${formatNaira(max)}`;
  }
  if (typeof min === 'number') return `From ${formatNaira(min)}`;
  if (typeof max === 'number') return `Up to ${formatNaira(max)}`;
  return 'Not specified';
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

const REQUEST_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Waiting for handymen',
  ASSIGNED: 'Handyman assigned',
  IN_PROGRESS: 'In progress',
  AWAITING_CONFIRMATION: 'Waiting for you to confirm',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function requestStatusLabel(status: ServiceRequestStatus): string {
  return REQUEST_STATUS_LABELS[String(status)] ?? String(status);
}

export function requestStatusTone(status: ServiceRequestStatus): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-green-500/10 text-green-600 dark:text-green-400';
    case 'CANCELLED':
      return 'bg-destructive/10 text-destructive';
    case 'IN_PROGRESS':
    case 'AWAITING_CONFIRMATION':
      return 'bg-accent-yellow-soft text-accent-yellow-foreground';
    case 'ASSIGNED':
      return 'bg-brand/10 text-brand';
    default:
      return 'bg-surface-muted text-body';
  }
}

const APPLICATION_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Awaiting your decision',
  ACCEPTED: 'Hired',
  REJECTED: 'Declined',
  WITHDRAWN: 'Withdrawn',
};

export function applicationStatusLabel(status: ApplicationStatus): string {
  return APPLICATION_STATUS_LABELS[String(status)] ?? String(status);
}

export function applicationStatusTone(status: ApplicationStatus): string {
  switch (status) {
    case 'ACCEPTED':
      return 'bg-green-500/10 text-green-600 dark:text-green-400';
    case 'REJECTED':
    case 'WITHDRAWN':
      return 'bg-surface-muted text-subtle';
    default:
      return 'bg-brand/10 text-brand';
  }
}

/** Tabs on the "My requests" page; `undefined` means all statuses. */
export const REQUEST_TABS: Array<{ id: string; label: string; status?: CustomerRequestFilter }> = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open', status: 'OPEN' },
  { id: 'assigned', label: 'Assigned', status: 'ASSIGNED' },
  { id: 'in-progress', label: 'In progress', status: 'IN_PROGRESS' },
  { id: 'to-confirm', label: 'To confirm', status: 'AWAITING_CONFIRMATION' },
  { id: 'completed', label: 'Completed', status: 'COMPLETED' },
  { id: 'cancelled', label: 'Cancelled', status: 'CANCELLED' },
];

/* -------------------------------------------------------------------------- */
/* What the customer may do in each status                                     */
/* -------------------------------------------------------------------------- */

// Mirrors the backend's rules (service-requests.service.ts) so buttons only
// appear when the API will accept them.

/** PATCH /service-requests/:id requires OPEN. */
export const canEdit = (status: ServiceRequestStatus) => status === 'OPEN';

/** DELETE /service-requests/:id requires OPEN or ASSIGNED — not once work starts. */
export const canCancel = (status: ServiceRequestStatus) =>
  status === 'OPEN' || status === 'ASSIGNED';

/** Accept/reject applicants only while the request is still OPEN. */
export const canHire = (status: ServiceRequestStatus) => status === 'OPEN';

/**
 * PATCH /service-requests/:id/complete requires AWAITING_CONFIRMATION — the
 * handyman marks the job done first, then the customer confirms.
 */
export const canConfirmCompletion = (status: ServiceRequestStatus) =>
  status === 'AWAITING_CONFIRMATION';

/** The handyman's phone is only shown once they are hired. */
export const showsHandymanContact = (status: ServiceRequestStatus) =>
  status === 'ASSIGNED' ||
  status === 'IN_PROGRESS' ||
  status === 'AWAITING_CONFIRMATION' ||
  status === 'COMPLETED';
