import { z } from 'zod';
import type { OrderState } from '@/types/shopper';
import type {
  CreateShoppingRequestPayload,
  CustomerShoppingItem,
  CustomerShoppingRequest,
  OfferBreakdown,
  ShoppingEstimate,
  ShoppingRequestStatus,
} from '@/types/shopping';

/* -------------------------------------------------------------------------- */
/* The form                                                                    */
/* -------------------------------------------------------------------------- */

export const MAX_ITEMS = 50;

/**
 * The API requires a brand and a size, but tomatoes have neither. A blank field
 * is sent as this and hidden again wherever an item is shown.
 */
export const ANY = 'Any';

export const UNITS = [
  'piece',
  'kg',
  'basket',
  'bag',
  'bunch',
  'paint bucket',
  'derica',
  'mudu',
  'litre',
  'pack',
  'carton',
  'tin',
  'bottle',
] as const;

const wholeNumber = (message: string, max: number) =>
  z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= max, {
      message,
    });

const MAX_PRICE = 100_000_000;
const PRICE_MESSAGE = 'Enter a price in naira, numbers only';

export const shoppingItemSchema = z
  .object({
    name: z.string().trim().min(1, 'Name the item').max(150, 'Keep this under 150 characters'),
    quantity: wholeNumber('Enter a whole number, 1 or more', 10_000),
    unit: z.string().trim().min(1, 'Choose a unit').max(30, 'Keep this under 30 characters'),
    estimatedUnitPrice: wholeNumber(PRICE_MESSAGE, MAX_PRICE),
    brand: z.string().trim().max(100, 'Keep this under 100 characters'),
    size: z.string().trim().max(50, 'Keep this under 50 characters'),
    categoryId: z.string(),
    notes: z.string().trim().max(500, 'Keep this under 500 characters'),
    substitutionPreference: z.enum(['REFUND', 'SIMILAR_UP_TO']),
    maxSubstitutePrice: z.string().trim(),
  })
  .superRefine((item, ctx) => {
    if (item.substitutionPreference !== 'SIMILAR_UP_TO') return;
    const max = item.maxSubstitutePrice;
    if (!/^\d+$/.test(max) || Number(max) < 1 || Number(max) > MAX_PRICE) {
      ctx.addIssue({ code: 'custom', path: ['maxSubstitutePrice'], message: PRICE_MESSAGE });
    } else if (Number(max) < Number(item.estimatedUnitPrice)) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxSubstitutePrice'],
        message: 'This can’t be lower than your price for the item',
      });
    }
  });

export const shoppingRequestSchema = z.object({
  locationId: z.string().min(1, 'Choose a market'),
  items: z
    .array(shoppingItemSchema)
    .min(1, 'Add at least one item')
    .max(MAX_ITEMS, `A list can have up to ${MAX_ITEMS} items`),
  address: z
    .string()
    .trim()
    .min(5, 'Enter the address to deliver to')
    .max(500, 'Keep the address under 500 characters'),
  handoffArea: z
    .string()
    .trim()
    .min(2, 'Enter your area so shoppers know how far it is')
    .max(100, 'Keep the area under 100 characters'),
  note: z.string().trim().max(1000, 'Keep the note under 1,000 characters'),
});

export type ShoppingRequestFormValues = z.infer<typeof shoppingRequestSchema>;
export type ShoppingItemFormValues = ShoppingRequestFormValues['items'][number];

export const emptyItem = (): ShoppingItemFormValues => ({
  name: '',
  quantity: '1',
  unit: 'piece',
  estimatedUnitPrice: '',
  brand: '',
  size: '',
  categoryId: '',
  notes: '',
  substitutionPreference: 'REFUND',
  maxSubstitutePrice: '',
});

export function toCreatePayload(values: ShoppingRequestFormValues): CreateShoppingRequestPayload {
  return {
    locationId: values.locationId,
    deliveryAddress: { text: values.address },
    handoffArea: values.handoffArea,
    note: values.note || undefined,
    items: values.items.map((item) => ({
      name: item.name,
      brand: item.brand || ANY,
      size: item.size || ANY,
      quantity: Number(item.quantity),
      unit: item.unit,
      estimatedUnitPrice: Number(item.estimatedUnitPrice),
      notes: item.notes || undefined,
      categoryId: item.categoryId || undefined,
      substitutionPreference: item.substitutionPreference,
      maxSubstitutePrice:
        item.substitutionPreference === 'SIMILAR_UP_TO'
          ? Number(item.maxSubstitutePrice)
          : undefined,
    })),
  };
}

const withoutAny = (value: string) => (value === ANY ? '' : value);

/** Turns an earlier request back into form values, for "shop this list again". */
export function toFormValues(request: CustomerShoppingRequest): ShoppingRequestFormValues {
  return {
    locationId: request.shoppingLocation.id,
    address: request.deliveryAddress.text,
    handoffArea: request.handoffArea ?? '',
    note: request.note ?? '',
    items: request.items.map((item) => ({
      name: item.name,
      quantity: String(item.quantity),
      unit: item.unit,
      estimatedUnitPrice: String(item.estimatedUnitPrice),
      brand: withoutAny(item.brand),
      size: withoutAny(item.size),
      categoryId: item.category?.id ?? '',
      notes: item.notes ?? '',
      substitutionPreference: item.substitutionPreference,
      maxSubstitutePrice: item.maxSubstitutePrice ? String(item.maxSubstitutePrice) : '',
    })),
  };
}

