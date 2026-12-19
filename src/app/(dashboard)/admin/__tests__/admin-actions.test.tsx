import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { adminConsoleService } from '@/lib/admin-console';
import { ApiError } from '@/lib/api-client';
import type { AdminUserDetail } from '@/types/admin-console';
import TeamPage from '../team/page';
import UserPage from '../users/[userId]/page';

jest.mock('next/navigation', () => ({ useParams: () => ({ userId: 'u1' }) }));
jest.mock('next/image', () => ({ __esModule: true, default: () => null }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const api = adminConsoleService;
const user: AdminUserDetail = {
  id: 'u1',
  username: 'Bola',
  email: 'bola@x.com',
  role: 'CUSTOMER',
  status: 'ACTIVE',
  emailVerified: true,
  provider: 'LOCAL',
  createdAt: '2026-12-01T00:00:00Z',
  _count: { customerServiceRequests: 0, shoppingRequests: 0, shopperOrdersAsCustomer: 0 },
  openWork: 0,
};
const emptyList = { data: [], meta: {} } as never;

const show = (page: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
const button = (name: string) => screen.findByRole('button', { name });
const dialog = () => waitFor(() => screen.queryByRole('dialog') ?? screen.getByRole('alertdialog'));

beforeEach(() => {
  jest.restoreAllMocks();
  jest.spyOn(api, 'access').mockResolvedValue({
    id: 'me',
    adminRole: 'SUPER_ADMIN',
    permissions: ['users.view', 'users.manage', 'team.manage', 'audit.view'],
  });
  jest.spyOn(api, 'auditLogs').mockResolvedValue(emptyList);
});

async function confirm(name: string) {
  fireEvent.click(within(await dialog()).getByRole('button', { name }));
}

describe('managing a user', () => {
  it('suspends only with a reason, and keeps the text when it fails', async () => {
    jest.spyOn(api, 'user').mockResolvedValue(user);
    const suspend = jest.spyOn(api, 'suspendUser').mockRejectedValue(new ApiError('Down', 503));
    show(<UserPage />);
    fireEvent.click(await button('Suspend'));
    const box = within(await dialog());
    expect(box.getByRole('button', { name: 'Suspend' })).toBeDisabled();
    fireEvent.change(box.getByLabelText('Reason'), { target: { value: ' No-show ' } });
    fireEvent.click(box.getByRole('button', { name: 'Suspend' }));
    await waitFor(() => expect(suspend).toHaveBeenCalledWith('u1', 'No-show'));
    await waitFor(() => expect(box.getByRole('button', { name: 'Suspend' })).toBeEnabled());
    expect(box.getByLabelText('Reason')).toHaveValue(' No-show ');
  });

  it('closes an account with a reason', async () => {
    jest.spyOn(api, 'user').mockResolvedValue(user);
    const close = jest.spyOn(api, 'closeUser').mockResolvedValue(user);
    show(<UserPage />);
    fireEvent.click(await button('Close account'));
    fireEvent.change(within(await dialog()).getByLabelText('Reason'), {
      target: { value: 'Asked to leave' },
    });
    await confirm('Close account');
    await waitFor(() => expect(close).toHaveBeenCalledWith('u1', 'Asked to leave'));
  });

  it('won’t close or change the role of someone with work in progress', async () => {
    jest.spyOn(api, 'user').mockResolvedValue({ ...user, openWork: 2 });
    show(<UserPage />);
    expect(await button('Close account')).toBeDisabled();
    expect(await button('Change role')).toBeDisabled();
    expect(await button('Suspend')).toBeEnabled();
  });

  it('changes the role after confirming', async () => {
    jest.spyOn(api, 'user').mockResolvedValue(user);
    const change = jest.spyOn(api, 'changeUserRole').mockResolvedValue(user);
    show(<UserPage />);
    fireEvent.change(await screen.findByLabelText('New role'), { target: { value: 'HANDYMAN' } });
    fireEvent.click(await button('Change role'));
    expect(change).not.toHaveBeenCalled();
    await confirm('Change role');
    await waitFor(() => expect(change).toHaveBeenCalledWith('u1', 'HANDYMAN'));
  });

  it.each([
    ['Reactivate', 'Reactivate', 'reactivateUser', { status: 'SUSPENDED' }],
    ['Reopen account', 'Reopen', 'restoreUser', { deletedAt: '2026-12-02T00:00:00Z' }],
  ] as const)('%s can’t be sent twice', async (open, yes, method, state) => {
    jest.spyOn(api, 'user').mockResolvedValue({ ...user, ...state });
    const send = jest.spyOn(api, method).mockReturnValue(new Promise(() => {}));
    show(<UserPage />);
    fireEvent.click(await button(open));
    await confirm(yes);
    await waitFor(async () => expect(await button(open)).toBeDisabled());
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('lists only what admins did to the account', async () => {
    jest.spyOn(api, 'user').mockResolvedValue(user);
    show(<UserPage />);
    await screen.findByText('No admin has changed this account.');
    expect(api.auditLogs).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'u1', actor: 'ADMIN' })
    );
  });

  it('offers no changes to an admin who may only look', async () => {
    jest.spyOn(api, 'user').mockResolvedValue(user);
    jest
      .spyOn(api, 'access')
      .mockResolvedValue({ id: 'me', adminRole: 'OPERATIONS', permissions: ['users.view'] });
    show(<UserPage />);
    await screen.findByText('What they’ve done');
    await waitFor(() => expect(screen.queryByText('Manage account')).not.toBeInTheDocument());
  });
});

describe('managing the team', () => {
  const member = (id: string, username: string) => ({
    id,
    username,
    email: `${username}@x.com`,
    adminRole: 'SUPPORT' as const,
    status: 'ACTIVE',
    createdAt: '2026-12-01T00:00:00Z',
  });
  const role = (name: 'SUPPORT' | 'VIEWER', label: string) => ({
    role: name,
    label,
    description: `${label} things`,
    permissions: [],
  });

  beforeEach(() => {
    jest.spyOn(api, 'team').mockResolvedValue({
      members: [member('me', 'ada'), member('m2', 'tunde')],
      roles: [role('SUPPORT', 'Support'), role('VIEWER', 'Viewer')],
    });
  });

  it('adds an admin by email, and not with a bad one', async () => {
    const add = jest.spyOn(api, 'addTeamMember').mockResolvedValue(member('m3', 'new'));
    show(<TeamPage />);
    const email = await screen.findByLabelText('Email');
    fireEvent.change(email, { target: { value: 'nope' } });
    fireEvent.click(await button('Add admin'));
    expect(screen.getByText('Enter the email of their Fetchit account')).toBeInTheDocument();
    expect(add).not.toHaveBeenCalled();
    fireEvent.change(email, { target: { value: ' new@x.com ' } });
    fireEvent.change(screen.getByLabelText('Admin role'), { target: { value: 'VIEWER' } });
    fireEvent.click(await button('Add admin'));
    await waitFor(() => expect(add).toHaveBeenCalledWith('new@x.com', 'VIEWER'));
  });

  it('changes another admin’s role, and offers none of it for yourself', async () => {
    const change = jest.spyOn(api, 'changeTeamRole').mockResolvedValue(member('m2', 'tunde'));
    show(<TeamPage />);
    fireEvent.change(await screen.findByLabelText('Admin role of tunde'), {
      target: { value: 'VIEWER' },
    });
    await waitFor(() =>
      expect(screen.queryByLabelText('Admin role of ada')).not.toBeInTheDocument()
    );
    fireEvent.click(await button('Change role'));
    await confirm('Change role');
    await waitFor(() => expect(change).toHaveBeenCalledWith('m2', 'VIEWER'));
  });

  it('removes an admin only after confirming', async () => {
    const remove = jest.spyOn(api, 'removeTeamMember').mockResolvedValue(undefined);
    show(<TeamPage />);
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1));
    fireEvent.click(await button('Remove'));
    expect(remove).not.toHaveBeenCalled();
    await confirm('Remove');
    await waitFor(() => expect(remove).toHaveBeenCalledWith('m2'));
  });
});
