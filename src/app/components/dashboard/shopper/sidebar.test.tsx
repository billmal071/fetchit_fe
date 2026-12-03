import { render, screen } from '@testing-library/react';
import { ShopperSidebar } from './sidebar';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

jest.mock('next/navigation', () => ({
  usePathname: () => '/shopper',
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('next/image', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/use-feature-flags', () => {
  const useFeatureFlags = jest.fn();
  return {
    ...jest.requireActual('@/hooks/use-feature-flags'),
    useFeatureFlags,
    // what the menus read: the flags, or undefined (fail open) while unknown
    useFlagValues: () => useFeatureFlags().data,
  };
});
const flags = useFeatureFlags as jest.Mock;

const labels = () =>
  screen
    .getAllByText(/^(Requests|Orders|Dashboard|Wallet|Messages|Settings)$/)
    .map((n) => n.textContent);

describe('ShopperSidebar gating', () => {
  it('shows everything while flags are unknown (fail-open)', () => {
    flags.mockReturnValue({ data: undefined });
    render(<ShopperSidebar />);
    expect(labels()).toEqual(expect.arrayContaining(['Requests', 'Orders']));
  });

  it('hides Requests when shopper_marketplace is off', () => {
    flags.mockReturnValue({
      data: { shopper_marketplace: false, shopper_orders: true, handyman_application_flows: true },
    });
    render(<ShopperSidebar />);
    expect(labels()).not.toContain('Requests');
    expect(labels()).toContain('Orders');
  });

  it('hides Orders when shopper_orders is off', () => {
    flags.mockReturnValue({
      data: { shopper_marketplace: true, shopper_orders: false, handyman_application_flows: true },
    });
    render(<ShopperSidebar />);
    expect(labels()).not.toContain('Orders');
    expect(labels()).toContain('Requests');
  });
});
