import { fireEvent, render, screen } from '@testing-library/react';
import { SessionChangedError } from '@/lib/api-client';
import AdminLayout from '../layout';

const replace = jest.fn();
const removeQueries = jest.fn();
let query: Record<string, unknown>;

jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual('@tanstack/react-query'),
  useQueryClient: () => ({ removeQueries }),
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
jest.mock('@/hooks/use-user', () => ({ useCurrentUser: () => query }));
jest.mock('@/app/components/dashboard/admin/sidebar', () => ({ AdminSidebar: () => <nav /> }));
jest.mock('@/app/components/dashboard/handymen/top-nav', () => ({ TopNav: () => <header /> }));

const admin = { id: '1', role: 'ADMIN' };
// A fresh element per render: rerender() with the identical element lets React
// bail out, so the hook would never re-read the reassigned `query`.
const ui = () => <AdminLayout>content</AdminLayout>;
// A page with the kind of applicant details an admin review screen shows.
const page = () => (
  <AdminLayout>
    <p>ada@example.com</p>
    <p>+2348012345678</p>
    <p>Lagos, Nigeria</p>
    <p>Reason: blurry ID</p>
  </AdminLayout>
);
const refetch = jest.fn();

beforeEach(() => {
  replace.mockClear();
  removeQueries.mockClear();
  refetch.mockClear();
});

