import {
  CONFIG_FIELDS,
  describeMinutes,
  diffConfig,
  draftFromConfig,
  formatFieldValue,
  validateConfigDraft,
} from './shopping-config-form';
import type { ShoppingConfig } from '@/types/shopping-config';

const config: ShoppingConfig = {
  minShopperFee: 1000,
  maxShopperFee: 5000,
  deliveryFee: 1500,
  serviceChargePercent: 7.5,
  vatPercent: 7.5,
  priceBufferPercent: 10,
  offerWindowMinutes: 1440,
  shopperAcceptWindowMinutes: 30,
  offerAcceptanceWindowMinutes: 60,
  updatedAt: '2026-11-20T10:00:00.000Z',
  updatedBy: { id: 'u1', username: 'ada' },
};

describe('draftFromConfig', () => {
  it('turns every editable field into a string', () => {
    const draft = draftFromConfig(config);
    expect(Object.keys(draft).sort()).toEqual([...CONFIG_FIELDS].sort());
    expect(draft.serviceChargePercent).toBe('7.5');
    expect(draft.minShopperFee).toBe('1000');
  });
});

describe('diffConfig', () => {
  it('is empty when nothing changed', () => {
    expect(diffConfig(config, draftFromConfig(config))).toEqual({});
  });

  it('returns only changed fields as numbers', () => {
    const draft = { ...draftFromConfig(config), deliveryFee: '2000', vatPercent: '5' };
    expect(diffConfig(config, draft)).toEqual({ deliveryFee: 2000, vatPercent: 5 });
  });

  it('treats equivalent numerals as unchanged', () => {
    const draft = { ...draftFromConfig(config), vatPercent: '7.50', minShopperFee: '1,000' };
    expect(diffConfig(config, draft)).toEqual({});
  });

  it('accepts thousands separators and surrounding spaces', () => {
    const draft = { ...draftFromConfig(config), maxShopperFee: ' 7,500 ' };
    expect(diffConfig(config, draft)).toEqual({ maxShopperFee: 7500 });
  });

  it('rejects misplaced thousands separators instead of reading them as another number', () => {
    for (const bad of ['1,0,0', '1,00', '12,34,567', ',100', '100,', '1,,000']) {
      const draft = { ...draftFromConfig(config), deliveryFee: bad };
      expect(diffConfig(config, draft)).toEqual({});
      expect(validateConfigDraft(draft).deliveryFee).toBeTruthy();
    }
  });

  it('reads trailing zeros after the point as the whole number the server accepts', () => {
    const draft = {
      ...draftFromConfig(config),
      deliveryFee: '2,000.0',
      offerWindowMinutes: '45.00',
    };
    expect(validateConfigDraft(draft).deliveryFee).toBeUndefined();
    expect(validateConfigDraft(draft).offerWindowMinutes).toBeUndefined();
    expect(diffConfig(config, draft)).toMatchObject({ deliveryFee: 2000, offerWindowMinutes: 45 });
    // a real fraction is still refused on a whole-number field
    expect(
      validateConfigDraft({ ...draftFromConfig(config), deliveryFee: '5.1' }).deliveryFee
    ).toMatch(/whole/i);
  });

  it('skips unparseable values instead of sending NaN', () => {
    const draft = { ...draftFromConfig(config), deliveryFee: 'abc', vatPercent: '' };
    expect(diffConfig(config, draft)).toEqual({});
  });
});

describe('validateConfigDraft', () => {
  const ok = draftFromConfig(config);

  it('passes the loaded values', () => {
    expect(validateConfigDraft(ok)).toEqual({});
  });

  it('requires a value', () => {
    expect(validateConfigDraft({ ...ok, deliveryFee: '  ' }).deliveryFee).toMatch(/required/i);
  });

  it('rejects non numbers and negatives', () => {
    expect(validateConfigDraft({ ...ok, deliveryFee: 'x' }).deliveryFee).toBeDefined();
    expect(validateConfigDraft({ ...ok, deliveryFee: '-5' }).deliveryFee).toBeDefined();
    expect(validateConfigDraft({ ...ok, deliveryFee: '1e3' }).deliveryFee).toBeDefined();
  });

  it('requires whole numbers for fees and windows', () => {
    expect(validateConfigDraft({ ...ok, deliveryFee: '10.5' }).deliveryFee).toMatch(/whole/i);
    expect(validateConfigDraft({ ...ok, offerWindowMinutes: '1.5' }).offerWindowMinutes).toMatch(
      /whole/i
    );
  });

  it('bounds fees to 0..1,000,000,000', () => {
    expect(validateConfigDraft({ ...ok, deliveryFee: '0' }).deliveryFee).toBeUndefined();
    expect(validateConfigDraft({ ...ok, deliveryFee: '1000000000' }).deliveryFee).toBeUndefined();
    expect(validateConfigDraft({ ...ok, deliveryFee: '1000000001' }).deliveryFee).toBeDefined();
  });

  it('bounds percentages to 0..100 with at most two decimals', () => {
    expect(validateConfigDraft({ ...ok, vatPercent: '0' }).vatPercent).toBeUndefined();
    expect(validateConfigDraft({ ...ok, vatPercent: '100' }).vatPercent).toBeUndefined();
    expect(validateConfigDraft({ ...ok, vatPercent: '7.55' }).vatPercent).toBeUndefined();
    expect(validateConfigDraft({ ...ok, vatPercent: '100.01' }).vatPercent).toBeDefined();
    expect(validateConfigDraft({ ...ok, vatPercent: '7.555' }).vatPercent).toMatch(/two decimal/i);
  });

  it('bounds windows to 1..43,200 minutes', () => {
    expect(
      validateConfigDraft({ ...ok, offerWindowMinutes: '0' }).offerWindowMinutes
    ).toBeDefined();
    expect(
      validateConfigDraft({ ...ok, offerWindowMinutes: '1' }).offerWindowMinutes
    ).toBeUndefined();
    expect(
      validateConfigDraft({ ...ok, offerWindowMinutes: '43200' }).offerWindowMinutes
    ).toBeUndefined();
    expect(
      validateConfigDraft({ ...ok, offerWindowMinutes: '43201' }).offerWindowMinutes
    ).toBeDefined();
  });

  it('flags min above max on the min field, allows equal', () => {
    const errors = validateConfigDraft({ ...ok, minShopperFee: '9000' });
    expect(errors.minShopperFee).toMatch(/not be more than/i);
    expect(validateConfigDraft({ ...ok, minShopperFee: '5000' })).toEqual({});
  });

  it('does not add the min/max error when either is otherwise invalid', () => {
    const errors = validateConfigDraft({ ...ok, minShopperFee: 'x' });
    expect(errors.minShopperFee).not.toMatch(/not be more than/i);
  });
});

describe('formatting', () => {
  it('formats fees with separators and naira', () => {
    expect(formatFieldValue('deliveryFee', 1500000)).toBe('₦1,500,000');
  });
  it('formats percentages and minutes', () => {
    expect(formatFieldValue('vatPercent', 7.5)).toBe('7.5%');
    expect(formatFieldValue('offerWindowMinutes', 1440)).toBe('1,440 min');
  });
  it('describes minutes in human units', () => {
    expect(describeMinutes(1440)).toBe('1,440 min = 24 h');
    expect(describeMinutes(90)).toBe('90 min = 1 h 30 min');
    expect(describeMinutes(45)).toBe('45 min');
    expect(describeMinutes(2880)).toBe('2,880 min = 2 days');
    expect(describeMinutes(1500)).toBe('1,500 min = 25 h');
    expect(describeMinutes(60)).toBe('60 min = 1 h');
  });
});
