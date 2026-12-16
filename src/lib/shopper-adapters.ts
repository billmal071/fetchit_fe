import type {
  FinancialBreakdown,
  OrderItemState,
  OrderState,
  ShopperDashboard,
  ShopperDashboardView,
  ShoppingRequest,
  SubmitOfferPayload,
} from '@/types/shopper';

const NGN = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
});

/** Every money value on screen goes through here, so formatting stays uniform. */
export function formatNaira(value: number | undefined): string {
  if (typeof value !== 'number') return '—';
  return NGN.format(value);
}

export function formatRating(value: number | undefined): string {
  return typeof value === 'number' && value > 0 ? value.toFixed(2) : '—';
}

/** First defined number in the list, else 0. */
function firstNumber(...values: Array<number | undefined>): number {
  return values.find((value) => typeof value === 'number') ?? 0;
}

/**
 * Flattens GET /shopper/dashboard into an always-defined view, accepting the
 * stats either at the top level or nested under `stats`.
 */
export function selectShopperDashboard(
  dashboard: ShopperDashboard | undefined
): ShopperDashboardView {
  const stats = dashboard?.stats ?? dashboard ?? {};

  return {
    todayEarnings: firstNumber(stats.todayEarnings),
    pendingEarnings: firstNumber(stats.pendingEarnings),
    activeOrders: firstNumber(stats.activeOrders),
    rating: firstNumber(stats.rating),
    isOnline: dashboard?.isOnline ?? dashboard?.profile?.isOnline ?? false,
    accountState:
      dashboard?.accountState ?? dashboard?.profile?.accountState ?? 'REGISTERED',
    activeOrder: dashboard?.activeOrder ?? null,
    matchingRequests: dashboard?.matchingRequests ?? [],
  };
}

/** Only APPROVED shoppers may bid or hold orders (PRD §3, §5). */
export function canAcceptWork(state: ShopperDashboardView['accountState']): boolean {
  return state === 'APPROVED';
}

const ACCOUNT_STATE_COPY: Record<string, string> = {
  REGISTERED: 'Finish setting up your shopper profile to start receiving requests.',
  ONBOARDING: 'Complete your onboarding to start receiving requests.',
  VERIFICATION_PENDING: 'Your documents are under review. We’ll let you know as soon as they’re approved.',
  VERIFICATION_REQUIRES_UPDATE: 'We need updated documents before your account can be approved.',
  APPROVED: 'Stay online to keep receiving matching shopping requests.',
  SUSPENDED: 'Your account is suspended. Contact support to resolve this.',
  DEACTIVATED: 'This account is deactivated.',
};

export function accountStateMessage(state: ShopperDashboardView['accountState']): string {
  return ACCOUNT_STATE_COPY[state] ?? ACCOUNT_STATE_COPY.REGISTERED;
}

/* -------------------------------------------------------------------------- */
/* Order & item presentation                                                   */
/* -------------------------------------------------------------------------- */

