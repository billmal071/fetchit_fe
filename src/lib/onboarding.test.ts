import { UserRole } from '@/types/auth';
import { destinationAfterLogin, markOnboarded, needsRoleSelection } from './onboarding';

const newCustomer = { id: 'new-user', role: UserRole.CUSTOMER, lastLoginAt: null as unknown as string };

describe('onboarding routing', () => {
  beforeEach(() => localStorage.clear());

  it('sends a brand-new account to the role picker', () => {
    expect(destinationAfterLogin(newCustomer)).toBe('/onboarding');
  });

  it("does not let another account's choice skip the picker", () => {
    // Someone else onboarded on this browser earlier.
    markOnboarded('someone-else');
    localStorage.setItem('fetchit_onboarding_complete', '1'); // legacy global marker
    expect(needsRoleSelection(newCustomer)).toBe(true);
    expect(destinationAfterLogin(newCustomer)).toBe('/onboarding');
  });

  it('remembers this account once it has chosen to be a customer', () => {
    markOnboarded('new-user');
    expect(destinationAfterLogin(newCustomer)).toBe('/customer');
  });

  it('routes specialised roles straight to their dashboards', () => {
    expect(destinationAfterLogin({ ...newCustomer, role: UserRole.HANDYMAN })).toBe('/handymen');
    expect(destinationAfterLogin({ ...newCustomer, role: UserRole.PERSONAL_SHOPPER })).toBe('/shopper');
    expect(destinationAfterLogin({ ...newCustomer, role: UserRole.ADMIN })).toBe('/admin');
  });

  it('treats a returning customer as onboarded', () => {
    expect(destinationAfterLogin({ ...newCustomer, lastLoginAt: '2026-10-01T10:00:00Z' })).toBe('/customer');
  });

  it('keeps a first-time account on the picker after login stamps lastLoginAt', () => {
    // Login response: never logged in → picker, and the decision is remembered.
    expect(destinationAfterLogin(newCustomer)).toBe('/onboarding');
    // The picker then re-reads /users/me, which now has lastLoginAt set.
    const afterLogin = { ...newCustomer, lastLoginAt: '2026-10-14T18:00:00Z' };
    expect(needsRoleSelection(afterLogin)).toBe(true);
    // Choosing a role ends it.
    markOnboarded('new-user');
    expect(needsRoleSelection(afterLogin)).toBe(false);
  });

  it('trusts onboardedAt over every heuristic once the API sends it', () => {
    expect(
      destinationAfterLogin({ ...newCustomer, lastLoginAt: '2026-10-01T10:00:00Z', onboardedAt: null })
    ).toBe('/onboarding');
    expect(destinationAfterLogin({ ...newCustomer, onboardedAt: '2026-10-01T10:00:00Z' })).toBe('/customer');
  });
});
