import { fireEvent, render, screen } from '@testing-library/react';
import { PushNotificationsToggle } from './push-notifications-toggle';

const mockEnable = jest.fn();
const mockDisable = jest.fn();
const mockState = { status: 'unsubscribed', busy: false };
jest.mock('@/hooks/use-push-notifications', () => ({
  usePushNotifications: () => ({ ...mockState, enable: mockEnable, disable: mockDisable }),
}));

beforeEach(() => {
  mockEnable.mockReset();
  mockDisable.mockReset();
  mockState.status = 'unsubscribed';
  mockState.busy = false;
});

describe('PushNotificationsToggle', () => {
  it('enables when the switch is clicked', () => {
    render(<PushNotificationsToggle />);
    fireEvent.click(screen.getByRole('switch'));
    expect(mockEnable).toHaveBeenCalledTimes(1);
  });

  it('keeps keyboard focus and ignores activation while busy', () => {
    const { rerender } = render(<PushNotificationsToggle />);
    const toggle = screen.getByRole('switch');
    toggle.focus();
    mockState.busy = true;
    rerender(<PushNotificationsToggle />);
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(toggle);
    expect(mockEnable).not.toHaveBeenCalled();
    expect(mockDisable).not.toHaveBeenCalled();
  });

  it('is natively disabled when permission is denied', () => {
    mockState.status = 'denied';
    render(<PushNotificationsToggle />);
    expect(screen.getByRole('switch')).toBeDisabled();
  });
});
