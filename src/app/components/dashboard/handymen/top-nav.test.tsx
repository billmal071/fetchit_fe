import { fireEvent, render, screen } from '@testing-library/react';
import { TopNav } from './top-nav';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
jest.mock('@/hooks/use-user', () => ({
  useCurrentUser: () => ({ data: undefined }),
  useSessionCache: () => ({ endSession: jest.fn() }),
}));
jest.mock('@/hooks/use-push-ownership-guard', () => ({ usePushOwnershipGuard: jest.fn() }));
jest.mock('@/app/components/shared/theme-toggle', () => ({ ThemeToggle: () => null }));
jest.mock('@/app/components/shared/notification-bell', () => ({ NotificationBell: () => null }));

it('shows no search, quick action or profile link a layout did not give', () => {
  render(<TopNav />);
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Profile' })).not.toBeInTheDocument();
  expect(screen.queryByRole('search')).not.toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('searches the list the layout names', () => {
  render(<TopNav searchHref="/shopper/requests" searchPlaceholder="Search lists" />);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search lists' }), {
    target: { value: ' rice & beans ' },
  });
  fireEvent.submit(screen.getByRole('search'));
  expect(push).toHaveBeenCalledWith('/shopper/requests?q=rice%20%26%20beans');
});
