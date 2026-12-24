import { apiClient } from './api-client';
import { requireUuid } from './uuid';
import type { ApiSuccessResponse } from '@/types/auth';
import type { PaginatedResponse } from '@/types/handyman';
import type {
  AccountRole,
  AdminAccess,
  AdminJob,
  AdminJobDetail,
  AdminListParams,
  AdminOverview,
  AdminPermission,
  AdminRole,
  AdminRoleInfo,
  AdminShoppingOrder,
  AdminShoppingOrderDetail,
  AdminShoppingRequest,
  AdminShoppingRequestDetail,
  AdminTeamMember,
  AdminUser,
  AdminUserDetail,
  AuditEntry,
  CatalogueItem,
  CatalogueKind,
  CataloguePayload,
  OverviewDays,
  WaitlistEntry,
} from '@/types/admin-console';

/* -------------------------------------------------------------------------- */
/* API                                                                         */
/* -------------------------------------------------------------------------- */

const auth = { auth: true } as const;

async function getOne<T>(path: string): Promise<T> {
  return (await apiClient.get<ApiSuccessResponse<T>>(`/admin/${path}`, auth)).data;
}

async function getList<T>(path: string, params: AdminListParams): Promise<PaginatedResponse<T>> {
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query[key] = String(value);
  }
  const response = await apiClient.get<PaginatedResponse<T>>(`/admin/${path}`, {
    ...auth,
    params: query,
  });
  return { ...response, data: response.data ?? [] };
}

async function patch<T>(path: string, body: unknown = {}): Promise<T> {
  return (await apiClient.patch<ApiSuccessResponse<T>>(`/admin/${path}`, body, auth)).data;
}

/** Every `/admin/*` route of the console. The API checks the admin role on each of them. */
export const adminConsoleService = {
  access: () => getOne<AdminAccess>('access'),
  overview: (days: OverviewDays) => getOne<AdminOverview>(`overview?days=${days}`),

  users: (params: AdminListParams) => getList<AdminUser>('users', params),
  user: async (id: string) => getOne<AdminUserDetail>(`users/${requireUuid(id)}`),
  suspendUser: async (id: string, reason: string) =>
    patch<AdminUserDetail>(`users/${requireUuid(id)}/suspend`, { reason }),
  reactivateUser: async (id: string) =>
    patch<AdminUserDetail>(`users/${requireUuid(id)}/reactivate`),
  changeUserRole: async (id: string, role: AccountRole) =>
    patch<AdminUserDetail>(`users/${requireUuid(id)}/role`, { role }),
  closeUser: async (id: string, reason: string) =>
    patch<AdminUserDetail>(`users/${requireUuid(id)}/close`, { reason }),
  restoreUser: async (id: string) => patch<AdminUserDetail>(`users/${requireUuid(id)}/restore`),

  team: () => getOne<{ members: AdminTeamMember[]; roles: AdminRoleInfo[] }>('team'),
  addTeamMember: async (email: string, adminRole: AdminRole): Promise<AdminTeamMember> =>
    (
      await apiClient.post<ApiSuccessResponse<AdminTeamMember>>(
        '/admin/team',
        { email, adminRole },
        auth
      )
    ).data,
  changeTeamRole: async (id: string, adminRole: AdminRole) =>
    patch<AdminTeamMember>(`team/${requireUuid(id)}/role`, { adminRole }),
  removeTeamMember: async (id: string) =>
    apiClient.delete<unknown>(`/admin/team/${requireUuid(id)}`, auth),

  jobs: (params: AdminListParams) => getList<AdminJob>('jobs', params),
  job: async (id: string) => getOne<AdminJobDetail>(`jobs/${requireUuid(id)}`),
  cancelJob: async (id: string, reason: string) =>
    patch<AdminJobDetail>(`jobs/${requireUuid(id)}/cancel`, { reason }),

  shoppingRequests: (params: AdminListParams) =>
    getList<AdminShoppingRequest>('shopping-requests', params),
  shoppingRequest: async (id: string) =>
    getOne<AdminShoppingRequestDetail>(`shopping-requests/${requireUuid(id)}`),
  shoppingOrders: (params: AdminListParams) =>
    getList<AdminShoppingOrder>('shopping-orders', params),
  shoppingOrder: async (id: string) =>
    getOne<AdminShoppingOrderDetail>(`shopping-orders/${requireUuid(id)}`),

  catalogue: (kind: CatalogueKind) => getOne<CatalogueItem[]>(`catalogue/${kind}`),
  createCatalogueItem: (kind: CatalogueKind, payload: CataloguePayload) =>
    apiClient.post<unknown>(`/admin/catalogue/${kind}`, payload, auth),
  updateCatalogueItem: async (kind: CatalogueKind, id: string, payload: CataloguePayload) =>
    patch<unknown>(`catalogue/${kind}/${requireUuid(id)}`, payload),

  waitlist: (params: AdminListParams) => getList<WaitlistEntry>('waitlist', params),
  auditLogs: (params: AdminListParams) => getList<AuditEntry>('audit-logs', params),
  auditActions: () => getOne<string[]>('audit-logs/actions'),
};

