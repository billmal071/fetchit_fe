import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { notificationKeys, useMarkNotificationRead } from './use-notifications';
import { notificationService } from '@/lib/notifications';

jest.mock('@/lib/notifications', () => ({
  notificationService: { markRead: jest.fn(), list: jest.fn(), getUnreadCount: jest.fn() },
}));

const markRead = notificationService.markRead as jest.Mock;

describe('useMarkNotificationRead', () => {
  it('decrements the optimistic unread count once when the same id is marked twice', async () => {
    let release: () => void = () => undefined;
    markRead.mockImplementation(() => new Promise<void>((r) => (release = r)));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(notificationKeys.unreadCount(), 5);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper });

    await act(async () => {
      result.current.mutate({ id: 'n1', wasUnread: true });
      result.current.mutate({ id: 'n1', wasUnread: true });
    });
    await waitFor(() => expect(client.getQueryData(notificationKeys.unreadCount())).toBe(4));
    expect(client.getQueryData(notificationKeys.unreadCount())).toBe(4);
    release();
  });
});
