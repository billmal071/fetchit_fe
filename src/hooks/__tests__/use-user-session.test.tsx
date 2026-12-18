import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { userService } from '@/lib/user';
import { useUpdateCurrentUser } from '../use-user';

jest.mock('@/lib/user', () => ({ userService: { getMe: jest.fn(), updateMe: jest.fn() } }));
const service = userService as jest.Mocked<typeof userService>;

it('does not write a late account edit into the next account cache', async () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  client.setQueryData(['user', 'me'], { id: 'u1' });
  let resolve!: (u: unknown) => void;
  service.updateMe.mockReturnValue(new Promise((r) => (resolve = r)) as never);
  const { result } = renderHook(() => useUpdateCurrentUser(), { wrapper });
  let pending!: Promise<unknown>;
  act(() => {
    pending = result.current.mutateAsync({ username: 'mine' });
  });
  await waitFor(() => expect(result.current.isPending).toBe(true));
  client.clear();
  client.setQueryData(['user', 'me'], { id: 'u2' });
  await act(async () => {
    resolve({ id: 'u1', username: 'mine' });
    await pending.catch(() => undefined);
  });
  expect(client.getQueryData(['user', 'me'])).toEqual({ id: 'u2' });
});
