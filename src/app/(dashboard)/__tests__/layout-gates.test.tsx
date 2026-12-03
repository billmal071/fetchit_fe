import { render, screen } from '@testing-library/react';
import RequestsLayout from '../shopper/requests/layout';
import OrdersLayout from '../shopper/orders/layout';
import ServicesLayout from '../handymen/services/layout';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

jest.mock('@/hooks/use-feature-flags', () => {
  const useFeatureFlags = jest.fn();
  return {
    useFeatureFlags,
    useFeatureEnabled: (key: string) => useFeatureFlags().data?.[key] !== false,
  };
});
const flags = useFeatureFlags as jest.Mock;
const all = { shopper_marketplace: true, shopper_orders: true, handyman_application_flows: true };

describe.each([
  ['shopper/requests', RequestsLayout, 'shopper_marketplace'],
  ['shopper/orders', OrdersLayout, 'shopper_orders'],
  ['handymen/services', ServicesLayout, 'handyman_application_flows'],
])('%s layout gate', (_name, Layout, flag) => {
  it('renders the page while the flag is on or unknown', () => {
    flags.mockReturnValue({ data: all });
    const { unmount } = render(<Layout>page</Layout>);
    expect(screen.getByText('page')).toBeInTheDocument();
    unmount();
    flags.mockReturnValue({ data: undefined });
    render(<Layout>page</Layout>);
    expect(screen.getByText('page')).toBeInTheDocument();
  });

  it('shows the not-available notice when the flag is off', () => {
    flags.mockReturnValue({ data: { ...all, [flag]: false } });
    render(<Layout>page</Layout>);
    expect(screen.queryByText('page')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('This feature is not available yet');
  });
});