/* -------------------------------------------------------------------------- */
/* Access                                                                      */
/* -------------------------------------------------------------------------- */

export const PERMISSION_LABELS: Record<AdminPermission, string> = {
  'overview.view': 'See the overview',
  'users.view': 'Look up users',
  'users.manage': 'Suspend users and change their role',
  'verifications.manage': 'Review handymen and shoppers',
  'operations.view': 'See jobs and shopping orders',
  'operations.manage': 'Cancel jobs',
  'catalogue.manage': 'Edit categories and markets',
  'waitlist.view': 'See the waitlist',
  'settings.manage': 'Change fees and feature flags',
  'team.manage': 'Manage the admin team',
  'audit.view': 'See the activity log',
};

const ROUTE_PERMISSIONS: ReadonlyArray<[prefix: string, permission: AdminPermission]> = [
  ['/admin/users', 'users.view'],
  ['/admin/verifications', 'verifications.manage'],
  ['/admin/shoppers', 'verifications.manage'],
  ['/admin/jobs', 'operations.view'],
  ['/admin/shopping-config', 'settings.manage'],
  ['/admin/shopping', 'operations.view'],
  ['/admin/catalogue', 'catalogue.manage'],
  ['/admin/waitlist', 'waitlist.view'],
  ['/admin/team', 'team.manage'],
  ['/admin/activity', 'audit.view'],
  ['/admin/feature-flags', 'settings.manage'],
];

/** The permission a page needs, or null for the ones open to every admin. */
export function permissionForPath(pathname: string): AdminPermission | null {
  if (pathname === '/admin') return 'overview.view';
  const match = ROUTE_PERMISSIONS.find(
    ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  return match?.[1] ?? null;
}

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  SUPER_ADMIN: 'Super admin',
  OPERATIONS: 'Operations',
  SUPPORT: 'Support',
  VIEWER: 'Viewer',
};

export const adminRoleLabel = (role?: AdminRole | null): string =>
  role ? (ADMIN_ROLE_LABELS[role] ?? role) : 'No admin role';

/* -------------------------------------------------------------------------- */
/* Labels                                                                      */
/* -------------------------------------------------------------------------- */

