import { render, screen } from '@testing-library/react';
import { Sidebar } from './sidebar';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

jest.mock('next/navigation', () => ({
  usePathname: () => '/handymen',
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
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
    expect(screen.getAllByText('Home').length).toBeGreaterThan(0);
  });

  it('renders real links, with no Chat entry and Wallet as a disabled non-link', () => {
    flags.mockReturnValue({ data: undefined });
    render(<Sidebar />);
    const homes = screen.getAllByRole('link', { name: 'Home' });
    expect(homes.length).toBeGreaterThan(1); // desktop and mobile rails
    for (const home of homes) {
      expect(home).toHaveAttribute('href', '/handymen');
      expect(home).toHaveAttribute('aria-current', 'page');
    }
    expect(screen.queryByText('Chat')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /wallet/i })).not.toBeInTheDocument();
    const wallets = screen.getAllByRole('button', { name: /wallet.*coming soon/i });
    expect(wallets.length).toBeGreaterThan(1);
    for (const wallet of wallets) expect(wallet).toHaveAttribute('aria-disabled', 'true');
  });
});
