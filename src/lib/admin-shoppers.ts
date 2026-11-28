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

/** The API's code when the application is no longer in a state that can be decided. */
export const INVALID_TRANSITION_CODE = 'INVALID_VERIFICATION_TRANSITION';

/**
 * True when the application changed under the reviewer, so retrying the same
 * decision can never succeed: 409 (resubmitted since it was loaded) or 400
 * `INVALID_VERIFICATION_TRANSITION` (another admin already decided it). Either
 * way the page has to reload it.
 */
export function isApplicationChangedError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { statusCode, code } = error as { statusCode?: unknown; code?: unknown };
  return statusCode === 409 || code === INVALID_TRANSITION_CODE;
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
