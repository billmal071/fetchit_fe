import { render, screen } from '@testing-library/react';
import { FeatureGate, FeatureUnavailable } from '../feature-gate';
import { useFeatureEnabled } from '@/hooks/use-feature-flags';

jest.mock('@/hooks/use-feature-flags', () => ({ useFeatureEnabled: jest.fn() }));
const enabled = useFeatureEnabled as jest.Mock;

describe('FeatureGate', () => {
  it('renders children when the flag is on', () => {
    enabled.mockReturnValue(true);
    render(<FeatureGate flag="shopper_orders">content</FeatureGate>);
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(enabled).toHaveBeenCalledWith('shopper_orders');
  });

  it('renders nothing when the flag is off and no fallback is given', () => {
    enabled.mockReturnValue(false);
    const { container } = render(<FeatureGate flag="shopper_orders">content</FeatureGate>);
    expect(screen.queryByText('content')).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the fallback when the flag is off', () => {
    enabled.mockReturnValue(false);
    render(
      <FeatureGate flag="shopper_orders" fallback={<FeatureUnavailable />}>
        content
      </FeatureGate>
    );
    expect(screen.queryByText('content')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('This feature is not available yet');
  });
});
