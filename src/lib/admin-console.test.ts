import {
  accountChip,
  auditHref,
  canAdminCancelJob,
  describeDetails,
  formatDay,
  formatShare,
  neutralRows,
  permissionForPath,
  waitlistAnswers,
} from './admin-console';
import type { WaitlistEntry } from '@/types/admin-console';

describe('permissionForPath', () => {
  it.each([
    ['/admin', 'overview.view'],
    ['/admin/users/abc', 'users.view'],
    ['/admin/shopping', 'operations.view'],
    ['/admin/shopping/orders/1', 'operations.view'],
    // Not a page under /admin/shopping, and it needs a stronger permission.
    ['/admin/shopping-config', 'settings.manage'],
    ['/admin/team', 'team.manage'],
    ['/admin/menu', null],
    ['/admin/profile', null],
  ])('%s needs %s', (path, permission) => {
    expect(permissionForPath(path)).toBe(permission);
  });
});

describe('accountChip', () => {
  it('shows a closed account as closed whatever its status was', () => {
    expect(accountChip({ status: 'ACTIVE', deletedAt: '2026-12-01T00:00:00Z' }).label).toBe(
      'Closed'
    );
    expect(accountChip({ status: 'ACTIVE', deletedAt: null }).label).toBe('Active');
    expect(accountChip({ status: 'SUSPENDED' }).label).toBe('Suspended');
  });
});

describe('describeDetails', () => {
  it('reads changes, reasons and before/after values, without ids', () => {
    expect(describeDetails({ from: 'CUSTOMER', to: 'HANDYMAN' })).toEqual(['Customer → Handyman']);
    expect(
      describeDetails({ reason: 'No-show', ownerId: '3de5d2fd-8d8d-4f4a-9c97-594830604048' })
    ).toEqual(['Reason: No-show']);
    expect(
      describeDetails({ before: { isActive: true, fee: 0 }, after: { isActive: false, fee: 500 } })
    ).toEqual(['Available: on → off', 'Fee: 0 → 500']);
    expect(describeDetails(null)).toEqual([]);
  });
});

it('links audit entries only to things that have a page', () => {
  expect(auditHref({ entity: 'User', entityId: 'u1' })).toBe('/admin/users/u1');
  expect(auditHref({ entity: 'ShopperOrder', entityId: 'o1' })).toBe('/admin/shopping/orders/o1');
  expect(auditHref({ entity: 'ShoppingLocation', entityId: 'm1' })).toBeNull();
  expect(auditHref({ entity: 'User', entityId: null })).toBeNull();
});

it('gives a share only when there is something to share', () => {
  expect(formatShare(1, 4)).toBe('1 of 4 (25%)');
  expect(formatShare(0, 0)).toBe('—');
});

it('keeps a day as it is in any time zone', () => {
  expect(formatDay('2026-12-16')).toBe('16 Dec');
});

it('lets unfinished jobs be cancelled', () => {
  expect(canAdminCancelJob('IN_PROGRESS')).toBe(true);
  expect(canAdminCancelJob('COMPLETED')).toBe(false);
  expect(canAdminCancelJob('CANCELLED')).toBe(false);
});

it('does not call the customer’s items "your items"', () => {
  expect(neutralRows([{ label: 'Your items (estimate)' }])).toEqual([
    { label: 'Items (estimate)' },
  ]);
});

it('lists only the waitlist questions a person answered, keeping their own words', () => {
  const entry = {
    role: 'HANDYMAN',
    mainSkill: 'AC repair',
    monthlyBudget: 'BUDGET_1000_3000',
    payoutSpeed: null,
  } as WaitlistEntry;
  expect(waitlistAnswers(entry)).toEqual([
    { label: 'Main skill', value: 'AC repair' },
    { label: 'Monthly budget', value: '₦1,000 – ₦3,000' },
  ]);
});
