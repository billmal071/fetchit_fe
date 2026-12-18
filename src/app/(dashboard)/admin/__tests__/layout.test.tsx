import { fireEvent, render, screen } from '@testing-library/react';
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

  it('keeps a valid admin on a transient refetch error', () => {
    query = { data: admin, fetchStatus: 'idle', isError: false, error: null, refetch };
    const { rerender } = render(ui());
    query = { data: admin, fetchStatus: 'idle', isError: true, error: { statusCode: 503 }, refetch };
    rerender(ui());
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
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
