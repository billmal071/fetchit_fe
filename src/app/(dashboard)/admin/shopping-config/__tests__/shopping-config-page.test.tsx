import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api-client';
import { adminShoppingConfigService } from '@/lib/admin-shopping-config';
import type { ShoppingConfig } from '@/types/shopping-config';
import AdminShoppingConfigPage from '../page';

jest.mock('sonner', () => ({
  toast: { success: jest.fn(), info: jest.fn(), error: jest.fn() },
}));

jest.mock('@/lib/admin-shopping-config', () => ({
  adminShoppingConfigService: { get: jest.fn(), update: jest.fn() },
}));

const service = adminShoppingConfigService as jest.Mocked<typeof adminShoppingConfigService>;

const config: ShoppingConfig = {
  minShopperFee: 1000,
  maxShopperFee: 5000,
  deliveryFee: 1500,
  serviceChargePercent: 7.5,
  vatPercent: 7.5,
  priceBufferPercent: 10,
  offerWindowMinutes: 1440,
  shopperAcceptWindowMinutes: 30,
  offerAcceptanceWindowMinutes: 60,
  updatedAt: '2026-11-20T10:00:00.000Z',
  updatedBy: { id: 'u1', username: 'ada' },
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminShoppingConfigPage />
    </QueryClientProvider>
  );
}

const field = (name: RegExp) => screen.getByLabelText(name) as HTMLInputElement;
const save = () => screen.getByRole('button', { name: /save changes/i });

async function setValue(label: RegExp, value: string) {
  const input = field(label);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

describe('AdminShoppingConfigPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    service.get.mockResolvedValue(config);
  });

  it('renders the loaded values, hints and last updated line', async () => {
    renderPage();
    expect(await screen.findByLabelText(/delivery fee/i)).toHaveValue('1500');
    expect(field(/^minimum shopper fee/i)).toHaveValue('1000');
    expect(field(/^vat/i)).toHaveValue('7.5');
    expect(field(/bidding window/i)).toHaveValue('1440');
    expect(screen.getByText(/1,440 min = 24 h/)).toBeInTheDocument();
    expect(screen.getByText(/last updated .* by ada/i)).toBeInTheDocument();
    expect(screen.getByText(/existing ones keep their snapshot/i)).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('shows "system" when nobody has updated it', async () => {
    service.get.mockResolvedValue({ ...config, updatedBy: null });
    renderPage();
    expect(await screen.findByText(/by system/i)).toBeInTheDocument();
  });

  it('sends only the changed fields after confirming, listing them in the dialog', async () => {
    service.update.mockResolvedValue({ ...config, deliveryFee: 2000, vatPercent: 5 });
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await setValue(/^vat/i, '5');
    expect(save()).toBeEnabled();
    await userEvent.click(save());

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog)
        .getByText(/delivery fee:/i)
        .closest('li')
    ).toHaveTextContent('₦1,500 -> ₦2,000');
    expect(within(dialog).getByText(/^vat:/i).closest('li')).toHaveTextContent('7.5% -> 5%');
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(2);
    expect(service.update).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: /confirm and save/i }));
    await waitFor(() =>
      expect(service.update).toHaveBeenCalledWith({ deliveryFee: 2000, vatPercent: 5 })
    );
    expect(toast.success).toHaveBeenCalledWith('Shopping configuration updated');
  });

  it('shows an inline error and disables save when min exceeds max', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/^minimum shopper fee/i, '9000');
    expect(await screen.findByText(/must not be more than/i)).toBeInTheDocument();
    expect(field(/^minimum shopper fee/i)).toHaveAttribute('aria-invalid', 'true');
    expect(save()).toBeDisabled();
  });

  it('validates a percentage out of range inline', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/^vat/i, '101');
    expect(await screen.findByText(/between 0 and 100/i)).toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('shows the server 422 message in an alert and a toast, keeping the draft', async () => {
    const reason = 'minShopperFee (4000) must not be more than maxShopperFee (3000)';
    const message = `Invalid shopping configuration: ${reason}`;
    // the real 422 envelope: top-level message has no reason, details.errors does
    service.update.mockRejectedValue(
      new ApiError('Invalid shopping configuration', 422, undefined, undefined, undefined, {
        errors: [{ field: 'minShopperFee', message: reason }],
      })
    );
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/^maximum shopper fee/i, '3500');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(toast.error).toHaveBeenCalledWith(message);
    expect(field(/^maximum shopper fee/i)).toHaveValue('3500');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sends one PATCH when "Confirm and save" is clicked twice quickly', async () => {
    let resolve!: (value: ShoppingConfig) => void;
    service.update.mockImplementation(() => new Promise((r) => (resolve = r)));
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await userEvent.click(save());
    const confirm = await screen.findByRole('button', { name: /confirm and save/i });
    await Promise.all([userEvent.click(confirm), userEvent.click(confirm)]);
    expect(service.update).toHaveBeenCalledTimes(1);
    resolve({
      ...config,
      deliveryFee: 2000,
      updatedAt: '2026-11-28T10:00:00.000Z',
    } as ShoppingConfig);
  });

  it('gives focus back to "Save changes" when the confirm dialog is cancelled', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /^cancel$/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(save()).toHaveFocus());
  });

  it('Reset stays enabled when the only edit is one that cannot be parsed', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, 'abc');
    expect(save()).toBeDisabled();
    const reset = screen.getByRole('button', { name: /reset/i });
    expect(reset).toBeEnabled();
    await userEvent.click(reset);
    expect(field(/delivery fee/i)).toHaveValue('1500');
    expect(reset).toBeDisabled();
  });

  it('keeps focus on the page (the status line), not <body>, after a successful save', async () => {
    service.update.mockResolvedValue({
      ...config,
      deliveryFee: 2000,
      updatedAt: '2026-11-28T10:00:00.000Z',
    } as ShoppingConfig);
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '2000');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: /confirm and save/i }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
  });

  it('Reset restores the loaded values', async () => {
    renderPage();
    await screen.findByLabelText(/delivery fee/i);
    await setValue(/delivery fee/i, '9');
    await userEvent.click(screen.getByRole('button', { name: /reset/i }));
    expect(field(/delivery fee/i)).toHaveValue('1500');
    expect(save()).toBeDisabled();
  });

  it('shows an error with retry', async () => {
    service.get.mockRejectedValueOnce(new ApiError('Boom', 500));
    renderPage();
    expect(await screen.findByText('Boom')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByLabelText(/delivery fee/i)).toBeInTheDocument();
  });

  it('shows Admins only on 403', async () => {
    service.get.mockRejectedValue(new ApiError('Forbidden', 403));
    renderPage();
    expect(await screen.findByText('Admins only')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save changes/i })).not.toBeInTheDocument();
  });
});
