import { toNumber } from './handyman-adapters';
import {
  canCancel,
  canConfirmCompletion,
  canEdit,
  canHire,
  formatBudget,
  showsHandymanContact,
} from './customer-adapters';

describe('toNumber', () => {
  it('reads Prisma Decimal strings as numbers', () => {
    expect(toNumber('5000.00')).toBe(5000);
    expect(toNumber('0')).toBe(0);
  });

  it('passes numbers through and rejects junk', () => {
    expect(toNumber(1500)).toBe(1500);
    expect(toNumber('')).toBeUndefined();
    expect(toNumber('abc')).toBeUndefined();
    expect(toNumber(null)).toBeUndefined();
    expect(toNumber(undefined)).toBeUndefined();
  });
});

describe('formatBudget', () => {
  it('formats a range, a single bound, or nothing', () => {
    expect(formatBudget(5000, 8000)).toMatch(/5,000.*8,000/);
    expect(formatBudget(5000, 5000)).not.toContain('–');
    expect(formatBudget(5000, undefined)).toMatch(/^From /);
    expect(formatBudget(undefined, 8000)).toMatch(/^Up to /);
    expect(formatBudget(undefined, undefined)).toBe('Not specified');
  });
});

describe('customer actions by status', () => {
  it('only allows editing and hiring while OPEN', () => {
    expect(canEdit('OPEN')).toBe(true);
    expect(canHire('OPEN')).toBe(true);
    for (const status of ['ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']) {
      expect(canEdit(status)).toBe(false);
      expect(canHire(status)).toBe(false);
    }
  });

  it('allows cancelling only before work starts', () => {
    expect(canCancel('OPEN')).toBe(true);
    expect(canCancel('ASSIGNED')).toBe(true);
    expect(canCancel('IN_PROGRESS')).toBe(false);
    expect(canCancel('AWAITING_CONFIRMATION')).toBe(false);
    expect(canCancel('COMPLETED')).toBe(false);
  });

  it('confirms completion only once the handyman has marked it done', () => {
    expect(canConfirmCompletion('AWAITING_CONFIRMATION')).toBe(true);
    expect(canConfirmCompletion('IN_PROGRESS')).toBe(false);
    expect(canConfirmCompletion('ASSIGNED')).toBe(false);
  });

  it('never shows handyman contact before hiring', () => {
    expect(showsHandymanContact('OPEN')).toBe(false);
    expect(showsHandymanContact('CANCELLED')).toBe(false);
    expect(showsHandymanContact('ASSIGNED')).toBe(true);
    expect(showsHandymanContact('AWAITING_CONFIRMATION')).toBe(true);
  });
});
