import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { shopperService } from '@/lib/shopper';
import type { ShopperOffer, ShopperProfile, ShoppingRequest } from '@/types/shopper';
import OffersPage from '../offers/page';
import ProfilePage from '../profile/page';
import RequestPage from '../requests/[requestId]/page';

jest.mock('next/navigation', () => ({
  useParams: () => ({ requestId: 'r1' }),
  useRouter: () => ({ back: jest.fn() }),
}));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/hooks/use-user', () => ({
  useCurrentUser: () => ({ data: { username: 'ada', email: 'ada@x.com', phone: '0801' } }),
}));
jest.mock('@/lib/shopper');
const service = jest.mocked(shopperService);

const request = (over: Partial<ShoppingRequest> = {}): ShoppingRequest => ({
  id: 'r1',
  reference: 'SR-1',
  offerDeadline: new Date(Date.now() + 20 * 60_000).toISOString(),
  earningsRange: { min: 500, max: 5000 },
  items: [],
  ...over,
});
const offer = (over: Partial<ShopperOffer> = {}): ShopperOffer => ({
  id: 'o1',
  requestId: 'r1',
  shopperId: 's1',
  state: 'PENDING',
  financials: { shopperFee: 1500, customerTotal: 12709 },
  request: request(),
  ...over,
});

const show = (element: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {element}
    </QueryClientProvider>
  );
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => jest.resetAllMocks());

describe('making an offer', () => {
  it('explains what is wrong, then previews and sends only valid numbers', async () => {
    service.getRequest.mockResolvedValue(request());
    service.previewOffer.mockResolvedValue(offer());
    service.submitOffer.mockResolvedValue(offer());
    show(<RequestPage />);

    const send = await screen.findByRole('button', { name: 'Send offer' });
    type('Your fee (₦)', '499');
    fireEvent.click(send);
    expect(screen.getByText(/Your fee must be between/)).toBeInTheDocument();
    expect(screen.getByText('Enter a number of minutes from 1 to 1440')).toBeInTheDocument();
    expect(service.submitOffer).not.toHaveBeenCalled();

    type('Your fee (₦)', '1500');
    type('Minutes until you can start', '45');
    type('Note to customer (optional)', ' At the market ');
    const expected = { shopperFee: 1500, etaMinutes: 45, note: 'At the market' };
    fireEvent.click(screen.getByRole('button', { name: 'See customer total' }));
    expect(await screen.findByText('What the customer would pay')).toBeInTheDocument();
    expect(service.previewOffer).toHaveBeenCalledWith('r1', expected);

    // The total was for the old fee.
    type('Your fee (₦)', '1600');
    await waitFor(() =>
      expect(screen.queryByText('What the customer would pay')).not.toBeInTheDocument()
    );
    fireEvent.click(send);
    await waitFor(() =>
      expect(service.submitOffer).toHaveBeenCalledWith('r1', { ...expected, shopperFee: 1600 })
    );
  });

  it('takes no offers once bidding has closed', async () => {
    service.getRequest.mockResolvedValue(request({ offerDeadline: '2020-01-01T00:00:00Z' }));
    show(<RequestPage />);
    expect(await screen.findByText('This request is closed to new offers.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send offer' })).not.toBeInTheDocument();
  });

  it('withdraws an offer only after confirming', async () => {
    service.getRequest.mockResolvedValue(request({ myOffer: offer() }));
    service.withdrawOffer.mockResolvedValue(offer({ state: 'WITHDRAWN' }));
    show(<RequestPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw offer' }));
    expect(service.withdrawOffer).not.toHaveBeenCalled();
    const dialog = within(await screen.findByRole('alertdialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(service.withdrawOffer).toHaveBeenCalledWith('o1'));
  });
});

it('links an offer only to a page that still opens, and pages through them', async () => {
  service.getOffers.mockResolvedValue({
    data: [offer(), offer({ id: 'o2', state: 'ACCEPTED' }), offer({ id: 'o3', state: 'REJECTED' })],
    meta: { page: 1, limit: 20, total: 23, totalPages: 2 },
  } as never);
  show(<OffersPage />);
  expect(await screen.findByRole('link', { name: 'View' })).toHaveAttribute(
    'href',
    '/shopper/requests/r1'
  );
  expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/shopper/orders');
  expect(screen.getByText('Not chosen')).toBeInTheDocument();
  expect(screen.getAllByRole('link')).toHaveLength(3);

  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(service.getOffers).toHaveBeenLastCalledWith({ page: 2, limit: 20 }));
});

it.each([
  ['VERIFICATION_REQUIRES_UPDATE', 1],
  ['VERIFICATION_PENDING', 0],
] as const)('shows the profile, with a way to finish it when %s', async (accountState, links) => {
  service.getProfile.mockResolvedValue({
    id: 'p1',
    userId: 'u1',
    accountState,
    locations: [{ id: 'm1', name: 'Mile 12 Market' }],
  } as ShopperProfile);
  show(<ProfilePage />);
  expect(await screen.findByText('Mile 12 Market')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'ada' })).toBeInTheDocument();
  expect(screen.getByText('None chosen yet.')).toBeInTheDocument();
  expect(screen.queryAllByRole('link', { name: 'Complete profile' })).toHaveLength(links);
});
