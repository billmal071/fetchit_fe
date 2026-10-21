/**
 * Personal Shopper domain contracts.
 *
 * Derived from `Fetchit_Personal_Shopper_PRD_and_Route_Specification.docx`.
 *
 * IMPORTANT: none of these endpoints exist on the API yet — the live spec
 * (https://fetchit.83.136.251.3.sslip.io/docs-json) has no shopper, order, offer,
 * wallet, payout or advance paths. These types are the contract the frontend
 * is wired against; `docs/personal-shopper-backend.md` specifies exactly what
 * the backend must return to satisfy them.
 *
 * Per the PRD, every monetary field is calculated server-side. The frontend
 * renders these values and never derives an authoritative total.
 */

import type { IsoDateTime, Naira, PaginationParams } from './api';

/* -------------------------------------------------------------------------- */
/* Account & lifecycle states (PRD §3, §10, §11, §21)                          */
/* -------------------------------------------------------------------------- */

export type ShopperAccountState =
  | 'REGISTERED'
  | 'ONBOARDING'
  | 'VERIFICATION_PENDING'
  | 'VERIFICATION_REQUIRES_UPDATE'
  | 'APPROVED'
  | 'SUSPENDED'
  | 'DEACTIVATED';

export type OfferState = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'WITHDRAWN';

export type OrderState =
  | 'ASSIGNED'
  | 'SHOPPER_ACCEPTED'
  | 'SHOPPING_STARTED'
  | 'AWAITING_APPROVAL'
  | 'PREPARATION'
  | 'RECEIPT_PENDING'
  | 'SHOPPING_COMPLETED'
  | 'READY_FOR_HANDOFF'
  | 'IN_TRANSIT'
  | 'COMPLETED'
  | 'CANCELLED';

/** Item state machine backing the per-item financial history (PRD §12, §13). */
export type OrderItemState =
  | 'PENDING'
  | 'FOUND'
  | 'PRICE_CHANGE_REQUESTED'
  | 'PRICE_APPROVED'
  | 'PRICE_REJECTED'
  | 'UNAVAILABLE'
  | 'SUBSTITUTION_REQUESTED'
  | 'SUBSTITUTION_APPROVED'
  | 'SUBSTITUTION_REJECTED'
  | 'PURCHASED'
  | 'REMOVED';

export type ApprovalState = 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';

export type AdvanceState =
  | 'NOT_ELIGIBLE'
  | 'ELIGIBLE'
  | 'REQUESTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'PROCESSING'
  | 'FUNDED'
  | 'RECONCILIATION_REQUIRED'
  | 'RECONCILED'
  | 'REJECTED'
  | 'CANCELLED';

/** Structured audit events (PRD §17). Chat text is never the record of truth. */
export type ShopperOrderEventType =
  | 'REQUEST_CREATED'
  | 'OFFER_SUBMITTED'
  | 'OFFER_ACCEPTED'
  | 'SHOPPER_ACCEPTED'
  | 'SHOPPING_STARTED'
  | 'ITEM_FOUND'
  | 'ITEM_PRICE_CHANGED'
  | 'PRICE_APPROVAL_REQUESTED'
  | 'PRICE_APPROVED'
  | 'SUBSTITUTION_REQUESTED'
  | 'SUBSTITUTION_APPROVED'
  | 'ITEM_PURCHASED'
  | 'EXTRA_REQUEST_CREATED'
  | 'EXTRA_SERVICE_COMPLETED'
  | 'RECEIPT_UPLOADED'
  | 'SHOPPING_COMPLETED'
  | 'READY_FOR_HANDOFF'
  | 'HANDOVER_CONFIRMED'
  | 'ORDER_COMPLETED'
  | 'EARNINGS_RELEASED'
  | 'ADVANCE_REQUESTED'
  | 'ADVANCE_FUNDED'
  | 'ADVANCE_RECONCILED';

