/**
 * The admin console — fetchit_be's `/admin/*` routes from `AdminConsoleController`,
 * `AdminUsersController` and `AdminTeamController`.
 *
 * Mirrors their service return types. Statuses are the stored ones, and Decimal columns arrive
 * as strings, so money on jobs goes through `toNumber` before it is shown.
 */
import type { IsoDateTime, Naira } from './api';
import type { ServiceRequestStatus, VerificationStatus } from './handyman';
import type { OfferState, OrderItemState, OrderState, ShopperAccountState } from './shopper';
import type { OfferBreakdown, ShoppingEstimate, ShoppingRequestStatus } from './shopping';

/* -------------------------------------------------------------------------- */
/* Access and team                                                             */
/* -------------------------------------------------------------------------- */

export type AdminRole = 'SUPER_ADMIN' | 'OPERATIONS' | 'SUPPORT' | 'VIEWER';

export type AdminPermission =
  | 'overview.view'
  | 'users.view'
  | 'users.manage'
  | 'verifications.manage'
  | 'operations.view'
  | 'operations.manage'
  | 'catalogue.manage'
  | 'waitlist.view'
  | 'settings.manage'
  | 'team.manage'
  | 'audit.view';

export interface AdminAccess {
  id: string;
  /** Null for an admin nobody has given a role yet; they can do nothing. */
  adminRole: AdminRole | null;
  permissions: AdminPermission[];
}

export interface AdminRoleInfo {
  role: AdminRole;
  label: string;
  description: string;
  permissions: AdminPermission[];
}

export interface AdminTeamMember {
  id: string;
  username: string;
  email: string;
  avatar?: string | null;
  adminRole: AdminRole | null;
  status: string;
  lastLoginAt?: IsoDateTime | null;
  createdAt: IsoDateTime;
}

/* -------------------------------------------------------------------------- */
/* Overview                                                                    */
/* -------------------------------------------------------------------------- */

export type OverviewDays = 7 | 30 | 90;

export interface AdminOverviewDay {
  /** YYYY-MM-DD, cut at midnight in Lagos. */
  date: string;
  signups: number;
  jobs: number;
  shoppingRequests: number;
}

export interface AdminOverview {
  days: number;
  users: {
    total: number;
    new: number;
    active: number;
    suspended: number;
    byRole: Record<string, number>;
  };
  supply: {
    handymenVerified: number;
    handymenPending: number;
    shoppersApproved: number;
    shoppersPending: number;
    shoppersOnline: number;
  };
  jobs: {
    created: number;
    hired: number;
    completed: number;
    openWithoutApplications: number;
    byStatus: Record<string, number>;
  };
  shopping: {
    created: number;
    withOffers: number;
    orders: number;
    /** Quoted, not paid: payments aren't live yet. */
    orderValue: Naira;
    serviceCharge: Naira;
    requestsByStatus: Record<string, number>;
    ordersByState: Record<string, number>;
  };
  customers: { posting: number; repeat: number };
  waitlist: { total: number; new: number };
  daily: AdminOverviewDay[];
}

/* -------------------------------------------------------------------------- */
/* Users                                                                       */
/* -------------------------------------------------------------------------- */

export type AccountRole = 'CUSTOMER' | 'HANDYMAN' | 'PERSONAL_SHOPPER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'INACTIVE';

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  phone?: string | null;
  avatar?: string | null;
  role: AccountRole;
  adminRole?: AdminRole | null;
  status: AccountStatus;
  emailVerified: boolean;
  provider: 'LOCAL' | 'GOOGLE';
  onboardedAt?: IsoDateTime | null;
  lastLoginAt?: IsoDateTime | null;
  createdAt: IsoDateTime;
  deletedAt?: IsoDateTime | null;
}

export interface AdminUserDetail extends AdminUser {
  handymanProfile?: {
    id: string;
    verificationStatus: VerificationStatus;
    location?: string | null;
    yearsOfExperience?: number | null;
    _count: { assignedRequests: number; applications: number };
  } | null;
  shopperProfile?: {
    id: string;
    accountState: ShopperAccountState;
    displayName?: string | null;
    isOnline: boolean;
    completedOrders: number;
    _count: { offers: number; orders: number };
  } | null;
  _count: {
    customerServiceRequests: number;
    shoppingRequests: number;
    shopperOrdersAsCustomer: number;
  };
  /** Jobs, lists and orders still in progress; the role can't change until it is 0. */
  openWork: number;
}

/* -------------------------------------------------------------------------- */
/* Jobs and shopping                                                           */
/* -------------------------------------------------------------------------- */

export interface AdminPerson {
  id: string;
  username: string;
  email: string;
  phone?: string | null;
}

interface HandymanRef {
  id: string;
  user: AdminPerson;
}

interface ShopperRef {
  id: string;
  displayName?: string | null;
  user: AdminPerson;
}