/** "SHOPPER_ACCEPTED" → "Shopper accepted". */
export function humanise(value: string): string {
  const words = value.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const GOOD = 'bg-green-500/10 text-green-600 dark:text-green-400';
const BAD = 'bg-destructive/10 text-destructive';
const WAITING = 'bg-accent-yellow-soft text-accent-yellow-foreground';
const ACTIVE = 'bg-brand/10 text-brand';
const QUIET = 'bg-surface-muted text-body';

export interface Chip {
  label: string;
  tone: string;
}

export interface FilterOption {
  /** Empty for "All". */
  value: string;
  label: string;
}

const withAll = (options: Record<string, string>): FilterOption[] => [
  { value: '', label: 'All' },
  ...Object.entries(options).map(([value, label]) => ({ value, label })),
];

export const ACCOUNT_ROLE_LABELS: Record<AccountRole, string> = {
  CUSTOMER: 'Customer',
  HANDYMAN: 'Handyman',
  PERSONAL_SHOPPER: 'Personal shopper',
  ADMIN: 'Admin',
};
export const ACCOUNT_ROLE_FILTERS = withAll({
  CUSTOMER: 'Customers',
  HANDYMAN: 'Handymen',
  PERSONAL_SHOPPER: 'Personal shoppers',
  ADMIN: 'Admins',
});

export const accountRoleLabel = (role: string): string =>
  ACCOUNT_ROLE_LABELS[role as AccountRole] ?? humanise(role);

export const ACCOUNT_STATUS_FILTERS: FilterOption[] = [
  { value: '', label: 'Any status' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING', label: 'Email not verified' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'CLOSED', label: 'Closed' },
];

/** A closed account keeps its last status, so being closed wins. */
export function accountChip(user: { status: string; deletedAt?: string | null }): Chip {
  if (user.deletedAt) return { label: 'Closed', tone: BAD };
  switch (user.status) {
    case 'ACTIVE':
      return { label: 'Active', tone: GOOD };
    case 'SUSPENDED':
      return { label: 'Suspended', tone: BAD };
    case 'PENDING':
      return { label: 'Email not verified', tone: WAITING };
    default:
      return { label: humanise(user.status), tone: QUIET };
  }
}

const JOB_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Open',
  ASSIGNED: 'Handyman hired',
  IN_PROGRESS: 'In progress',
  AWAITING_CONFIRMATION: 'Waiting for customer',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};
export const JOB_FILTERS = withAll(JOB_STATUS_LABELS);

export function jobChip(status: string): Chip {
  const label = JOB_STATUS_LABELS[status] ?? humanise(status);
  if (status === 'COMPLETED') return { label, tone: GOOD };
  if (status === 'CANCELLED') return { label, tone: BAD };
  if (status === 'IN_PROGRESS' || status === 'AWAITING_CONFIRMATION')
    return { label, tone: WAITING };
  if (status === 'ASSIGNED') return { label, tone: ACTIVE };
  return { label, tone: QUIET };
}

/** The customer's price rows, worded for someone who isn't the customer. */
export const neutralRows = <T extends { label: string }>(rows: T[]): T[] =>
  rows.map((row) => ({ ...row, label: row.label.replace(/^Your items/, 'Items') }));

/** The API lets an admin cancel a job at any point before it is finished. */
export const canAdminCancelJob = (status: string): boolean =>
  status !== 'COMPLETED' && status !== 'CANCELLED';

export function applicationChip(status: string): Chip {
  if (status === 'ACCEPTED') return { label: 'Hired', tone: GOOD };
  if (status === 'PENDING') return { label: 'Waiting', tone: ACTIVE };
  return { label: status === 'REJECTED' ? 'Declined' : humanise(status), tone: QUIET };
}

const LIST_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Open for offers',
  ASSIGNED: 'Shopper chosen',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
};
export const SHOPPING_LIST_FILTERS = withAll(LIST_STATUS_LABELS);

export function shoppingListChip(status: string): Chip {
  const label = LIST_STATUS_LABELS[status] ?? humanise(status);
  if (status === 'ASSIGNED') return { label, tone: GOOD };
  if (status === 'CANCELLED') return { label, tone: BAD };
  return { label, tone: status === 'OPEN' ? ACTIVE : QUIET };
}

export function offerChip(state: string): Chip {
  if (state === 'ACCEPTED') return { label: 'Accepted', tone: GOOD };
  if (state === 'PENDING') return { label: 'Waiting', tone: ACTIVE };
  return { label: humanise(state), tone: QUIET };
}

const ORDER_STATE_LABELS: Record<string, string> = {
  ASSIGNED: 'Waiting for shopper',
  SHOPPER_ACCEPTED: 'Shopper accepted',
  SHOPPING_STARTED: 'Shopping',
  AWAITING_APPROVAL: 'Waiting for customer',
  PREPARATION: 'Preparing',
  RECEIPT_PENDING: 'Receipt needed',
  SHOPPING_COMPLETED: 'Shopping done',
  READY_FOR_HANDOFF: 'Ready for delivery',
  IN_TRANSIT: 'On the way',
  COMPLETED: 'Delivered',
  CANCELLED: 'Cancelled',
};
export const ORDER_FILTERS = withAll(ORDER_STATE_LABELS);