export interface ShopperOrderEvent {
  id: string;
  orderId: string;
  type: ShopperOrderEventType;
  createdAt: IsoDateTime;
  actor?: { id: string; role: 'CUSTOMER' | 'PERSONAL_SHOPPER' | 'ADMIN'; name?: string };
  /** Type-specific payload; rendered as a description, never parsed for money. */
  metadata?: Record<string, unknown>;
}

/* -------------------------------------------------------------------------- */
/* Reference data                                                              */
/* -------------------------------------------------------------------------- */

export interface ShoppingCategory {
  id: string;
  name: string;
  slug?: string;
  icon?: string;
}

export interface ShoppingLocation {
  id: string;
  name: string;
  city?: string;
  state?: string;
}

export interface ExtraService {
  id: string;
  name: string;
  description?: string;
  /** Server-configured price; the shopper confirms it but cannot invent it. */
  fee?: Naira;
}

/* -------------------------------------------------------------------------- */
/* Shopper profile (PRD §5, §23)                                               */
/* -------------------------------------------------------------------------- */

export interface ShopperProfile {
  id: string;
  userId: string;
  accountState: ShopperAccountState;
  displayName?: string;
  bio?: string;
  yearsOfExperience?: number;
  avatarUrl?: string;
  isOnline?: boolean;
  categories?: ShoppingCategory[];
  locations?: ShoppingLocation[];
  services?: ExtraService[];
  rating?: number;
  completedOrders?: number;
  completionRate?: number;
  payoutAccountVerified?: boolean;
  rejectionReason?: string;
  createdAt?: IsoDateTime;
  updatedAt?: IsoDateTime;
}

/** One day of the shopper's working week. */
export interface AvailabilitySlot {
  weekday:
    | 'MONDAY'
    | 'TUESDAY'
    | 'WEDNESDAY'
    | 'THURSDAY'
    | 'FRIDAY'
    | 'SATURDAY'
    | 'SUNDAY';
  startTime?: string;
  endTime?: string;
}

/**
 * POST /shopper/onboarding — the application submitted at the end of the
 * onboarding flow (PRD §5).
 *
 * Reference data is sent as ids, never names: categories, markets and extra
 * services are all server-configured lookups.
 */
export interface ShopperOnboardingPayload {
  displayName: string;
  bio: string;
  phone?: string;
  yearsOfExperience?: number;
  categoryIds: string[];
  locationIds: string[];
  serviceIds?: string[];
  availability?: AvailabilitySlot[];
}

/* -------------------------------------------------------------------------- */
/* Dashboard (PRD §6)                                                          */
/* -------------------------------------------------------------------------- */

export interface ShopperDashboardStats {
  todayEarnings?: Naira;
  pendingEarnings?: Naira;
  availableBalance?: Naira;
  activeOrders?: number;
  completedOrders?: number;
  rating?: number;
}

export interface ShopperDashboard extends ShopperDashboardStats {
  /** Accepted both flattened and nested; `selectShopperDashboard` normalises. */
  stats?: ShopperDashboardStats;
  isOnline?: boolean;
  accountState?: ShopperAccountState;
  profile?: ShopperProfile;
  activeOrder?: ShopperOrder | null;
  matchingRequests?: ShoppingRequest[];
  upcomingOrders?: ShopperOrder[];
  actionableNotifications?: ShopperNotification[];
}

/** Flattened, always-defined view the dashboard renders from. */
export interface ShopperDashboardView {
  todayEarnings: Naira;
  pendingEarnings: Naira;
  activeOrders: number;
  rating: number;
  isOnline: boolean;
  accountState: ShopperAccountState;
  activeOrder: ShopperOrder | null;
  matchingRequests: ShoppingRequest[];
}

/* -------------------------------------------------------------------------- */
/* Request marketplace & bidding (PRD §7, §8)                                  */
/* -------------------------------------------------------------------------- */

export interface RequestItem {
  id: string;
  name: string;
  quantity: number;
  unit?: string;
  notes?: string;
  customerEstimatedPrice?: Naira;
}

