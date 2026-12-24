import type { Request as UiRequest } from '@/types/dashboard';
import type {
  DashboardView,
  HandymanApplication,
  HandymanDashboard,
  ApplicationStatus,
  KnownApplicationStatus,
  ServiceCategory,
  ServiceRequest,
  ServiceRequestStatus,
  VerificationStatus,
} from '@/types/handyman';

/** Statuses that mean "already mine and in flight". */
const ONGOING_STATUSES = new Set(['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'AWAITING_CONFIRMATION']);
const COMPLETED_STATUSES = new Set(['COMPLETED', 'CLOSED']);
const ACCEPTED_APPLICATION_NOTICE_PREFIX = 'handyman:accepted-application-notice:';

/** Rejection notices are visible only for the login in which they arrived. */
export function wasUpdatedAfterLogin(updatedAt?: string, lastLoginAt?: string): boolean {
  if (!updatedAt || !lastLoginAt) return false;
  const updatedTime = Date.parse(updatedAt);
  const loginTime = Date.parse(lastLoginAt);
  return Number.isFinite(updatedTime) && Number.isFinite(loginTime) && updatedTime > loginTime;
}

const upper = (value: unknown): string => String(value ?? '').toUpperCase();

/**
 * The application the customer accepted during this login session whose job is
 * still waiting to start. `serviceRequest` is optional on the wire (older
 * backends omit it); without it there is nothing to announce.
 */
export function findNewlyAcceptedApplication(
  applications: HandymanApplication[],
  lastLoginAt?: string
): HandymanApplication | undefined {
  return applications.find(
    (application) =>
      upper(application.status) === 'ACCEPTED' &&
      upper(application.serviceRequest?.status) === 'ASSIGNED' &&
      wasUpdatedAfterLogin(application.updatedAt, lastLoginAt)
  );
}

/**
 * Whether the request was modified after the application was rejected. The
 * backend's explicit decline (PATCH .../reject) writes only the application,
 * leaving the request OPEN and untouched; a reopened job (the accepted handyman
 * cancelled) writes the request AFTER the earlier auto-reject of the others. So
 * on an OPEN request a rejection older than the request's own updatedAt means
 * "the job reopened". Unknown or unparsable timestamps count as reopened, which
 * keeps Apply available (the backend allows re-applying either way).
 *
 * Known gap: a customer editing the request after explicitly declining also
 * bumps its updatedAt, and reads as reopened (the notice is then hidden). The
 * API has no field that tells the two apart.
 */
function requestChangedAfterRejection(application: HandymanApplication): boolean {
  const requestTime = Date.parse(application.serviceRequest?.updatedAt ?? '');
  const applicationTime = Date.parse(application.updatedAt ?? '');
  if (!Number.isFinite(requestTime) || !Number.isFinite(applicationTime)) return true;
  return requestTime > applicationTime;
}

/**
 * Whether a rejection should show as a "Customer declined" card: it arrived in
 * this login session and either the job was given to someone else (its request
 * is known and neither OPEN nor CANCELLED) or the customer declined it while the
 * request stayed OPEN. A REJECTED application on an OPEN request that changed
 * after the rejection means the job reopened (see requestChangedAfterRejection)
 * and is an ordinary open job. Applications without `serviceRequest` are skipped.
 */
export function isDeclinedApplication(
  application: HandymanApplication,
  lastLoginAt?: string
): boolean {
  if (upper(application.status) !== 'REJECTED' || !application.serviceRequest) return false;
  if (!wasUpdatedAfterLogin(application.updatedAt, lastLoginAt)) return false;
  const requestStatus = upper(application.serviceRequest.status);
  if (requestStatus === 'CANCELLED') return false;
  if (requestStatus === 'OPEN') return !requestChangedAfterRejection(application);
  return true;
}

export function declinedApplications(
  applications: HandymanApplication[],
  lastLoginAt?: string
): HandymanApplication[] {
  return applications.filter((application) => isDeclinedApplication(application, lastLoginAt));
}

/**
 * The application badge a request card should show: PENDING / ACCEPTED as-is,
 * REJECTED only for a current-session decline (see isDeclinedApplication), and
 * nothing otherwise, so a reopened job offers Apply like any open job.
 */
export function applicationBadgeFor(
  application: HandymanApplication | null | undefined,
  lastLoginAt?: string
): KnownApplicationStatus | undefined {
  const status = toKnownApplicationStatus(application?.status);
  if (status === 'REJECTED' && application && !isDeclinedApplication(application, lastLoginAt)) {
    return undefined;
  }
  return status;
}

/** The requests behind the "Customer declined" cards. */
export function declinedRequests(
  applications: HandymanApplication[],
  lastLoginAt?: string
): ServiceRequest[] {
  return declinedApplications(applications, lastLoginAt).flatMap((application) =>
    application.serviceRequest ? [application.serviceRequest] : []
  );
}

/** Accepted applications whose job is underway (drives the "in Ongoing" banner). */
export function ongoingApplicationCount(applications: HandymanApplication[]): number {
  return applications.filter(
    (application) =>
      upper(application.status) === 'ACCEPTED' &&
      ['ASSIGNED', 'IN_PROGRESS', 'AWAITING_CONFIRMATION'].includes(
        upper(application.serviceRequest?.status)
      )
  ).length;
}

/**
 * Whether to send the handyman to Ongoing: only from the "new" view (or a page
 * with no tabs), only for an acceptance not yet announced. Once marked seen the
 * redirect never repeats, so switching back to "New requests" stays put.
 */
export function shouldRedirectToOngoing({
  tab,
  application,
  seen,
}: {
  tab?: string;
  application?: HandymanApplication;
  seen: (applicationId: string) => boolean;
}): boolean {
  if (tab !== undefined && tab !== 'new') return false;
  if (!application) return false;
  return !seen(application.id);
}

/**
 * Should this handyman's application keep the request out of the browse list?
 * ACCEPTED lives in Ongoing. REJECTED hides it only when the request is no
 * longer OPEN (someone else got it; the declined card, if any, is rendered
 * separately); an OPEN request (reopened) stays in browse as a normal job. With no
 * `serviceRequest` the status is unknown, so fall back to hiding any
 * REJECTED/ACCEPTED application.
 */
export function isRequestHiddenByApplication(application: HandymanApplication): boolean {
  const status = upper(application.status);
  if (status === 'ACCEPTED') return true;
  if (status !== 'REJECTED') return false;
  if (!application.serviceRequest) return true;
  return upper(application.serviceRequest.status) !== 'OPEN';
}

export function hiddenRequestIds(applications: HandymanApplication[]): Set<string> {
  return new Set(
    applications.filter(isRequestHiddenByApplication).map((a) => a.serviceRequestId)
  );
}

export function toKnownApplicationStatus(
  status?: ApplicationStatus
): KnownApplicationStatus | undefined {
  switch (status) {
    case 'PENDING':
      return 'PENDING';
    case 'ACCEPTED':
      return 'ACCEPTED';
    case 'REJECTED':
      return 'REJECTED';
    default:
      return undefined;
  }
}

/**
 * sessionStorage can throw (blocked storage, some private modes), and these run
 * inside effects, where a throw takes the page down. The in-memory set keeps
 * "seen once" working for the life of the page when storage is unavailable.
 */
const seenInMemory = new Set<string>();

export function wasAcceptanceNoticeSeen(applicationId: string): boolean {
  if (seenInMemory.has(applicationId)) return true;
  try {
    return (
      sessionStorage.getItem(`${ACCEPTED_APPLICATION_NOTICE_PREFIX}${applicationId}`) === 'true'
    );
  } catch {
    return false;
  }
}

export function markAcceptanceNoticeSeen(applicationId: string): void {
  seenInMemory.add(applicationId);
  try {
    sessionStorage.setItem(`${ACCEPTED_APPLICATION_NOTICE_PREFIX}${applicationId}`, 'true');
  } catch {
    // Storage unavailable: the in-memory record above still applies.
  }
}

/** Test hook: forget what this page has seen. */
export function resetAcceptanceNoticeMemory(): void {
  seenInMemory.clear();
}

/**
 * Collapses the backend's status vocabulary onto the three tabs the design
 * uses. Anything unrecognised falls through to 'new' so an unexpected status
 * still renders instead of vanishing from every tab.
 */
export function toUiStatus(status: ServiceRequestStatus): UiRequest['status'] {
  const normalised = String(status ?? '').toUpperCase();
  if (COMPLETED_STATUSES.has(normalised)) return 'completed';
  if (ONGOING_STATUSES.has(normalised)) return 'ongoing';
  return 'new';
}

function displayName(request: ServiceRequest): string {
  const customer = request.customer;
  return customer?.username?.trim() || 'Customer';
}

/**
 * Maps an API service request onto the `Request` shape the dashboard cards
 * render. The Swagger DTO only guarantees id/customerId/title/description/
 * status, so everything else is defensively defaulted.
 */
export function toUiRequest(request: ServiceRequest): UiRequest {
  return {
    id: request.id,
    user: {
      id: request.customer?.id ?? request.customerId,
      name: displayName(request),
      avatar: request.customer?.avatar ?? '',
      // The card labels this "Service requested:", so the category is the
      // right value here — not the customer's own role.
      role: request.category?.name ?? request.title ?? 'Service',
      location: request.location ?? '',
      distance: request.distance,
      isOnline: false,
    },
    jobDescription: request.description ?? request.title ?? '',
    estimatedBudget: {
      min: toNumber(request.budgetMin) ?? 0,
      max: toNumber(request.budgetMax) ?? 0,
    },
    images: request.images ?? request.attachments ?? [],
    status: toUiStatus(request.status),
    createdAt: request.createdAt ? new Date(request.createdAt) : new Date(),
  };
}

export function toUiRequests(requests: ServiceRequest[] | undefined): UiRequest[] {
  return (requests ?? []).map(toUiRequest);
}

/**
 * Prisma serialises `Decimal` columns (hourlyRate, budgetMin/Max, proposedRate)
 * as strings such as "5000.00", so money fields arrive as text. Coerce them
 * before doing arithmetic, formatting or validating them as numbers.
 */
export function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

/**
 * Profile `categories` arrive as Prisma join rows
 * (`{ handymanProfileId, categoryId, category: {...} }`), not plain categories.
 * Unwrap them; plain categories pass through. Undefined when the response
 * carried no `categories` at all, so callers can tell "omitted" from "empty".
 */
export function toServiceCategories(value: unknown): ServiceCategory[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .map((entry: ServiceCategory | { category?: ServiceCategory }) =>
      entry && 'category' in entry ? entry.category : (entry as ServiceCategory)
    )
    .filter((category): category is ServiceCategory => Boolean(category?.id));
}

/** First numeric value in the list, else 0 — the dashboard keys are unspecced. */
function firstNumber(...values: unknown[]): number {
  for (const value of values) {
    const parsed = toNumber(value);
    if (parsed !== undefined) return parsed;
  }
  return 0;
}

/**
 * Flattens GET /handyman/dashboard into an always-defined view. The endpoint
 * documents no 200 schema, so stats are read from both the top level and a
 * nested `stats` object and every key has a fallback.
 */
export function selectDashboard(dashboard: HandymanDashboard | undefined): DashboardView {
  const stats = dashboard?.stats ?? dashboard ?? {};

  return {
    activeJobs: firstNumber(stats.ongoingCount, stats.activeJobs),
    jobsCompleted: firstNumber(stats.completedCount, stats.jobsCompleted, stats.completedJobs),
    earnings: firstNumber(stats.totalEarnings, stats.earnings),
    rating: firstNumber(stats.rating, stats.averageRating),
    verificationStatus:
      dashboard?.verificationStatus ?? dashboard?.profile?.verificationStatus ?? 'UNVERIFIED',
    newRequests:
      dashboard?.newRequests ?? dashboard?.recentRequests ?? dashboard?.serviceRequests ?? [],
    profile: dashboard?.profile,
  };
}

/** Banner state derived from the profile's verification status. */
export type BannerStatus = 'unverified' | 'pending' | 'verified';

export function toBannerStatus(status: VerificationStatus | undefined): BannerStatus {
  switch (status) {
    case 'VERIFIED':
      return 'verified';
    case 'DOCUMENTS_SUBMITTED':
      // The backend's VerificationStatus enum has no PENDING/UNDER_REVIEW
      // value (prisma/schema.prisma) — DOCUMENTS_SUBMITTED is the only
      // "awaiting review" state it actually sends.
      return 'pending';
    default:
      return 'unverified';
  }
}

const NGN = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
});

export function formatEarnings(value: number): string {
  return NGN.format(value);
}

export function formatRating(value: number): string {
  return value > 0 ? value.toFixed(2) : '—';
}
