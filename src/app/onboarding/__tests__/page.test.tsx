import { fireEvent, render, screen } from '@testing-library/react';
import OnboardingPage from '../page';

const replace = jest.fn();
const refetch = jest.fn();
let query: Record<string, unknown>;

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock('@/hooks/use-user', () => ({
  userKeys: { me: ['user', 'me'] },
  useCurrentUser: () => query,
}));

// A fresh element per render, so the hook re-reads the reassigned `query`.
const ui = () => <OnboardingPage />;
const failed = { data: undefined, isFetching: false, isError: true, refetch };

beforeEach(() => {
  replace.mockClear();
  refetch.mockClear();
  localStorage.clear();
});

describe('onboarding entry page account lookup', () => {
  it('shows only the spinner while the lookup is in flight', () => {
    query = { data: undefined, isFetching: true, isError: false, refetch };
    render(ui());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers a retry and a sign-in link when the lookup fails with no account', () => {
    query = failed;
    render(ui());
    expect(screen.getByRole('alert')).toHaveTextContent(/could not load your account/i);
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
    expect(replace).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('goes back to the spinner during the retry, and to the error if it fails again', () => {
    query = failed;
    const { rerender } = render(ui());
    query = { ...failed, isFetching: true };
    rerender(ui());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    query = failed;
    rerender(ui());
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('shows the role picker once the retry answers for an account with no role', () => {
    query = failed;
    const { rerender } = render(ui());
    query = { data: { id: 'u1', role: 'CUSTOMER' }, isFetching: false, isError: false, refetch };
    rerender(ui());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText(/choose how you want to use fetchit/i)).toBeInTheDocument();
  });

  it('routes an onboarded account to its dashboard once the retry answers', () => {
    query = failed;
    const { rerender } = render(ui());
    query = { data: { id: 'u2', role: 'HANDYMAN' }, isFetching: false, isError: false, refetch };
    rerender(ui());
    expect(replace).toHaveBeenCalledWith(expect.stringMatching(/^\/handym/));
  });
});