export interface ShoppingRequest {
  id: string;
  reference?: string;
  status?: string;
  createdAt?: IsoDateTime;
  /** Offer window close; drives the countdown on the marketplace card. */
  offerDeadline?: IsoDateTime;
  shoppingLocation?: ShoppingLocation;
  handoffArea?: string;
  itemCount?: number;
  estimatedGoodsBudget?: Naira;
  requestedServices?: ExtraService[];
  /** Backend-calculated indicative earnings for this shopper. */
  earningsEstimate?: Naira;
  categories?: ShoppingCategory[];
  customer?: { id?: string; name?: string; avatarUrl?: string };
  /** Only populated on the detail endpoint. */
  items?: RequestItem[];
  /** True when this shopper already has a live offer on the request. */
  hasSubmittedOffer?: boolean;
}

/** One line of a shopper's bid. */
export interface OfferItemInput {
  requestItemId: string;
  proposedPrice: Naira;
}

export interface OfferServiceInput {
  serviceId: string;
  /** Omit to accept the configured fee. */
  fee?: Naira;
}

/**
 * POST /shopper/requests/:id/offers.
 *
 * The shopper never submits a total — only line inputs. The backend computes
 * every derived figure and returns it on the offer (PRD §8).
 */
export interface SubmitOfferPayload {
  items: OfferItemInput[];
  services?: OfferServiceInput[];
  /** Only permitted where shopper-arranged delivery is enabled. */
  deliveryFee?: Naira;
  note?: string;
}

/**
 * Server-calculated money for an offer or order (PRD §9).
 * Every field is read-only to the frontend.
 */
export interface FinancialBreakdown {
  estimatedGoodsCost?: Naira;
  actualGoodsCost?: Naira;
  shopperFee?: Naira;
  itemHandlingFees?: Naira;
  extraServiceFees?: Naira;
  deliveryFee?: Naira;
  platformFee?: Naira;
  vatOrTax?: Naira;
  customerTotal?: Naira;
  shopperGrossEarnings?: Naira;
  shopperCommission?: Naira;
  shopperNetEarnings?: Naira;
}

export interface ShopperOffer {
  id: string;
  requestId: string;
  shopperId: string;
  state: OfferState;
  createdAt?: IsoDateTime;
  expiresAt?: IsoDateTime;
  note?: string;
  financials?: FinancialBreakdown;
  request?: ShoppingRequest;
}

/* -------------------------------------------------------------------------- */
/* Orders (PRD §11, §12)                                                       */
/* -------------------------------------------------------------------------- */

export interface Substitution {
  id?: string;
  name: string;
  quantity: number;
  price: Naira;
  note?: string;
  photoUrl?: string;
  approvalState?: ApprovalState;
}

export interface OrderItem {
  id: string;
  orderId?: string;
  name: string;
  quantity: number;
  unit?: string;
  notes?: string;
  state: OrderItemState;
  /** The five-stage price history the PRD requires (§12). */
  customerEstimatedPrice?: Naira;
  shopperEstimatedPrice?: Naira;
  actualPurchasePrice?: Naira;
  approvedPrice?: Naira;
  finalPurchasePrice?: Naira;
  substitution?: Substitution | null;
  /** Set while a price change or substitution awaits the customer. */
  pendingApprovalId?: string;
}

export interface OrderExtraService {
  id: string;
  serviceId?: string;
  name: string;
  fee: Naira;
  completed?: boolean;
  requestedBy?: 'CUSTOMER' | 'PERSONAL_SHOPPER';
}

export interface OrderReceipt {
  id: string;
  fileUrl: string;
  fileName?: string;
  merchant?: string;
  uploadedAt?: IsoDateTime;
}

export interface ShopperOrder {
  id: string;
  reference?: string;
  state: OrderState;
  createdAt?: IsoDateTime;
  updatedAt?: IsoDateTime;
  customer?: { id?: string; name?: string; avatarUrl?: string; phone?: string };
  shoppingLocation?: ShoppingLocation;
  handoffArea?: string;
  handoffAt?: IsoDateTime;
  itemCount?: number;
  items?: OrderItem[];
  extraServices?: OrderExtraService[];
  receipts?: OrderReceipt[];
  financials?: FinancialBreakdown;
  conversationId?: string;
  /** Count of approvals blocking progress; drives the dashboard alert. */
  pendingApprovals?: number;
}

