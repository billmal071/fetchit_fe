import { render, screen } from '@testing-library/react';
import { Sidebar } from './sidebar';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

jest.mock('next/navigation', () => ({
  usePathname: () => '/handymen',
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

describe('handyman Sidebar gating', () => {
  it('shows Services while flags are unknown (fail-open)', () => {
    flags.mockReturnValue({ data: undefined });
    render(<Sidebar />);
    expect(screen.getAllByText('Services').length).toBeGreaterThan(0);
  });

  it('hides Services when handyman_application_flows is off, keeping the rest', () => {
    flags.mockReturnValue({
      data: { shopper_marketplace: true, shopper_orders: true, handyman_application_flows: false },
    });
    render(<Sidebar />);
    expect(screen.queryByText('Services')).not.toBeInTheDocument();
    expect(screen.getAllByText('Chat').length).toBeGreaterThan(0);
  });
});