export const orderLabel = (state: string): string => ORDER_STATE_LABELS[state] ?? humanise(state);

export const CATALOGUE_KINDS: ReadonlyArray<{
  value: CatalogueKind;
  label: string;
  /** "Add a market" */
  one: string;
  hint: string;
  /** What the API stores besides the name. */
  fields: ReadonlyArray<'description' | 'icon' | 'city' | 'state' | 'fee'>;
  providers: [one: string, many: string];
  uses?: [one: string, many: string];
}> = [
  {
    value: 'service-categories',
    label: 'Handyman services',
    one: 'handyman service',
    hint: 'What customers can post a job for, and what handymen say they do.',
    fields: ['description', 'icon'],
    providers: ['handyman', 'handymen'],
    uses: ['job', 'jobs'],
  },
  {
    value: 'shopping-categories',
    label: 'Shopping categories',
    one: 'shopping category',
    hint: 'Used to match a shopping list to shoppers who know those goods.',
    fields: ['icon'],
    providers: ['shopper', 'shoppers'],
    uses: ['list item', 'list items'],
  },
  {
    value: 'markets',
    label: 'Markets',
    one: 'market',
    hint: 'Where customers can have their shopping done. Add one per place you launch in.',
    fields: ['city', 'state'],
    providers: ['shopper', 'shoppers'],
    uses: ['shopping list', 'shopping lists'],
  },
  {
    value: 'extra-services',
    label: 'Extra services',
    one: 'extra service',
    hint: 'Things shoppers can offer on top of shopping.',
    fields: ['description', 'fee'],
    providers: ['shopper', 'shoppers'],
  },
];

export const plural = (count: number, [one, many]: [string, string]): string =>
  `${count.toLocaleString('en-NG')} ${count === 1 ? one : many}`;

export const WAITLIST_FILTERS = withAll({
  USER: 'Customers',
  HANDYMAN: 'Handymen',
  SHOPPER: 'Shoppers',
});

const WAITLIST_ANSWERS: ReadonlyArray<[key: keyof WaitlistEntry, label: string]> = [
  ['howFindHelp', 'Finds help through'],
  ['firstService', 'Wants first'],
  ['frustration', 'Frustration'],
  ['mainSkill', 'Main skill'],
  ['willingToPay', 'Would pay for leads'],
  ['monthlyBudget', 'Monthly budget'],
  ['usedOwnMoney', 'Has shopped with own money'],
  ['maxSpendingAmount', 'Most they would spend upfront'],
  ['payoutSpeed', 'Wants to be paid'],
];
const FREE_TEXT: ReadonlySet<keyof WaitlistEntry> = new Set(['frustration', 'mainSkill']);
const AMOUNTS: Record<string, string> = {
  BUDGET_1000_3000: '₦1,000 – ₦3,000',
  BUDGET_3000_5000: '₦3,000 – ₦5,000',
  BUDGET_5000_PLUS: '₦5,000 or more',
  UNDER_10000: 'Under ₦10,000',
  AMOUNT_10000_30000: '₦10,000 – ₦30,000',
  AMOUNT_30000_PLUS: '₦30,000 or more',
};

/** The sign-up answers someone gave, skipping the questions their role wasn't asked. */
export function waitlistAnswers(entry: WaitlistEntry): Array<{ label: string; value: string }> {
  return WAITLIST_ANSWERS.flatMap(([key, label]) => {
    const value = entry[key];
    if (!value) return [];
    return [{ label, value: FREE_TEXT.has(key) ? value : (AMOUNTS[value] ?? humanise(value)) }];
  });
}

/* -------------------------------------------------------------------------- */
/* Activity log                                                                */
/* -------------------------------------------------------------------------- */

