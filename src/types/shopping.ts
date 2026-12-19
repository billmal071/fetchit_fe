/**
 * Customer side of Personal Shopper: requests, the offers on them, and the
 * order an accepted offer becomes.
 *
 * Mirrors `fetchit_be` dev (`src/modules/shopping-requests/dto`). Money is whole
 * NGN and always calculated by the server.
 */
import type { IsoDateTime, Naira, PaginationParams } from './api';
import type { OfferState, OrderItemState, OrderState, ShoppingLocation } from './shopper';

export type ShoppingRequestStatus = 'OPEN' | 'ASSIGNED' | 'CANCELLED' | 'EXPIRED';

/** What the shopper does when an item can't be found. */
export type SubstitutionPreference = 'REFUND' | 'SIMILAR_UP_TO';

export interface ShoppingItemInput {
  name: string;
  brand: string;
  size: string;
  quantity: number;
  unit: string;
  estimatedUnitPrice: Naira;
  notes?: string;
  substitutionPreference: SubstitutionPreference;
  /** Required for SIMILAR_UP_TO; the API rejects it for REFUND. */
  maxSubstitutePrice?: Naira;
  categoryId?: string;
}

/** POST /shopping-requests. The API rejects unknown fields, so send nothing extra. */
export interface CreateShoppingRequestPayload {
  locationId: string;
  deliveryAddress: { text: string; latitude?: number; longitude?: number };
  /** Coarse area shown to shoppers; the exact address never is. */
  handoffArea?: string;
  items: ShoppingItemInput[];
  note?: string;
}

export interface CustomerShoppingItem extends Omit<ShoppingItemInput, 'categoryId'> {
  id: string;
  category?: { id: string; name: string };
}

export interface ShoppingEstimate {
  estimatedGoodsCost: Naira;
  deliveryFee: Naira;
  platformFee: Naira;
  vatOrTax: Naira;
  /** Everything except the shopper's fee, which offers set. */
  estimatedTotal: Naira;
  /** Refundable cushion for price rises; not part of estimatedTotal. */
  priceBuffer: Naira;
}

export interface OfferBreakdown extends Omit<ShoppingEstimate, 'estimatedTotal'> {
  shopperFee: Naira;
  customerTotal: Naira;
}

/** Never includes contact details. */
export interface ShopperPublic {
  id: string;
  displayName?: string;
  avatarUrl?: string;
  rating?: number;
  completedOrders: number;
  completionRate?: number;
}

export interface CustomerShoppingOffer {
  id: string;
  state: OfferState;
  shopperFee: Naira;
  etaMinutes: number;
  note?: string;
  /** Last moment the customer can accept; later than the bidding deadline. */
  expiresAt: IsoDateTime;
  createdAt: IsoDateTime;
  financials: OfferBreakdown;
  shopper: ShopperPublic;
}

export interface CustomerShoppingRequest {
  id: string;
  reference: string;
  status: ShoppingRequestStatus;
  shoppingLocation: ShoppingLocation;
  deliveryAddress: { text: string; latitude?: number; longitude?: number };
  handoffArea?: string;
  note?: string;
  items: CustomerShoppingItem[];
  itemCount: number;
  estimatedGoodsBudget: Naira;
  estimate: ShoppingEstimate;
  /** Closes bidding only; offers stay acceptable until their own expiresAt. */
  biddingClosesAt: IsoDateTime;
  /** Pending offers; list endpoint only. */
  offerCount?: number;
  cancelledAt?: IsoDateTime;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface CustomerShoppingRequestDetail extends CustomerShoppingRequest {
  /** Cheapest shopper fee first, withdrawn ones left out. */
  offers: CustomerShoppingOffer[];
}

export interface CustomerShoppingOrder {
  id: string;
  reference: string;
  requestId: string;
  state: OrderState;
  items: Array<{ id: string; name: string; state: OrderItemState }>;
  financials: OfferBreakdown;
  shopper: ShopperPublic;
  createdAt: IsoDateTime;
}

export interface ShoppingRequestParams extends PaginationParams {
  status?: ShoppingRequestStatus;
}
