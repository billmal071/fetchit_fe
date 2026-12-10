import { render, screen } from '@testing-library/react';
import AdminLayout from '../layout';

const replace = jest.fn();
let query: Record<string, unknown>;

jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
jest.mock('@/hooks/use-user', () => ({ useCurrentUser: () => query }));
jest.mock('@/app/components/dashboard/admin/sidebar', () => ({ AdminSidebar: () => <nav /> }));
jest.mock('@/app/components/dashboard/handymen/top-nav', () => ({ TopNav: () => <header /> }));

const admin = { id: '1', role: 'ADMIN' };
const ui = <AdminLayout>content</AdminLayout>;

beforeEach(() => replace.mockClear());

describe('AdminLayout guard', () => {
  it('shows a spinner during the first fetch', () => {
    query = { data: admin, isFetching: true, isError: false, error: null };
    render(ui);
    expect(screen.queryByText('content')).not.toBeInTheDocument();
  });

  it('does not blank the page on a later background refetch', () => {
    query = { data: admin, isFetching: false, isError: false, error: null };
    const { rerender } = render(ui);
    expect(screen.getByText('content')).toBeInTheDocument();
    query = { data: admin, isFetching: true, isError: false, error: null };
    rerender(ui);
    expect(screen.getByText('content')).toBeInTheDocument();
  });

  it('keeps a valid admin on a transient refetch error', () => {
    query = { data: admin, isFetching: false, isError: false, error: null };
    const { rerender } = render(ui);
    query = { data: admin, isFetching: false, isError: true, error: { statusCode: 503 } };
    rerender(ui);
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([401, 403])('redirects to /login on %i', (statusCode) => {
    query = { data: admin, isFetching: false, isError: true, error: { statusCode } };
    render(ui);
    expect(replace).toHaveBeenCalledWith('/login');
  });

  it('redirects to /login when there is no user and the load failed', () => {
    query = { data: undefined, isFetching: false, isError: true, error: { statusCode: 500 } };
    render(ui);
    expect(replace).toHaveBeenCalledWith('/login');
  });

  it('sends a non-admin to their own dashboard', () => {
    query = { data: { id: '2', role: 'CUSTOMER' }, isFetching: false, isError: false, error: null };
    render(ui);
    expect(replace).toHaveBeenCalledWith(expect.not.stringMatching(/login/));
    expect(screen.queryByText('content')).not.toBeInTheDocument();
  });

  it('does not render a cached admin shell when the first read fails (5xx)', () => {
    query = { data: admin, isFetching: false, isError: true, error: { statusCode: 503 } };
    render(ui);
    expect(screen.queryByText('content')).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('does not flash content for cached data on 401/403', () => {
    query = { data: admin, isFetching: false, isError: true, error: { statusCode: 401 } };
    const { rerender } = render(ui);
    expect(screen.queryByText('content')).not.toBeInTheDocument();
    rerender(ui);
    expect(replace).toHaveBeenCalledWith('/login');
  });
});