/** PATCH /shopper/orders/:id/items/:itemId */
export interface UpdateOrderItemPayload {
  state?: Extract<OrderItemState, 'FOUND' | 'UNAVAILABLE' | 'PURCHASED'>;
  /** Recorded price; becomes authoritative only once the customer approves. */
  actualPurchasePrice?: Naira;
  notes?: string;
}

/** POST /shopper/orders/:id/items/:itemId/price-change */
export interface RequestPriceChangePayload {
  actualPurchasePrice: Naira;
  reason?: string;
}

/** POST /shopper/orders/:id/items/:itemId/substitution */
export interface RequestSubstitutionPayload {
  name: string;
  quantity: number;
  price: Naira;
  note?: string;
  photoUrl?: string;
}

/** POST /shopper/orders/:id/receipts */
export interface UploadReceiptPayload {
  fileUrl: string;
  fileName: string;
  merchant?: string;
}

/** POST /shopper/orders/:id/handoff */
export interface ConfirmHandoffPayload {
  /** Whatever the platform's configured confirmation method supplies. */
  code?: string;
  note?: string;
  photoUrl?: string;
}

export interface PendingApproval {
  id: string;
  orderId: string;
  itemId?: string;
  type: 'PRICE_CHANGE' | 'SUBSTITUTION' | 'EXTRA_SERVICE';
  state: ApprovalState;
  requestedAt?: IsoDateTime;
  expiresAt?: IsoDateTime;
  item?: OrderItem;
  /** Server-computed effect on the customer's obligation. */
  financialDelta?: Naira;
}

/* -------------------------------------------------------------------------- */
/* Money (PRD §20, §21) — contracts only; screens land in a later pass         */
/* -------------------------------------------------------------------------- */

export interface ShopperEarnings {
  availableBalance?: Naira;
  pendingBalance?: Naira;
  totalEarned?: Naira;
  baseShopperFees?: Naira;
  perItemEarnings?: Naira;
  extraServiceEarnings?: Naira;
  bonuses?: Naira;
  commissionDeducted?: Naira;
}

export interface WalletTransaction {
  id: string;
  type: string;
  amount: Naira;
  balanceAfter?: Naira;
  reference?: string;
  orderId?: string;
  description?: string;
  createdAt?: IsoDateTime;
}

export interface Payout {
  id: string;
  amount: Naira;
  status: string;
  reference?: string;
  destination?: string;
  requestedAt?: IsoDateTime;
  settledAt?: IsoDateTime;
}

export interface AdvanceEligibility {
  state: AdvanceState;
  /** Server-evaluated checks; thresholds are never hardcoded client-side. */
  checks?: Array<{ key: string; label: string; passed: boolean; detail?: string }>;
  maxAmount?: Naira;
}

export interface Advance {
  id: string;
  orderId?: string;
  amount: Naira;
  state: AdvanceState;
  outstandingAmount?: Naira;
  requestedAt?: IsoDateTime;
  fundedAt?: IsoDateTime;
  reconciledAt?: IsoDateTime;
}

export interface RequestAdvancePayload {
  orderId: string;
  amount: Naira;
  reason?: string;
}

/* -------------------------------------------------------------------------- */
/* Notifications (PRD §22)                                                     */
/* -------------------------------------------------------------------------- */

export interface ShopperNotification {
  id: string;
  type: string;
  title: string;
  body?: string;
  read?: boolean;
  createdAt?: IsoDateTime;
  /** In-app destination for the notification's call to action. */
  href?: string;
}

/* -------------------------------------------------------------------------- */
/* Query params                                                                */
/* -------------------------------------------------------------------------- */

export interface RequestFeedParams extends PaginationParams {
  locationId?: string;
  categoryId?: string;
}

export type OrderFilter = 'active' | 'completed' | 'cancelled';

export interface OrderListParams extends PaginationParams {
  filter?: OrderFilter;
}

export interface OfferListParams extends PaginationParams {
  state?: OfferState;
}