interface PlaceRef {
  id: string;
  name: string;
  city?: string | null;
  state?: string | null;
}

export interface AdminJob {
  id: string;
  title: string;
  description: string;
  location: string;
  budgetMin?: string | number | null;
  budgetMax?: string | number | null;
  status: ServiceRequestStatus;
  completedAt?: IsoDateTime | null;
  cancelledAt?: IsoDateTime | null;
  createdAt: IsoDateTime;
  customer: AdminPerson;
  category: { id: string; name: string };
  assignedHandyman?: HandymanRef | null;
  _count: { applications: number };
}

export interface AdminJobDetail extends AdminJob {
  applications: Array<{
    id: string;
    coverMessage?: string | null;
    proposedRate?: string | number | null;
    status: string;
    createdAt: IsoDateTime;
    handymanProfile: HandymanRef;
  }>;
}

export interface AdminShoppingRequest {
  id: string;
  reference: string;
  status: ShoppingRequestStatus;
  handoffArea?: string | null;
  deliveryAddress: string;
  note?: string | null;
  estimatedGoodsBudget: Naira;
  estimate: ShoppingEstimate;
  offerDeadline: IsoDateTime;
  cancelledAt?: IsoDateTime | null;
  createdAt: IsoDateTime;
  customer: AdminPerson;
  shoppingLocation: PlaceRef;
  _count: { items: number; offers: number };
}

export interface AdminShoppingRequestDetail extends AdminShoppingRequest {
  items: Array<{
    id: string;
    name: string;
    brand: string;
    size: string;
    quantity: number;
    unit: string;
    estimatedUnitPrice: Naira;
    notes?: string | null;
    category?: { id: string; name: string } | null;
  }>;
  offers: Array<{
    id: string;
    state: OfferState;
    shopperFee: Naira;
    etaMinutes: number;
    note?: string | null;
    expiresAt: IsoDateTime;
    createdAt: IsoDateTime;
    shopperProfile: ShopperRef;
  }>;
  orders: Array<{ id: string; reference: string; state: OrderState; createdAt: IsoDateTime }>;
}

export interface AdminShoppingOrder {
  id: string;
  reference: string;
  state: OrderState;
  handoffArea?: string | null;
  financials: OfferBreakdown;
  shopperAcceptedAt?: IsoDateTime | null;
  shoppingStartedAt?: IsoDateTime | null;
  cancelledAt?: IsoDateTime | null;
  cancelledBy?: string | null;
  cancelReason?: string | null;
  createdAt: IsoDateTime;
  customer: AdminPerson;
  shopperProfile: ShopperRef;
  shoppingLocation: PlaceRef;
  request: { id: string; reference: string };
  _count: { items: number };
}

export interface AdminShoppingOrderDetail extends AdminShoppingOrder {
  items: Array<{
    id: string;
    name: string;
    brand: string;
    size: string;
    quantity: number;
    unit: string;
    state: OrderItemState;
    customerEstimatedPrice: Naira;
    finalPurchasePrice?: Naira | null;
  }>;
  events: Array<{
    id: string;
    type: string;
    actorRole?: string | null;
    createdAt: IsoDateTime;
  }>;
}

/* -------------------------------------------------------------------------- */
/* Catalogue                                                                   */
/* -------------------------------------------------------------------------- */

export type CatalogueKind =
  | 'service-categories'
  | 'shopping-categories'
  | 'markets'
  | 'extra-services';

export interface CatalogueItem {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  city?: string | null;
  state?: string | null;
  fee?: Naira | null;
  isActive: boolean;
  providers: number;
  /** Null when the API has no usage count for this kind. */
  uses: number | null;
  updatedAt: IsoDateTime;
}

/** POST sends every filled field, PATCH only the changed ones. `''` clears a text field. */
export interface CataloguePayload {
  name?: string;
  description?: string;
  icon?: string;
  city?: string;
  state?: string;
  fee?: Naira | null;
  isActive?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Records                                                                     */
/* -------------------------------------------------------------------------- */

export type WaitlistRole = 'USER' | 'HANDYMAN' | 'SHOPPER';

export interface WaitlistEntry {
  id: string;
  fullName: string;
  email: string;
  city: string;
  role: WaitlistRole;
  howFindHelp?: string | null;
  firstService?: string | null;
  frustration?: string | null;
  mainSkill?: string | null;
  willingToPay?: string | null;
  monthlyBudget?: string | null;
  usedOwnMoney?: string | null;
  maxSpendingAmount?: string | null;
  payoutSpeed?: string | null;
  createdAt: IsoDateTime;
}

export interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
  createdAt: IsoDateTime;
  user: { id: string; username: string; email: string; role: AccountRole };
}

/* -------------------------------------------------------------------------- */
/* List parameters                                                             */
/* -------------------------------------------------------------------------- */

/** Query string of a list; empty values are left out. */
export type AdminListParams = Record<string, string | number | null | undefined>;
