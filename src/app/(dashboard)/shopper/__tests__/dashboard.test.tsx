import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Page from '../page';
import { shopperService } from '@/lib/shopper';
import { ApiError } from '@/lib/api-client';
import type { ShopperProfile } from '@/types/shopper';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/hooks/use-feature-flags', () => ({ useFeatureEnabled: () => true }));
jest.mock('@/hooks/use-user', () => ({ useCurrentUser: () => ({ data: { username: 'ada' } }) }));
jest.mock('@/lib/shopper');
const service = jest.mocked(shopperService);

it('lets an approved shopper go online although /shopper/dashboard does not exist', async () => {
  const profile = {
    id: 'p',
    userId: 'u',
    accountState: 'APPROVED',
    isOnline: false,
  } as ShopperProfile;
  service.getDashboard.mockRejectedValue(new ApiError('Not found', 404));
  service.getProfile.mockResolvedValue(profile);
  service.setAvailability.mockResolvedValue({ ...profile, isOnline: true });
  service.getRequests.mockResolvedValue({ data: [] } as never);

  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Page />
    </QueryClientProvider>
  );

  const toggle = screen.getByLabelText('Toggle availability');
  await waitFor(() => expect(toggle).toBeEnabled());
  fireEvent.click(toggle);
  expect(await screen.findByText(/Online: accepting requests/)).toBeInTheDocument();
  expect(service.setAvailability).toHaveBeenCalledWith(true);
});