const ORDER_STATE_LABELS: Record<OrderState, string> = {
  ASSIGNED: 'Awaiting your acceptance',
  SHOPPER_ACCEPTED: 'Accepted',
  SHOPPING_STARTED: 'Shopping in progress',
  AWAITING_APPROVAL: 'Waiting on customer',
  PREPARATION: 'Preparing extras',
  RECEIPT_PENDING: 'Receipt needed',
  SHOPPING_COMPLETED: 'Shopping complete',
  READY_FOR_HANDOFF: 'Ready for handoff',
  IN_TRANSIT: 'In transit',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function orderStateLabel(state: OrderState | undefined): string {
  return (state && ORDER_STATE_LABELS[state]) || 'Unknown';
}

/** Tailwind classes for the state chip, keyed by how urgent the state is. */
export function orderStateTone(state: OrderState | undefined): string {
  switch (state) {
    case 'COMPLETED':
      return 'bg-green-500/10 text-green-600 dark:text-green-400';
    case 'CANCELLED':
      return 'bg-destructive/10 text-destructive';
    case 'AWAITING_APPROVAL':
    case 'RECEIPT_PENDING':
      return 'bg-accent-yellow-soft text-accent-yellow-foreground';
    case 'ASSIGNED':
      return 'bg-brand/10 text-brand';
    default:
      return 'bg-surface-muted text-body';
  }
}

const ITEM_STATE_LABELS: Record<OrderItemState, string> = {
  PENDING: 'Not picked yet',
  FOUND: 'Found',
  PRICE_CHANGE_REQUESTED: 'Price change awaiting approval',
  PRICE_APPROVED: 'Price approved',
  PRICE_REJECTED: 'Price rejected',
  UNAVAILABLE: 'Unavailable',
  SUBSTITUTION_REQUESTED: 'Substitution awaiting approval',
  SUBSTITUTION_APPROVED: 'Substitution approved',
  SUBSTITUTION_REJECTED: 'Substitution rejected',
  PURCHASED: 'Purchased',
  REMOVED: 'Removed',
};

export function itemStateLabel(state: OrderItemState | undefined): string {
  return (state && ITEM_STATE_LABELS[state]) || 'Not picked yet';
}

export function itemStateTone(state: OrderItemState | undefined): string {
  switch (state) {
    case 'PURCHASED':
    case 'PRICE_APPROVED':
    case 'SUBSTITUTION_APPROVED':
    case 'FOUND':
      return 'bg-green-500/10 text-green-600 dark:text-green-400';
    case 'PRICE_CHANGE_REQUESTED':
    case 'SUBSTITUTION_REQUESTED':
      return 'bg-accent-yellow-soft text-accent-yellow-foreground';
    case 'UNAVAILABLE':
    case 'PRICE_REJECTED':
    case 'SUBSTITUTION_REJECTED':
    case 'REMOVED':
      return 'bg-destructive/10 text-destructive';
    default:
      return 'bg-surface-muted text-body';
  }
}

/** Items still needing shopper action, for the checklist's progress line. */
export function isItemSettled(state: OrderItemState | undefined): boolean {
  return (
    state === 'PURCHASED' ||
    state === 'REMOVED' ||
    state === 'SUBSTITUTION_APPROVED' ||
    state === 'PRICE_APPROVED'
  );
}

/**
 * The rows of the money breakdown, in PRD §9 order. Undefined figures are
 * dropped rather than shown as zero — a missing value is not ₦0.
 */
export function breakdownRows(
  financials: FinancialBreakdown | undefined
): Array<{ label: string; value: number; emphasis?: boolean }> {
  if (!financials) return [];

  const candidates: Array<{ label: string; value?: number; emphasis?: boolean }> = [
    { label: 'Estimated goods cost', value: financials.estimatedGoodsCost },
    { label: 'Actual goods cost', value: financials.actualGoodsCost },
    { label: 'Shopper fee', value: financials.shopperFee },
    { label: 'Item handling fees', value: financials.itemHandlingFees },
    { label: 'Extra services', value: financials.extraServiceFees },
    { label: 'Delivery', value: financials.deliveryFee },
    { label: 'Platform fee', value: financials.platformFee },
    { label: 'VAT / tax', value: financials.vatOrTax },
    { label: 'Customer total', value: financials.customerTotal, emphasis: true },
  ];

  return candidates
    .filter((row): row is { label: string; value: number; emphasis?: boolean } =>
      typeof row.value === 'number'
    );
}

/** The shopper-facing half of the same breakdown. */
export function earningsRows(
  financials: FinancialBreakdown | undefined
): Array<{ label: string; value: number; emphasis?: boolean }> {
  if (!financials) return [];

  const candidates: Array<{ label: string; value?: number; emphasis?: boolean }> = [
    { label: 'Gross earnings', value: financials.shopperGrossEarnings },
    { label: 'Commission', value: financials.shopperCommission },
    { label: 'Net earnings', value: financials.shopperNetEarnings, emphasis: true },
  ];

  return candidates
    .filter((row): row is { label: string; value: number; emphasis?: boolean } =>
      typeof row.value === 'number'
    );
}

/** Minutes until an offer window closes, or null when there is no deadline. */
export function minutesUntilDeadline(request: ShoppingRequest): number | null {
  if (!request.offerDeadline) return null;
  const diff = new Date(request.offerDeadline).getTime() - Date.now();
  return Math.max(0, Math.round(diff / 60000));
}

export function formatDeadline(request: ShoppingRequest): string | null {
  const minutes = minutesUntilDeadline(request);
  if (minutes === null) return null;
  if (minutes === 0) return 'Closed';
  if (minutes < 60) return `${minutes}m left`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h left`;
  return `${Math.floor(hours / 24)}d left`;
}

interface OfferFields {
  fee: string;
  eta: string;
  note: string;
}

/** Checks a bid against the API's rules. `payload` is null until both numbers are valid. */
export function parseOffer(
  { fee, eta, note }: OfferFields,
  range?: { min: number; max: number }
): { payload: SubmitOfferPayload | null; errors: { fee?: string; eta?: string } } {
  const errors: { fee?: string; eta?: string } = {};
  const whole = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value) : NaN);
  const shopperFee = whole(fee);
  const etaMinutes = whole(eta);

  if (Number.isNaN(shopperFee)) {
    errors.fee = 'Enter your fee in naira, numbers only';
  } else if (range && (shopperFee < range.min || shopperFee > range.max)) {
    errors.fee = `Your fee must be between ${formatNaira(range.min)} and ${formatNaira(range.max)}`;
  }
  if (!(etaMinutes >= 1 && etaMinutes <= 1440)) {
    errors.eta = 'Enter a number of minutes from 1 to 1440';
  }

  const valid = !errors.fee && !errors.eta;
  return {
    payload: valid ? { shopperFee, etaMinutes, note: note.trim() || undefined } : null,
    errors,
  };
}
