import { z } from 'zod';
import { formatNaira } from '@/lib/shopper-adapters';
import type { SubmitOfferPayload } from '@/types/shopper';

export const MAX_ITEMS = 50;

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

const ETA_MESSAGE = 'Enter a number of minutes from 1 to 1440';
const digits = (message: string) => z.string().trim().regex(/^\d+$/, message).transform(Number);

/** A shopper's bid. The request sets the fee range. */
export const offerSchema = (range?: { min: number; max: number }) =>
  z.object({
    fee: digits('Enter your fee in naira, numbers only').refine(
      (fee) => !range || (fee >= range.min && fee <= range.max),
      range && `Your fee must be between ${formatNaira(range.min)} and ${formatNaira(range.max)}`
    ),
    eta: digits(ETA_MESSAGE).refine((eta) => eta >= 1 && eta <= 1440, ETA_MESSAGE),
    note: z.string().trim().max(500, 'Keep the note under 500 characters'),
  });

/** Checks a bid against the API's rules. `payload` is null until every field is valid. */
export function parseOffer(
  fields: z.input<ReturnType<typeof offerSchema>>,
  range?: { min: number; max: number }
): { payload: SubmitOfferPayload | null; errors: { fee?: string; eta?: string; note?: string } } {
  const result = offerSchema(range).safeParse(fields);
  if (result.success) {
    const { fee, eta, note } = result.data;
    return { payload: { shopperFee: fee, etaMinutes: eta, note: note || undefined }, errors: {} };
  }
  const { fieldErrors } = z.flattenError(result.error);
  return {
    payload: null,
    errors: { fee: fieldErrors.fee?.[0], eta: fieldErrors.eta?.[0], note: fieldErrors.note?.[0] },
  };
}
