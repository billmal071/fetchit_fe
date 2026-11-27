import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NotificationBell } from '../notification-bell';
import type { Notification } from '@/types/notifications';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const hooks = {
  useUnreadCount: jest.fn(),
  useInfiniteNotifications: jest.fn(),
  useMarkNotificationRead: jest.fn(),
  useMarkAllNotificationsRead: jest.fn(),
};
jest.mock('@/hooks/use-notifications', () => ({
  useUnreadCount: (...a: unknown[]) => hooks.useUnreadCount(...a),
  useInfiniteNotifications: (...a: unknown[]) => hooks.useInfiniteNotifications(...a),
  useMarkNotificationRead: (...a: unknown[]) => hooks.useMarkNotificationRead(...a),
  useMarkAllNotificationsRead: (...a: unknown[]) => hooks.useMarkAllNotificationsRead(...a),
}));

function make(id: string, over: Partial<Notification> = {}): Notification {
  return {
    id,
    type: 'x',
    title: `Title ${id}`,
    body: `Body ${id}`,
    href: '/shopper',
    data: null,
    read: false,
    readAt: null,
    createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    ...over,
  };
}

const markRead = { mutate: jest.fn() };
const markAll = { mutate: jest.fn(), isPending: false };
const fetchNextPage = jest.fn();
const refetch = jest.fn();

function setup({
  count = 3,
  pages = [{ data: [make('1')] }] as unknown[],
  list = {} as Record<string, unknown>,
} = {}) {
  hooks.useUnreadCount.mockReturnValue({ data: count });
  hooks.useInfiniteNotifications.mockReturnValue({
    data: { pages },
    isLoading: false,
    isError: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage,
    refetch,
    ...list,
  });
  hooks.useMarkNotificationRead.mockReturnValue(markRead);
  hooks.useMarkAllNotificationsRead.mockReturnValue(markAll);
}

async function open() {
  const user = userEvent.setup();
  render(<NotificationBell />);
  await user.click(screen.getByRole('button', { name: /^Notifications/ }));
  return user;
}

beforeEach(() => {
  jest.resetAllMocks();
  markAll.isPending = false;
});

describe('NotificationBell badge', () => {
  it('shows the unread count', () => {
    setup({ count: 7 });
    render(<NotificationBell />);
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Notifications, 7 unread' })).toBeInTheDocument();
  });

  it('caps at 99+', () => {
    setup({ count: 250 });
    render(<NotificationBell />);
    expect(screen.getByText('99+')).toBeInTheDocument();
  });

  it('is hidden at 0', () => {
    setup({ count: 0 });
    render(<NotificationBell />);
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('does not fetch the list until opened', () => {
    setup();
    render(<NotificationBell />);
    expect(hooks.useInfiniteNotifications).toHaveBeenLastCalledWith(20, { enabled: false });
  });
});

describe('NotificationBell panel states', () => {
  it('shows items with title, body and relative time', async () => {
    setup({ pages: [{ data: [make('1'), make('2', { read: true, body: null })] }] });
    await open();
    expect(screen.getByText('Title 1')).toBeInTheDocument();
    expect(screen.getByText('Body 1')).toBeInTheDocument();
    expect(screen.getByText('Title 2')).toBeInTheDocument();
    expect(screen.getAllByText('5m ago')).toHaveLength(2);
  });

  it('shows the empty state', async () => {
    setup({ pages: [{ data: [] }] });
    await open();
    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
  });

  it('shows the loading state', async () => {
    setup({ pages: [], list: { isLoading: true } });
    await open();
    expect(screen.getByRole('status')).toHaveTextContent('Loading notifications');
  });

  it('shows the error state and retries', async () => {
    setup({ pages: [], list: { isError: true } });
    const user = await open();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load notifications.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe('NotificationBell item click', () => {
  it('marks an unread item read, then navigates on settle', async () => {
    setup();
    const user = await open();
    await user.click(screen.getByRole('button', { name: /Title 1/ }));
    expect(markRead.mutate).toHaveBeenCalledTimes(1);
    expect(markRead.mutate.mock.calls[0][0]).toEqual({ id: '1', wasUnread: true });
    expect(push).not.toHaveBeenCalled();
    act(() => markRead.mutate.mock.calls[0][1].onSettled());
    expect(push).toHaveBeenCalledWith('/shopper');
  });

  it('navigates even when markRead fails (onSettled)', async () => {
    setup();
    markRead.mutate.mockImplementation((_v, opts) => opts.onSettled());
    const user = await open();
    await user.click(screen.getByRole('button', { name: /Title 1/ }));
    expect(push).toHaveBeenCalledWith('/shopper');
  });

  it('just navigates for a read item', async () => {
    setup({ pages: [{ data: [make('1', { read: true })] }] });
    const user = await open();
    await user.click(screen.getByRole('button', { name: /Title 1/ }));
    expect(markRead.mutate).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith('/shopper');
  });

  it.each(['https://evil.com', '//evil.com', '/\\evil.com', null])(
    'does not navigate for unsafe href %p',
    async (href) => {
      setup({ pages: [{ data: [make('1', { read: true, href }), make('2', { href })] }] });
      markRead.mutate.mockImplementation((_v, opts) => opts.onSettled());
      const user = await open();
      await user.click(screen.getByRole('button', { name: /Title 1/ }));
      await user.click(screen.getByRole('button', { name: /Title 2/ }));
      expect(push).not.toHaveBeenCalled();
    }
  );
});

describe('NotificationBell mark all', () => {
  it('is disabled at 0 unread', async () => {
    setup({ count: 0 });
    await open();
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled();
  });

  it('calls the mutation otherwise', async () => {
    setup({ count: 2 });
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Mark all as read' }));
    expect(markAll.mutate).toHaveBeenCalledTimes(1);
  });
});

describe('NotificationBell load more', () => {
  it('is hidden without a next page and calls fetchNextPage otherwise', async () => {
    setup({ list: { hasNextPage: false } });
    await open();
    expect(screen.getByText('Title 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    cleanup();

    setup({ list: { hasNextPage: true } });
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('appends the next page', async () => {
    setup({ pages: [{ data: [make('1')] }], list: { hasNextPage: true } });
    const view = render(<NotificationBell />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /^Notifications/ }));
    expect(screen.queryByText('Title 2')).not.toBeInTheDocument();
    setup({ pages: [{ data: [make('1')] }, { data: [make('2')] }] });
    view.rerender(<NotificationBell />);
    await waitFor(() => expect(screen.getByText('Title 2')).toBeInTheDocument());
    expect(screen.getByText('Title 1')).toBeInTheDocument();
  });

  it('renders overlapping pages once each with no duplicate-key error', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    setup({
      pages: [{ data: [make('1'), make('2')] }, { data: [make('2'), make('3')] }],
    });
    await open();
    const dialog = screen.getByLabelText('Notifications', { selector: '[role="dialog"]' });
    expect(
      within(dialog)
        .getAllByText(/^Title /)
        .map((e) => e.textContent)
    ).toEqual(['Unread: Title 1', 'Unread: Title 2', 'Unread: Title 3']);
    const keyErrors = spy.mock.calls.filter((c) => /same key|unique "key"/i.test(String(c[0])));
    expect(keyErrors).toHaveLength(0);
    spy.mockRestore();
  });
});