/**
 * Sum of the customer's own guesses while they type. Not a quote: fees, VAT and
 * every stored total come from the API.
 */
export function listSubtotal(
  items: Array<Partial<Pick<ShoppingItemFormValues, 'quantity' | 'estimatedUnitPrice'>>>
): number {
  return items.reduce((sum, item) => {
    const line = Number(item?.quantity) * Number(item?.estimatedUnitPrice);
    return Number.isFinite(line) ? sum + line : sum;
  }, 0);
}

/* -------------------------------------------------------------------------- */
/* Display                                                                     */
/* -------------------------------------------------------------------------- */

/** "2 basket · Peak · 400g", leaving out a brand or size that doesn't matter. */
export function describeItem(
  item: Pick<CustomerShoppingItem, 'quantity' | 'unit'> & { brand?: string; size?: string }
): string {
  return [`${item.quantity} ${item.unit}`, item.brand, item.size]
    .filter((part) => part && part !== ANY)
    .join(' · ');
}

export const SHOPPING_TABS: Array<{ id: string; label: string; status?: ShoppingRequestStatus }> = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open', status: 'OPEN' },
  { id: 'assigned', label: 'Shopper chosen', status: 'ASSIGNED' },
  { id: 'expired', label: 'Expired', status: 'EXPIRED' },
  { id: 'cancelled', label: 'Cancelled', status: 'CANCELLED' },
];

const STATUS: Record<ShoppingRequestStatus, { label: string; tone: string }> = {
  OPEN: { label: 'Open for offers', tone: 'bg-surface-muted text-body' },
  ASSIGNED: {
    label: 'Shopper chosen',
    tone: 'bg-green-500/10 text-green-600 dark:text-green-400',
  },
  EXPIRED: { label: 'Expired', tone: 'bg-surface-muted text-body' },
  CANCELLED: { label: 'Cancelled', tone: 'bg-destructive/10 text-destructive' },
};

export function shoppingStatus(status: ShoppingRequestStatus): { label: string; tone: string } {
  return STATUS[status] ?? { label: status, tone: 'bg-surface-muted text-body' };
}

/** The order states in the customer's words; the shopper's labels differ. */
const ORDER_STATE_LABELS: Record<OrderState, string> = {
  ASSIGNED: 'Waiting for the shopper to confirm',
  SHOPPER_ACCEPTED: 'Shopper confirmed',
  SHOPPING_STARTED: 'Shopping now',
  AWAITING_APPROVAL: 'Needs your approval',
  PREPARATION: 'Preparing your items',
  RECEIPT_PENDING: 'Adding the receipt',
  SHOPPING_COMPLETED: 'Shopping done',
  READY_FOR_HANDOFF: 'Ready for delivery',
  IN_TRANSIT: 'On the way',
  COMPLETED: 'Delivered',
  CANCELLED: 'Cancelled',
};

/** The stages a customer follows, in order. */
export const ORDER_STEPS = ['Chosen', 'Confirmed', 'Shopping', 'Delivery', 'Delivered'] as const;

const STEP_FOR_STATE: Record<OrderState, number> = {
  ASSIGNED: 0,
  SHOPPER_ACCEPTED: 1,
  SHOPPING_STARTED: 2,
  AWAITING_APPROVAL: 2,
  PREPARATION: 2,
  RECEIPT_PENDING: 2,
  SHOPPING_COMPLETED: 3,
  READY_FOR_HANDOFF: 3,
  IN_TRANSIT: 3,
  // Past the last step, so every stage shows as done.
  COMPLETED: ORDER_STEPS.length,
  CANCELLED: -1,
};

/** The stage an order is at; earlier stages are done. */
export const orderStepIndex = (state: OrderState): number => STEP_FOR_STATE[state] ?? -1;

export function customerOrderLabel(state: OrderState): string {
  return ORDER_STATE_LABELS[state] ?? state;
}

type Row = { label: string; value: number; emphasis?: boolean };

export function estimateRows(estimate: ShoppingEstimate): Row[] {
  return [
    { label: 'Your items (estimate)', value: estimate.estimatedGoodsCost },
    { label: 'Delivery', value: estimate.deliveryFee },
    { label: 'Service charge', value: estimate.platformFee },
    { label: 'VAT', value: estimate.vatOrTax },
    { label: 'Total before shopper’s fee', value: estimate.estimatedTotal, emphasis: true },
  ];
}

export function offerRows(financials: OfferBreakdown): Row[] {
  return [
    { label: 'Your items (estimate)', value: financials.estimatedGoodsCost },
    { label: 'Shopper’s fee', value: financials.shopperFee },
    { label: 'Delivery', value: financials.deliveryFee },
    { label: 'Service charge', value: financials.platformFee },
    { label: 'VAT', value: financials.vatOrTax },
    { label: 'Total', value: financials.customerTotal, emphasis: true },
  ];
}

/** "12 min", "3 hr", "2 days", or null once the moment has passed. */
export function timeLeft(iso: string, now: number = Date.now()): string | null {
  const minutes = Math.ceil((new Date(iso).getTime() - now) / 60_000);
  if (!(minutes > 0)) return null;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hr`;
  return `${Math.round(hours / 24)} days`;
}
