import { render, screen } from '@testing-library/react';
import { PushNotificationsToggle } from './push-notifications-toggle';

const mockState = { status: 'unsupported' };
jest.mock('@/hooks/use-push-notifications', () => ({
  usePushNotifications: () => ({ ...mockState, busy: false }),
}));

describe('PushNotificationsToggle when push is unavailable', () => {
  it.each([
    ['unsupported', /doesn’t support notifications/],
    ['disabled-by-server', /aren’t available right now/],
  ])('explains %s instead of leaving the card empty', (status, message) => {
    mockState.status = status;
    render(<PushNotificationsToggle />);
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });
});
