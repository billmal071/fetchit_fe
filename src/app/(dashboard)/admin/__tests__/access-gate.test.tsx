import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { adminConsoleService } from '@/lib/admin-console';
import { ApiError } from '@/lib/api-client';
import type { AdminAccess } from '@/types/admin-console';
import AdminLayout from '../layout';

const replace = jest.fn();
const refetch = jest.fn();
let pathname = '/admin/users';
let userQuery: Record<string, unknown>;

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => pathname,
}));
jest.mock('@/hooks/use-user', () => ({ useCurrentUser: () => userQuery }));
jest.mock('@/app/components/dashboard/handymen/top-nav', () => ({ TopNav: () => <header /> }));
// Stands in for the menu: says whether it would offer the admin team.
jest.mock('@/app/components/dashboard/admin/sidebar', () => ({
  AdminSidebar: ({ can }: { can: (permission: string) => boolean }) => (
    <nav>{can('team.manage') ? 'full menu' : 'short menu'}</nav>
  ),
}));

const accessSpy = jest.spyOn(adminConsoleService, 'access');
const mounted = jest.fn();
function Page() {
  mounted();
  return <input aria-label="Reason" />;
}

const admin = { id: 'a1', role: 'ADMIN' };
const loaded = { data: admin, fetchStatus: 'idle', isError: false, error: null, refetch };
const support: AdminAccess = {
  id: 'a1',
  adminRole: 'SUPPORT',
  permissions: ['overview.view', 'users.view'],
};

function renderLayout() {
  const client = new QueryClient();
  // A fresh element per render, so the mocked hooks are read again.
  const ui = () => (
    <QueryClientProvider client={client}>
      <AdminLayout>
        <Page />
      </AdminLayout>
    </QueryClientProvider>
  );
  const view = render(ui());
  return Object.assign(() => view.rerender(ui()), { client });
}

beforeEach(() => {
  jest.clearAllMocks();
  pathname = '/admin/users';
  userQuery = loaded;
  accessSpy.mockResolvedValue(support);
});

describe('admin access gate', () => {
  it('shows a page the role includes', async () => {
    renderLayout();
    expect(await screen.findByLabelText('Reason')).toBeInTheDocument();
    expect(screen.getByText('short menu')).toBeInTheDocument();
  });

  it('shows a notice instead of a page the role leaves out, without mounting it', async () => {
    pathname = '/admin/team';
    renderLayout();
    expect(await screen.findByText('Not part of your admin role')).toBeInTheDocument();
    expect(screen.getByText(/A super admin can change your role/)).toBeInTheDocument();
    expect(mounted).not.toHaveBeenCalled();
  });

  it('tells an admin without a role to ask for one', async () => {
    accessSpy.mockResolvedValue({ id: 'a1', adminRole: null, permissions: [] });
    renderLayout();
    expect(await screen.findByText(/You don’t have an admin role yet/)).toBeInTheDocument();
    expect(mounted).not.toHaveBeenCalled();
  });

  it('never mounts the page while access is loading', async () => {
    let answer: (access: AdminAccess) => void = () => {};
    accessSpy.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderLayout();
    await waitFor(() => expect(accessSpy).toHaveBeenCalled());
    expect(mounted).not.toHaveBeenCalled();
    await act(async () => answer(support));
    expect(await screen.findByLabelText('Reason')).toBeInTheDocument();
  });

  // Paused is offline with an account in the cache: it has not been checked either.
  it.each(['fetching', 'paused'])('does not trust a cached account while %s', (fetchStatus) => {
    userQuery = { ...loaded, fetchStatus };
    renderLayout();
    expect(accessSpy).not.toHaveBeenCalled();
    expect(mounted).not.toHaveBeenCalled();
  });

  // On purpose: the menu is only a convenience and the API refuses what the role leaves out.
  it('fails open: shows everything when access can’t be loaded', async () => {
    pathname = '/admin/team';
    accessSpy.mockRejectedValue(new ApiError('Not found', 404));
    renderLayout();
    expect(await screen.findByLabelText('Reason')).toBeInTheDocument();
    expect(screen.getByText('full menu')).toBeInTheDocument();
  });

  it('keeps the last answer when a later check fails', async () => {
    const rerender = renderLayout();
    await screen.findByLabelText('Reason');
    accessSpy.mockRejectedValue(new ApiError('Unavailable', 503));
    pathname = '/admin/team';
    rerender();
    await waitFor(() => expect(accessSpy).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Not part of your admin role')).toBeInTheDocument();
    expect(screen.getByText('short menu')).toBeInTheDocument();
  });

  it('picks up a changed role on the next page opened', async () => {
    const rerender = renderLayout();
    await screen.findByLabelText('Reason');
    accessSpy.mockResolvedValue({ id: 'a1', adminRole: 'VIEWER', permissions: ['overview.view'] });
    pathname = '/admin/users/u1';
    rerender();
    expect(await screen.findByText('Not part of your admin role')).toBeInTheDocument();
  });
});

describe('account guard', () => {
  it('keeps typed text through a background refetch and a passing failure', async () => {
    const rerender = renderLayout();
    fireEvent.change(await screen.findByLabelText('Reason'), { target: { value: 'No-show' } });
    userQuery = { ...loaded, fetchStatus: 'fetching' };
    rerender();
    expect(screen.getByLabelText('Reason')).toHaveValue('No-show');
    userQuery = { ...loaded, isError: true, error: { statusCode: 503 } };
    rerender();
    expect(screen.getByLabelText('Reason')).toHaveValue('No-show');
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([401, 403])('goes to login on %i', (statusCode) => {
    userQuery = { ...loaded, isError: true, error: { statusCode } };
    renderLayout();
    expect(replace).toHaveBeenCalledWith('/login');
    expect(mounted).not.toHaveBeenCalled();
  });

  it.each([401, 403])('hides the page and drops cached admin data on a later %i', async (code) => {
    const rerender = renderLayout();
    await screen.findByLabelText('Reason');
    const cached = ['admin', 'handyman-review', 'p1'];
    rerender.client.setQueryData(cached, { documents: ['signed link'] });
    userQuery = { ...loaded, isError: true, error: { statusCode: code } };
    rerender();
    expect(screen.queryByLabelText('Reason')).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith('/login');
    expect(rerender.client.getQueryData(cached)).toBeUndefined();
  });

  it('offers a retry when the first read fails', () => {
    userQuery = { ...loaded, isError: true, error: { statusCode: 503 } };
    renderLayout();
    expect(mounted).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('sends other roles to their own dashboard', () => {
    userQuery = { ...loaded, data: { id: 'c1', role: 'CUSTOMER' } };
    renderLayout();
    expect(replace).toHaveBeenCalledWith('/customer');
    expect(accessSpy).not.toHaveBeenCalled();
  });
});
