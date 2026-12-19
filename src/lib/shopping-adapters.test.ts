import {
  parseOffer,
  shoppingRequestSchema,
  type ShoppingRequestFormValues,
} from './validations/shopping';
import {
  describeItem,
  emptyItem,
  listSubtotal,
  timeLeft,
  toCreatePayload,
  toFormValues,
} from './shopping-adapters';
import type { CustomerShoppingRequest } from '@/types/shopping';

const values = (item = {}): ShoppingRequestFormValues => ({
  locationId: 'loc-1',
  address: '12 Admiralty Way',
  handoffArea: 'Lekki Phase 1',
  note: '',
  items: [{ ...emptyItem(), name: 'Tomatoes', estimatedUnitPrice: '4500', ...item }],
});

describe('toCreatePayload', () => {
  it('fills the brand and size the API requires and leaves out blank optionals', () => {
    const payload = JSON.parse(JSON.stringify(toCreatePayload(values())));
    expect(payload).toEqual({
      locationId: 'loc-1',
      deliveryAddress: { text: '12 Admiralty Way' },
      handoffArea: 'Lekki Phase 1',
      items: [
        {
          name: 'Tomatoes',
          brand: 'Any',
          size: 'Any',
          quantity: 1,
          unit: 'piece',
          estimatedUnitPrice: 4500,
          substitutionPreference: 'REFUND',
        },
      ],
    });
  });

  it('never sends a substitute price for an item that should be left out', () => {
    const payload = toCreatePayload(values({ maxSubstitutePrice: '5000' }));
    expect(payload.items[0].maxSubstitutePrice).toBeUndefined();
  });
});

describe('shoppingRequestSchema', () => {
  const similar = (max: string) =>
    values({ substitutionPreference: 'SIMILAR_UP_TO', maxSubstitutePrice: max });

  it('needs a substitute price that is not below the item price', () => {
    expect(shoppingRequestSchema.safeParse(similar('')).success).toBe(false);
    expect(shoppingRequestSchema.safeParse(similar('4499')).success).toBe(false);
    expect(shoppingRequestSchema.safeParse(similar('4500')).success).toBe(true);
  });

  it.each(['0', '-1', '1.5', 'two'])('rejects a quantity of %s', (quantity) => {
    expect(shoppingRequestSchema.safeParse(values({ quantity })).success).toBe(false);
  });
});

it('copies an earlier request into the form, hiding the placeholder brand and size', () => {
  const request = {
    shoppingLocation: { id: 'loc-1', name: 'Mile 12 Market' },
    deliveryAddress: { text: '12 Admiralty Way' },
    handoffArea: 'Lekki Phase 1',
    items: [
      {
        id: 'i1',
        name: 'Tomatoes',
        brand: 'Any',
        size: 'Any',
        quantity: 1,
        unit: 'piece',
        estimatedUnitPrice: 4500,
        substitutionPreference: 'REFUND',
      },
    ],
  } as unknown as CustomerShoppingRequest;
  expect(toFormValues(request)).toEqual(values());
});

it('ignores unfinished rows in the running estimate', () => {
  expect(
    listSubtotal([
      { quantity: '2', estimatedUnitPrice: '500' },
      { quantity: '1', estimatedUnitPrice: 'abc' },
      { quantity: '3', estimatedUnitPrice: '' },
    ])
  ).toBe(1000);
});

it('describes an item without its placeholder brand and size', () => {
  expect(describeItem({ quantity: 2, unit: 'basket', brand: 'Any', size: 'Any' })).toBe('2 basket');
  expect(describeItem({ quantity: 1, unit: 'tin', brand: 'Peak', size: '400g' })).toBe(
    '1 tin · Peak · 400g'
  );
});

it('counts down, and returns null once the time has passed', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  expect(timeLeft('2026-12-16T12:29:30Z', now)).toBe('30 min');
  expect(timeLeft('2026-12-17T12:00:00Z', now)).toBe('24 hr');
  expect(timeLeft('2026-12-16T12:00:00Z', now)).toBeNull();
});

describe('parseOffer', () => {
  const range = { min: 500, max: 5000 };
  it('builds only the fields the API accepts', () => {
    const { payload } = parseOffer({ fee: '1500', eta: '45', note: ' ' }, range);
    expect(JSON.parse(JSON.stringify(payload))).toEqual({ shopperFee: 1500, etaMinutes: 45 });
  });
  it('rejects a fee outside the range and a missing start time', () => {
    const { payload, errors } = parseOffer({ fee: '499', eta: '', note: '' }, range);
    expect(payload).toBeNull();

    expect(errors).toEqual({
      fee: expect.stringContaining('must be between'),
      eta: 'Enter a number of minutes from 1 to 1440',
    });
  });
});