describe('AdminLayout guard', () => {
  it('shows a spinner during the first fetch', () => {
    query = { data: admin, fetchStatus: 'fetching', isError: false, error: null, refetch };
    render(ui());
    expect(screen.queryByText('content')).not.toBeInTheDocument();
  });

  it('does not confirm a cached admin while the query is paused (offline)', () => {
    query = { data: admin, fetchStatus: 'paused', isError: false, error: null, refetch };
    render(ui());
    expect(screen.queryByText('content')).not.toBeInTheDocument();
  });

  it('does not blank the page on a later background refetch', () => {
    query = { data: admin, fetchStatus: 'idle', isError: false, error: null, refetch };
    const { rerender } = render(ui());
    expect(screen.getByText('content')).toBeInTheDocument();
    query = { data: admin, fetchStatus: 'fetching', isError: false, error: null, refetch };
    rerender(ui());
    expect(screen.getByText('content')).toBeInTheDocument();
  });

  it('keeps the shell but withholds the page when a later role re-check fails', () => {
    query = { data: admin, fetchStatus: 'idle', isError: false, error: null, refetch };
    const { rerender } = render(page());
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();

    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode: 503 }, refetch };
    rerender(page());
    // Shell and navigation stay; nobody is sent away on a transient failure.
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    expect(removeQueries).not.toHaveBeenCalled();
    // Already-loaded applicant details are not shown on an unverified role.
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();
    expect(screen.queryByText('+2348012345678')).not.toBeInTheDocument();
    expect(screen.queryByText('Lagos, Nigeria')).not.toBeInTheDocument();
    expect(screen.queryByText('Reason: blurry ID')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn't verify your access/i);

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('keeps the page withheld while the retry is in flight, and restores it on success', () => {
    query = { data: admin, fetchStatus: 'idle', isError: false, error: null, refetch };
    const { rerender } = render(page());
    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode: 503 }, refetch };
    rerender(page());

    // TanStack keeps the error state while the failed query refetches.
    query = { data: admin, fetchStatus: 'fetching', isError: true, error: { statusCode: 503 }, refetch };
    rerender(page());
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /checking/i })).toBeDisabled();

    query = { data: admin, fetchStatus: 'idle', isError: false, error: null, refetch };
    rerender(page());
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    expect(screen.getByText('Reason: blurry ID')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('sends a demoted admin away when the retried check answers', () => {
    query = { data: admin, fetchStatus: 'idle', isError: false, error: null, refetch };
    const { rerender } = render(page());
    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode: 503 }, refetch };
    rerender(page());
    query = { data: { id: '1', role: 'CUSTOMER' }, fetchStatus: 'idle', isError: false, error: null, refetch };
    rerender(page());
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith(expect.not.stringMatching(/login/));
  });

  it.each([401, 403])('redirects to /login on %i', (statusCode) => {
    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode }, refetch };
    render(ui());
    expect(replace).toHaveBeenCalledWith('/login');
  });

  it.each([401, 403])('hides content and purges cached admin data on %i', (statusCode) => {
    query = { data: admin, fetchStatus: 'idle', isError: false, error: null, refetch };
    const { rerender } = render(ui());
    expect(screen.getByText('content')).toBeInTheDocument();
    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode }, refetch };
    rerender(ui());
    expect(screen.queryByText('content')).not.toBeInTheDocument();
    expect(removeQueries).toHaveBeenCalledWith({ queryKey: ['admin'] });
  });

  it.each([
    ['a role check refused after another admin signed in elsewhere', admin],
    ['a first role check refused the same way', undefined],
  ])('treats %s as superseded, not denied', (_case, data) => {
    if (data) {
      query = { data, fetchStatus: 'idle', isError: false, error: null, refetch };
    } else {
      query = { data, fetchStatus: 'fetching', isError: false, error: null, refetch };
    }
    const { rerender } = render(page());
    // ApiClient's local refusal to replay: status 401, code SESSION_CHANGED.
    const error = new SessionChangedError('/users/me');
    expect(error.statusCode).toBe(401);
    query = { data, fetchStatus: 'idle', isError: true, error, refetch };
    rerender(page());

    // No purge and no trip to login; the current account is checked instead.
    expect(removeQueries).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // Nothing is shown on the superseded check.
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();

    // The re-check answers for the admin who is signed in now.
    query = { data: { id: '2', role: 'ADMIN' }, fetchStatus: 'idle', isError: false, error: null, refetch };
    rerender(page());
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    expect(removeQueries).not.toHaveBeenCalled();
  });

  it.each([
    ['with a cached admin', admin],
    ['with no cached account', undefined],
  ])('settles on a Retry panel when the re-check is refused again (%s)', (_case, data) => {
    const error = new SessionChangedError('/users/me');
    const refused = (errorUpdateCount: number, fetchStatus = 'idle') => ({
      data,
      fetchStatus,
      isError: true,
      error,
      errorUpdateCount,
      refetch,
    });
    query = refused(1);
    const { rerender } = render(page());
    // The first refusal is re-checked automatically, behind the spinner.
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();

    query = refused(1, 'fetching');
    rerender(page());
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();

    // Refused a second time: not re-sent on its own, and not a perpetual spinner.
    query = refused(2);
    rerender(page());
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('ada@example.com')).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    expect(removeQueries).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(2);
    query = refused(2, 'fetching');
    rerender(page());
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();

    // Fail, retry, fail again: Retry is visible again.
    query = refused(3);
    rerender(page());
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(refetch).toHaveBeenCalledTimes(2);

    // And it recovers for whoever is signed in now.
    query = { data: { id: '2', role: 'ADMIN' }, fetchStatus: 'idle', isError: false, error: null, refetch };
    rerender(page());
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
  });

  it('keeps the refusal episode while a re-check without a cached account is pending', () => {
    const error = new SessionChangedError('/users/me');
    const refused = (errorUpdateCount: number) => ({
      data: undefined,
      fetchStatus: 'idle',
      isError: true,
      error,
      errorUpdateCount,
      refetch,
    });
    // With no data the query goes back to pending and drops its error.
    const pending = (errorUpdateCount: number) => ({
      data: undefined,
      fetchStatus: 'fetching',
      isError: false,
      error: null,
      errorUpdateCount,
      refetch,
    });
    query = refused(1);
    const { rerender } = render(page());
    expect(refetch).toHaveBeenCalledTimes(1);

    query = pending(1);
    rerender(page());
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();

    // Refused again: the Retry panel, and no second automatic request.
    query = refused(2);
    rerender(page());
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();

    // A manual retry that is refused too lands on the panel again, still unsent.
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(2);
    query = pending(2);
    rerender(page());
    query = refused(3);
    rerender(page());
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(refetch).toHaveBeenCalledTimes(2);

    // A settled answer ends the episode; a later refusal is re-checked once again.
    query = { data: { id: '2', role: 'ADMIN' }, fetchStatus: 'idle', isError: false, error: null, errorUpdateCount: 3, refetch };
    rerender(page());
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    query = { ...refused(4), data: { id: '2', role: 'ADMIN' } };
    rerender(page());
    expect(refetch).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
  });

  it('does not purge admin data on a transient 503', () => {
    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode: 503 }, refetch };
    render(ui());
    expect(removeQueries).not.toHaveBeenCalled();
  });

  it('redirects to /login when there is no user and the load failed', () => {
    query = { data: undefined, fetchStatus: 'idle', isError: true, error: { statusCode: 500 }, refetch };
    render(ui());
    expect(replace).toHaveBeenCalledWith('/login');
  });

  it('sends a non-admin to their own dashboard', () => {
    query = { data: { id: '2', role: 'CUSTOMER' }, fetchStatus: 'idle', isError: false, error: null, refetch };
    render(ui());
    expect(replace).toHaveBeenCalledWith(expect.not.stringMatching(/login/));
    expect(screen.queryByText('content')).not.toBeInTheDocument();
  });

  it('does not render a cached admin shell when the first read fails (5xx)', () => {
    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode: 503 }, refetch };
    render(ui());
    expect(screen.queryByText('content')).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('shows an error with a retry when the first read fails, and recovers', () => {
    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode: 503 }, refetch };
    const { rerender } = render(ui());
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('content')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
    query = { data: admin, fetchStatus: 'idle', isError: false, error: null, refetch };
    rerender(ui());
    expect(screen.getByText('content')).toBeInTheDocument();
  });

  it('does not flash content for cached data on 401/403', () => {
    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode: 401 }, refetch };
    const { rerender } = render(ui());
    expect(screen.queryByText('content')).not.toBeInTheDocument();
    rerender(ui());
    expect(replace).toHaveBeenCalledWith('/login');
  });
});
