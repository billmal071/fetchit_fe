import type { ShopperAccountState } from '@/types/shopper';

/** The longest rejection reason the API accepts (RejectShopperDto). */
export const MAX_REJECT_REASON_LENGTH = 1000;

/** The state the API lists when none is passed. */
export const DEFAULT_APPLICATION_STATE: ShopperAccountState = 'VERIFICATION_PENDING';

export const APPLICATION_STATE_OPTIONS: ReadonlyArray<{
  value: ShopperAccountState;
  label: string;
}> = [
  { value: 'VERIFICATION_PENDING', label: 'Awaiting review' },
  { value: 'VERIFICATION_REQUIRES_UPDATE', label: 'Update requested' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'ONBOARDING', label: 'Onboarding' },
  { value: 'REGISTERED', label: 'Registered' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'DEACTIVATED', label: 'Deactivated' },
];

const WEEKDAY_LABELS: Record<string, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
};
const WEEKDAY_ORDER = Object.keys(WEEKDAY_LABELS);

export function stateLabel(state: ShopperAccountState): string {
  return APPLICATION_STATE_OPTIONS.find((option) => option.value === state)?.label ?? state;
}

/** The API only accepts a decision while the application is VERIFICATION_PENDING (400 otherwise). */
export function canDecideApplication(state?: ShopperAccountState): boolean {
  return state === 'VERIFICATION_PENDING';
}

/**
 * The `submittedAt` a decision must carry, or null when the application has none
 * (then it can't be decided: the API requires the version the reviewer loaded).
 */
export function decisionVersion(application?: {
  accountState?: ShopperAccountState;
  submittedAt?: string | null;
}): string | null {
  if (!application || !canDecideApplication(application.accountState)) return null;
  return application.submittedAt || null;
}

/** True for the API's 409: resubmitted since it was loaded, or no longer in the expected state. */
export function isStaleApplicationError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { statusCode?: unknown }).statusCode === 409
  );
}

/** Trims the reason like the API does; returns an error message, or null when valid. */
export function validateRejectReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (!trimmed) return 'Tell the shopper what to fix.';
  if (trimmed.length > MAX_REJECT_REASON_LENGTH) {
    return `Keep the reason under ${MAX_REJECT_REASON_LENGTH} characters.`;
  }
  return null;
}

/** Availability sorted Monday to Sunday, each with a display label and time range. */
export function formatAvailability(
  slots: ReadonlyArray<{ weekday: string; startTime?: string; endTime?: string }> | undefined
): Array<{ weekday: string; day: string; hours: string }> {
  return [...(slots ?? [])]
    .sort((a, b) => WEEKDAY_ORDER.indexOf(a.weekday) - WEEKDAY_ORDER.indexOf(b.weekday))
    .map((slot) => ({
      weekday: slot.weekday,
      day: WEEKDAY_LABELS[slot.weekday] ?? slot.weekday,
      hours:
        slot.startTime && slot.endTime
          ? `${slot.startTime} – ${slot.endTime}`
          : slot.startTime || slot.endTime || 'All day',
    }));
}

/** "Ikeja, Lagos" style label for a market; falls back to the name alone. */
export function formatLocation(location: { name: string; city?: string; state?: string }): string {
  const area = [location.city, location.state].filter(Boolean).join(', ');
  return area ? `${location.name} (${area})` : location.name;
}
