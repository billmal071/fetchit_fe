import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Page from '../[requestId]/page';
import { shoppingService } from '@/lib/shopping';
import { ApiError } from '@/lib/api-client';
import { useFeatureEnabled } from '@/hooks/use-feature-flags';
import type { CustomerShoppingOrder, CustomerShoppingRequestDetail } from '@/types/shopping';

jest.mock('next/navigation', () => ({ useParams: () => ({ requestId: 'r1' }) }));
jest.mock('@/hooks/use-feature-flags', () => ({ useFeatureEnabled: jest.fn(() => true) }));
jest.mock('@/lib/shopping');
const service = jest.mocked(shoppingService);

const fees = {
  estimatedGoodsCost: 9000,
  deliveryFee: 1500,
  platformFee: 450,
  vatOrTax: 146,
  priceBuffer: 900,
};
const soon = new Date(Date.now() + 20 * 60_000).toISOString();

const request = (over: Partial<CustomerShoppingRequestDetail> = {}) =>
  ({
    id: 'r1',
    reference: 'SR-ABC',
    status: 'OPEN',
    shoppingLocation: { id: 'loc-1', name: 'Mile 12 Market' },
    deliveryAddress: { text: '12 Admiralty Way' },
    items: [],
    itemCount: 0,
    estimatedGoodsBudget: 9000,
    estimate: { ...fees, estimatedTotal: 11096 },
    biddingClosesAt: soon,
    offers: [
      {
        id: 'o1',
        state: 'PENDING',
        shopperFee: 1500,
        etaMinutes: 45,
        expiresAt: soon,
        createdAt: soon,
        financials: { ...fees, shopperFee: 1500, customerTotal: 12709 },
        shopper: { id: 's1', displayName: 'Ada', completedOrders: 0 },
      },
    ],
    createdAt: soon,
    updatedAt: soon,
    ...over,
  }) as CustomerShoppingRequestDetail;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useFeatureEnabled).mockReturnValue(true);
});

describe('customer shopping request page', () => {
  it('accepts an offer after confirming, then shows the order', async () => {
    service.get.mockResolvedValueOnce(request());
    service.get.mockResolvedValue(request({ status: 'ASSIGNED' }));
    const order = {
      id: 'ord1',
      reference: 'SO-1',
      requestId: 'r1',
      state: 'ASSIGNED',
      financials: { customerTotal: 12709 },
      shopper: { displayName: 'Ada' },
    } as CustomerShoppingOrder;
    service.acceptOffer.mockResolvedValue(order);
    service.getOrderForRequest.mockResolvedValue(order);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Choose Ada' }));
    expect(service.acceptOffer).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Choose shopper' }));

    await waitFor(() => expect(service.acceptOffer).toHaveBeenCalledWith('r1', 'o1'));
    expect(await screen.findByText('Waiting for the shopper to confirm')).toBeInTheDocument();
  });

  it('cancels an open list, and an order the shopper has not confirmed', async () => {
    service.get.mockResolvedValue(request());
    service.cancel.mockResolvedValue(request({ status: 'CANCELLED' }));
    const { unmount } = renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel list' }));
    expect(service.cancel).not.toHaveBeenCalled();
    const listDialog = within(await screen.findByRole('alertdialog'));
    fireEvent.click(listDialog.getByRole('button', { name: 'Cancel list' }));
    await waitFor(() => expect(service.cancel).toHaveBeenCalledWith('r1'));
    unmount();

    const order = {
      id: 'ord1',
      reference: 'SO-1',
      requestId: 'r1',
      state: 'ASSIGNED',
      financials: { customerTotal: 12709 },
      shopper: { displayName: 'Ada' },
    } as CustomerShoppingOrder;
    service.get.mockResolvedValue(request({ status: 'ASSIGNED' }));
    service.getOrderForRequest.mockResolvedValue(order);
    service.cancelOrder.mockResolvedValue({ ...order, state: 'CANCELLED' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
    const orderDialog = within(await screen.findByRole('alertdialog'));
    fireEvent.click(orderDialog.getByRole('button', { name: 'Cancel order' }));
    await waitFor(() => expect(service.cancelOrder).toHaveBeenCalledWith('ord1'));
  });

  it('hides choosing while orders are switched off', async () => {
    jest.mocked(useFeatureEnabled).mockReturnValue(false);
    service.get.mockResolvedValue(request());
    renderPage();
    expect(await screen.findByText(/isn’t available right now/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Choose Ada' })).not.toBeInTheDocument();
  });

  it('says so when the list does not exist', async () => {
    service.get.mockRejectedValue(new ApiError('Not found', 404));
    renderPage();
    expect(await screen.findByText(/couldn’t find this shopping list/)).toBeInTheDocument();
  });
});