const ACTION_LABELS: Record<string, string> = {
  USER_SUSPEND: 'Suspended a user',
  USER_REACTIVATE: 'Reactivated a user',
  USER_ROLE_CHANGE: 'Changed a user’s role',
  USER_DELETE: 'Closed an account',
  USER_RESTORE: 'Reopened an account',
  ADMIN_ADDED: 'Added an admin',
  ADMIN_ROLE_CHANGED: 'Changed an admin’s role',
  ADMIN_REMOVED: 'Removed an admin',
  JOB_CANCELLED_BY_ADMIN: 'Cancelled a job',
  HANDYMAN_APPROVE: 'Approved a handyman',
  HANDYMAN_REJECT: 'Rejected a handyman',
  SHOPPER_APPROVE: 'Approved a shopper',
  SHOPPER_REJECT: 'Sent back a shopper application',
  DOCUMENT_REVIEW: 'Reviewed a document',
  DOCUMENT_ACCESS: 'Opened an identity document',
  CATALOGUE_ITEM_CREATED: 'Added to the catalogue',
  CATALOGUE_ITEM_UPDATED: 'Edited the catalogue',
  SHOPPING_CONFIG_UPDATED: 'Changed the shopping configuration',
  FEATURE_FLAG_UPDATED: 'Changed a feature flag',
  SHOPPING_REQUEST_CREATED: 'Posted a shopping list',
  SHOPPING_REQUEST_CANCELLED: 'Cancelled a shopping list',
  SHOPPING_OFFER_SUBMITTED: 'Made an offer',
  SHOPPING_OFFER_WITHDRAWN: 'Withdrew an offer',
  SHOPPING_OFFER_ACCEPTED: 'Accepted an offer',
  SHOPPING_ORDER_CANCELLED: 'Cancelled an order',
  ORDER_SHOPPER_ACCEPTED: 'Confirmed an order',
};

export const actionLabel = (action: string): string => ACTION_LABELS[action] ?? humanise(action);

const ENTITY_PAGES: Record<string, string> = {
  User: '/admin/users',
  HandymanProfile: '/admin/verifications',
  ShopperProfile: '/admin/shoppers',
  ServiceRequest: '/admin/jobs',
  ShoppingRequest: '/admin/shopping/lists',
  ShopperOrder: '/admin/shopping/orders',
};

/** The page of whatever an entry is about, when it has one. */
export function auditHref(entry: Pick<AuditEntry, 'entity' | 'entityId'>): string | null {
  const page = ENTITY_PAGES[entry.entity];
  return page && entry.entityId ? `${page}/${entry.entityId}` : null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isId = (value: unknown): boolean =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(value);

function show(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'none';
  if (typeof value === 'boolean') return value ? 'on' : 'off';
  if (Array.isArray(value)) return value.length ? value.map(show).join(', ') : 'none';
  if (typeof value === 'object') return JSON.stringify(value);
  const text = String(value);
  return /^[A-Z][A-Z_]+$/.test(text) ? humanise(text) : text;
}

const fieldLabel = (key: string): string =>
  key === 'isActive' ? 'Available' : humanise(key.replace(/([a-z])([A-Z])/g, '$1 $2'));

/** The recorded details as short lines: "Delivery fee: 1500 → 2000", "Reason: …". */
export function describeDetails(details: AuditEntry['details']): string[] {
  if (!isRecord(details)) return [];
  const { before, after, from, to, ...rest } = details;
  const lines = Object.entries(rest)
    .filter(([, value]) => !isId(value))
    .map(([key, value]) => `${fieldLabel(key)}: ${show(value)}`);
  if (from !== undefined && to !== undefined) lines.unshift(`${show(from)} → ${show(to)}`);
  else if (to !== undefined) lines.unshift(`Now: ${show(to)}`);
  else if (from !== undefined) lines.unshift(`Was: ${show(from)}`);
  if (isRecord(before) && isRecord(after)) {
    for (const key of Object.keys(after)) {
      lines.push(`${fieldLabel(key)}: ${show(before[key])} → ${show(after[key])}`);
    }
  }
  return lines;
}

/* -------------------------------------------------------------------------- */
/* Numbers and dates                                                           */
/* -------------------------------------------------------------------------- */

export const formatCount = (value: number): string => value.toLocaleString('en-NG');

/** "3 of 4 (75%)", or "—" when there is nothing to take a share of. */
export function formatShare(part: number, whole: number): string {
  if (whole <= 0) return '—';
  return `${formatCount(part)} of ${formatCount(whole)} (${Math.round((part / whole) * 100)}%)`;
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** "16 Dec" for a YYYY-MM-DD day, without shifting it into the viewer's time zone. */
export function formatDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}
